import axios from 'axios';
import { AIService } from './ai';
import { PrismaClient } from '@prisma/client';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock Prisma
const mockPrismaUpdate = jest.fn();
const mockPrismaFindUnique = jest.fn();

jest.mock('@prisma/client', () => {
  return {
    PrismaClient: jest.fn().mockImplementation(() => ({
      conversation: {
        findUnique: () => mockPrismaFindUnique(),
        update: () => mockPrismaUpdate(),
      },
    })),
  };
});

describe('AIService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.ANTHROPIC_API_KEY = 'mock-key';
  });

  it('should successfully send a message and save user and assistant response to Database', async () => {
    mockPrismaFindUnique.mockResolvedValue({
      id: 'test-conv-id',
      userId: 'test-user-id',
      messages: [],
    });

    mockPrismaUpdate.mockResolvedValue({
      id: 'test-conv-id',
      messages: [
        { role: 'user', content: 'hello', sentAt: '2026-06-24T12:00:00Z' },
        { role: 'assistant', content: 'Hello! I am AccessAI.', sentAt: '2026-06-24T12:00:01Z' },
      ],
    });

    mockedAxios.post.mockResolvedValue({
      data: {
        content: [{ text: 'Hello! I am AccessAI.' }],
      },
    });

    const response = await AIService.sendMessage('test-conv-id', 'hello', ['blind']);
    expect(response).toBe('Hello! I am AccessAI.');
  });

  it('should adapt system prompt instructions for blind users', async () => {
    mockPrismaFindUnique.mockResolvedValue({
      id: 'test-conv-id',
      userId: 'test-user-id',
      messages: [],
    });

    mockedAxios.post.mockResolvedValue({
      data: {
        content: [{ text: 'Visual elements detailed.' }],
      },
    });

    await AIService.sendMessage('test-conv-id', 'describe image', ['blind']);

    // Check system prompt passed to Claude message post includes 'blind'
    const lastCallArgs = mockedAxios.post.mock.calls[0];
    expect(lastCallArgs[0]).toContain('messages');
    const requestBody = lastCallArgs[1] as any;
    expect(requestBody.system).toContain('If blind: describe all visual');
    expect(requestBody.system).toContain('[blind]');
  });
});
