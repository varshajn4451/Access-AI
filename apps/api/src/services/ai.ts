import { PrismaClient } from '@prisma/client';

// Config loaded from environment variables
const AI_API_KEY = process.env.AI_API_KEY;
const AI_BASE_URL = process.env.AI_BASE_URL || 'https://openrouter.ai/api/v1/chat/completions';
const AI_MODEL = process.env.AI_MODEL || 'google/gemini-pro';

const prisma = new PrismaClient();

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  sentAt?: string;
}

interface ChatCompletionResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
}

function buildSystemPrompt(disabilityTypes: string[]): string {
  const base = `You are AccessAI, an inclusive AI assistant designed for people with disabilities. 
Your responses should be clear, concise, and accessible.`;

  const adaptations: Record<string, string> = {
    blind: `
The user is blind. Use screen-reader friendly language. 
- Describe all visual content fully (images, charts, UI elements).
- Avoid visual-only references like "see above" or "click the blue button".
- Use semantic structure: headings, lists, landmarks.
- Provide clear spatial and contextual descriptions.`,
    deaf: `
The user is deaf or hard of hearing.
- Provide text alternatives for all audio content.
- Use clear, simple language.
- Avoid audio-only instructions.
- Indicate sound cues in text (e.g., "[notification sound]").`,
    motor: `
The user has motor impairments.
- Minimize required interactions.
- Support voice commands and keyboard-only navigation.
- Avoid time-limited interactions.
- Provide clear, large touch targets.`,
  };

  let prompt = base;
  for (const type of disabilityTypes) {
    if (adaptations[type]) {
      prompt += adaptations[type];
    }
  }

  return prompt;
}

export class AIService {
  private static instance: AIService;
  private mockMode: boolean;

  private constructor() {
    this.mockMode = !AI_API_KEY || AI_API_KEY.includes('placeholder') || AI_API_KEY.includes('...');
  }

  static getInstance(): AIService {
    if (!AIService.instance) {
      AIService.instance = new AIService();
    }
    return AIService.instance;
  }

  // Static method for backward compatibility with routes
  static async sendMessage(
    conversationId: string,
    userContent: string,
    disabilityTypes: string[] = []
  ): Promise<string> {
    const instance = AIService.getInstance();

    // Fetch conversation history
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new Error('Conversation not found');
    }

    // Parse existing messages
    let messages: ChatMessage[] = [];
    try {
      messages =
        typeof conversation.messages === 'string'
          ? JSON.parse(conversation.messages)
          : conversation.messages || [];
    } catch {
      messages = [];
    }

    // Build messages with system prompt
    const systemPrompt = buildSystemPrompt(disabilityTypes);
    const chatMessages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      ...messages,
      { role: 'user', content: userContent },
    ];

    // Get AI response
    const aiResponse = await instance.generateResponse(chatMessages);

    // Save user message
    messages.push({ role: 'user', content: userContent, sentAt: new Date().toISOString() });

    // Save assistant response
    messages.push({ role: 'assistant', content: aiResponse, sentAt: new Date().toISOString() });

    // Update conversation in database
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { messages: JSON.stringify(messages), updatedAt: new Date() },
    });

    return aiResponse;
  }

  async generateResponse(
    messages: ChatMessage[],
    options?: {
      temperature?: number;
      maxTokens?: number;
      stream?: boolean;
    }
  ): Promise<string> {
    if (this.mockMode) {
      return this.getMockResponse(messages);
    }

    try {
      const response = await fetch(AI_BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${AI_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://accessai.app',
          'X-Title': 'AccessAI',
        },
        body: JSON.stringify({
          model: AI_MODEL,
          messages,
          temperature: options?.temperature ?? 0.7,
          max_tokens: options?.maxTokens ?? 1000,
          stream: options?.stream ?? false,
        }),
      });

      if (!response.ok) {
        const error = (await response.json()) as { error?: { message?: string } };
        console.error('[AIService] API Error:', error);
        throw new Error(`AI API error: ${error.error?.message || response.statusText}`);
      }

      const data = (await response.json()) as ChatCompletionResponse;
      return (
        data.choices[0]?.message?.content || "I apologize, but I couldn't generate a response."
      );
    } catch (error: unknown) {
      console.error('[AIService] Generation failed:', error);
      return this.getMockResponse(messages);
    }
  }

  async *generateResponseStream(
    messages: ChatMessage[],
    options?: {
      temperature?: number;
      maxTokens?: number;
    }
  ): AsyncGenerator<string, void, unknown> {
    if (this.mockMode) {
      const mockResponse = this.getMockResponse(messages);
      for (const chunk of mockResponse.split(' ')) {
        yield chunk + ' ';
        await new Promise((r) => setTimeout(r, 50));
      }
      return;
    }

    try {
      const response = await fetch(AI_BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${AI_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://accessai.app',
          'X-Title': 'AccessAI',
        },
        body: JSON.stringify({
          model: AI_MODEL,
          messages,
          temperature: options?.temperature ?? 0.7,
          max_tokens: options?.maxTokens ?? 1000,
          stream: true,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Stream failed: ${response.statusText}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') return;

            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices[0]?.delta?.content;
              if (content) yield content;
            } catch {
              // Ignore parse errors
            }
          }
        }
      }
    } catch (error: unknown) {
      console.error('[AIService] Stream failed:', error);
      const mockResponse = this.getMockResponse(messages);
      for (const chunk of mockResponse.split(' ')) {
        yield chunk + ' ';
        await new Promise((r) => setTimeout(r, 50));
      }
    }
  }

  private getMockResponse(messages: ChatMessage[]): string {
    const lastUserMessage =
      messages
        .filter((m) => m.role === 'user')
        .pop()
        ?.content?.toLowerCase() || '';

    const responses: Record<string, string> = {
      hello: "Hello! I'm your AccessAI assistant. How can I help you today?",
      hi: 'Hi there! What would you like to chat about?',
      weather:
        "I don't have access to real-time weather, but I'd be happy to help you with other questions!",
      help: 'I can help you with conversations, answer questions, assist with tasks, and more. Just ask!',
      thanks: "You're welcome! Is there anything else I can help you with?",
      default:
        "That's an interesting question! In demo mode, I'm using mock responses. With a real API key, I'd give you a proper AI-generated answer. Is there something specific you'd like to know?",
    };

    for (const [key, response] of Object.entries(responses)) {
      if (lastUserMessage.includes(key)) {
        return response;
      }
    }

    return responses.default;
  }

  isMockMode(): boolean {
    return this.mockMode;
  }
}

export const aiService = AIService.getInstance();
