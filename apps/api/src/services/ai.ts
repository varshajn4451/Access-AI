import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import { createClient } from 'redis';

const prisma = new PrismaClient();

// Connect to Redis with warning bypass if redis isn't running
let redisClient: ReturnType<typeof createClient> | null = null;
const initRedis = async () => {
  try {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    const client = createClient({
      url: redisUrl,
      socket: {
        reconnectStrategy: false,
      },
    });
    client.on('error', (err) => {
      // Silently catch error and fallback to memory
    });
    await client.connect();
    redisClient = client;
    console.log('Redis connected successfully for AI caching.');
  } catch (e) {
    console.warn('Redis connection failed. Falling back to In-Memory cache.');
    redisClient = null;
  }
};
initRedis();

// In-Memory fallback cache
const memoryCache = new Map<string, { value: string; expires: number }>();

const getCached = async (key: string): Promise<string | null> => {
  if (redisClient) {
    try {
      return await redisClient.get(key);
    } catch {
      // fallback
    }
  }
  const mem = memoryCache.get(key);
  if (mem) {
    if (Date.now() < mem.expires) {
      return mem.value;
    }
    memoryCache.delete(key);
  }
  return null;
};

const setCached = async (key: string, value: string, ttlSeconds = 300) => {
  if (redisClient) {
    try {
      await redisClient.set(key, value, { EX: ttlSeconds });
      return;
    } catch {
      // fallback
    }
  }
  memoryCache.set(key, {
    value,
    expires: Date.now() + ttlSeconds * 1000,
  });
};

export class AIService {
  private static async callGemini(
    systemPrompt: string,
    history: { role: 'user' | 'assistant'; content: string }[],
    retries = 3,
    delay = 1000
  ): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY || 'mock-api-key';
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

    console.log(`[AIService.callGemini] API key is present: ${!!apiKey}, URL: https://generativelanguage.googleapis.com/...`);
    
    // Format history for Gemini generateContent API
    const contents = history.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    console.log(`[AIService.callGemini] Sending request to Gemini API... systemPrompt length: ${systemPrompt.length}, history messages: ${contents.length}`);
    try {
      const response = await axios.post(
        geminiUrl,
        {
          contents: contents,
          systemInstruction: {
            parts: [{ text: systemPrompt }]
          },
          generationConfig: {
            maxOutputTokens: 1024,
          }
        },
        {
          headers: {
            'content-type': 'application/json',
          },
        }
      );
      
      if (response.data && response.data.candidates && response.data.candidates[0]?.content?.parts?.[0]) {
        return response.data.candidates[0].content.parts[0].text;
      }
      throw new Error('Invalid response structure from Gemini API');
    } catch (error: any) {
      const isRateLimitOrServer = 
        error.response?.status === 429 || 
        error.response?.status >= 500;

      if (retries > 0 && isRateLimitOrServer) {
        console.warn(`Gemini API rate-limited or failed. Retrying in ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        return this.callGemini(systemPrompt, history, retries - 1, delay * 2);
      }

      // If mock key, return dummy response for sandbox/testing
      if (apiKey === 'mock-api-key-for-testing' || apiKey === 'mock-api-key' || apiKey.startsWith('your-gemini')) {
        const lastUserMsg = history.filter(m => m.role === 'user').pop()?.content || '';
        let reply = `[Mock Mode] Simulated AI response to: "${lastUserMsg}".`;
        
        if (systemPrompt.includes('blind')) {
          reply += `\n\n[Visual Description for Screen Reader]: The user interface shows a dark theme with high contrast. At the top, there is a navigation bar. The sidebar lists active conversations. The main screen contains a scrollable chat area with large readable text, and a microphone button is highlighted in yellow at the bottom-right corner.`;
        }
        if (systemPrompt.includes('deaf')) {
          reply += `\n\n[Audio Transcript]: (A gentle confirmation bell chime rings to confirm message receipt).`;
        }
        if (systemPrompt.includes('motor')) {
          reply += `\n\n[Action Confirmation]: Please say "Yes" or press Enter to confirm sending this request.`;
        }
        
        reply += `\n\n(Note: To receive real Gemini AI answers, please configure a valid GEMINI_API_KEY inside your apps/api/.env file).`;
        return reply;
      }

      throw new Error(error.response?.data?.error?.message || error.message || 'Gemini API Error');
    }
  }

  public static async sendMessage(
    conversationId: string,
    userMessage: string,
    disabilityType: string[]
  ): Promise<string> {
    console.log(`[AIService.sendMessage] Started for conversationId: ${conversationId}, message: "${userMessage}", disabilityType:`, disabilityType);
    const cacheKey = `ai:${conversationId}:${Buffer.from(userMessage).toString('base64').substring(0, 32)}`;
    
    // Check Cache
    const cachedResponse = await getCached(cacheKey);
    if (cachedResponse) {
      console.log('[AIService.sendMessage] AI response loaded from cache.');
      return cachedResponse;
    }

    console.log(`[AIService.sendMessage] Cache miss. Loading conversation from DB...`);
    // Load Conversation History
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new Error('Conversation not found');
    }

    let allMessages: any[] = [];
    if (typeof conversation.messages === 'string') {
      try {
        allMessages = JSON.parse(conversation.messages);
      } catch {
        allMessages = [];
      }
    } else if (Array.isArray(conversation.messages)) {
      allMessages = conversation.messages;
    }

    const systemPrompt = this.buildSystemPrompt(disabilityType);

    // Map history to role/content (last 10 messages)
    const history = allMessages.slice(-10).map((msg: any) => ({
      role: (msg.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: msg.content,
    }));

    // Add current user message
    history.push({ role: 'user', content: userMessage });

    // Call Gemini
    const aiResponse = await this.callGemini(systemPrompt, history);

    // Save to Database (Stringified JSON array for SQLite)
    const updatedMessages = [
      ...allMessages,
      { role: 'user', content: userMessage, sentAt: new Date().toISOString() },
      { role: 'assistant', content: aiResponse, sentAt: new Date().toISOString() },
    ];

    await prisma.conversation.update({
      where: { id: conversationId },
      data: {
        messages: JSON.stringify(updatedMessages),
      },
    });

    // Save to Cache
    await setCached(cacheKey, aiResponse, 300); // 5 min TTL

    return aiResponse;
  }

  private static buildSystemPrompt(disabilityType: string[]): string {
    let base = `You are AccessAI, an inclusive AI assistant for people with
    disabilities. Always use plain, clear language. Keep responses under
    150 words unless asked for more.`;

    if (disabilityType.includes('blind')) {
      base += ` The user is blind. Describe all visual content fully.
      Never say 'as you can see' or reference visual-only information.
      All responses will be read aloud by text-to-speech.`;
    }

    if (disabilityType.includes('deaf')) {
      base += ` The user is deaf. Never reference audio content without
      a text/visual alternative. Describe sounds in text form.`;
    }

    if (disabilityType.includes('motor')) {
      base += ` The user cannot use hands. Keep responses concise and
      action-oriented. Always confirm before critical actions.
      Responses will be operated entirely by voice.`;
    }

    return base;
  }
}
