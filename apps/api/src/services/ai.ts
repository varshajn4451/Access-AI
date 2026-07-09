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
  private static async callAIProvider(
    systemPrompt: string,
    history: { role: 'user' | 'assistant'; content: string }[],
    retries = 3,
    delay = 1000
  ): Promise<string> {
    const apiKey = process.env.AI_API_KEY || 'mock-api-key';
    const baseUrl = process.env.AI_BASE_URL || 'https://openrouter.ai/api/v1/chat/completions';
    const model = process.env.AI_MODEL || 'google/gemini-pro';

    // Format history for OpenAI standard format
    const messages = [{ role: 'system', content: systemPrompt }, ...history];

    console.log(
      `[AIService.callGemini] Sending request to Gemini API... systemPrompt length: ${systemPrompt.length}, history messages: ${history.length}`
    );
    try {
      const response = await axios.post(
        baseUrl,
        {
          model: model,
          max_tokens: 1024,
          messages: messages,
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data && response.data.choices && response.data.choices[0].message) {
        return response.data.choices[0].message.content;
      }
      throw new Error('Invalid response structure from AI API');
    } catch (error: any) {
      console.error(
        '[AIService.callGemini] Error encountered:',
        error.response?.data?.error || error.message
      );

      const isRateLimitOrServer = error.response?.status === 429 || error.response?.status >= 500;

      if (retries > 0 && isRateLimitOrServer) {
        console.warn(`AI API rate-limited or failed. Retrying in ${delay}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        return this.callAIProvider(systemPrompt, history, retries - 1, delay * 2);
      }

      // If mock key, return dummy response for sandbox/testing
      if (apiKey === 'mock-api-key' || apiKey.startsWith('your-')) {
        return `Hello! This is an adaptive AI response from AccessAI tailored to your needs. Visuals are described if you are blind, audio has alternatives if you are deaf, and critical actions will be confirmed if you have motor impairment. (Mock Mode - Model: ${model})`;
      }

      // Fallback: Return a simulated response instead of throwing to prevent front-end crash
      const lastUserMsg = history.filter((m) => m.role === 'user').pop()?.content || '';
      let reply = `[Fallback Mode] Hello! I received your message: "${lastUserMsg}".`;

      if (systemPrompt.includes('blind')) {
        reply += `\n\n[Visual Description]: High contrast theme. Navigation bar at the top, active conversation list on the left, main chat area with large readable text in the center.`;
      }
      if (systemPrompt.includes('deaf')) {
        reply += `\n\n[Sound Description]: (A confirmation tone confirms your message was received successfully).`;
      }
      if (systemPrompt.includes('motor')) {
        reply += `\n\n[Action Alert]: Say "Yes" or press Enter to confirm sending.`;
      }

      reply += `\n\n(Note: The live Gemini API call failed or the API key was invalid. Falling back to offline simulation to keep the chat active).`;
      return reply;
    }
  }

  public static async sendMessage(
    conversationId: string,
    userMessage: string,
    disabilityType: string[]
  ): Promise<string> {
    console.log(
      `[AIService.sendMessage] Started for conversationId: ${conversationId}, message: "${userMessage}", disabilityType:`,
      disabilityType
    );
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

    // Call AI Provider
    const aiResponse = await this.callAIProvider(systemPrompt, history);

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
