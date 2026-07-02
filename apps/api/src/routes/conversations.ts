import { Router, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';
import { AIService } from '../services/ai';

const router = Router();
const prisma = new PrismaClient();

// Helper to parse SQLite serialized Conversation fields
const parseConversation = (conv: any) => {
  if (!conv) return null;
  const parsed = { ...conv };
  if (typeof parsed.messages === 'string') {
    try {
      parsed.messages = JSON.parse(parsed.messages);
    } catch {
      parsed.messages = [];
    }
  }
  return parsed;
};

/**
 * GET /api/conversations
 * List all conversations for the authenticated user.
 */
router.get('/', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const conversations = await prisma.conversation.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    const parsed = conversations.map(parseConversation);
    return res.status(200).json(parsed);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/conversations
 * Create a new conversation session.
 */
router.post('/', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const conversation = await prisma.conversation.create({
      data: {
        userId: req.user.id,
        messages: JSON.stringify([]),
      },
    });
    return res.status(201).json(parseConversation(conversation));
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/conversations/:id
 * Retrieve a specific conversation by ID (must own it).
 */
router.get('/:id', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const conversation = await prisma.conversation.findFirst({
      where: {
        id,
        userId: req.user.id, // Query level security check
      },
    });

    if (!conversation) {
      return res.status(404).json({
        error: 'Conversation not found or access denied',
        code: 'NOT_FOUND',
        status: 404,
      });
    }

    return res.status(200).json(parseConversation(conversation));
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/conversations/:id/messages
 * Send a message to AccessAI and get an adapted response back.
 */
router.post('/:id/messages', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  console.log(`[API] POST /api/conversations/${req.params.id}/messages called with:`, req.body);
  try {
    const { id } = req.params;
    const { content } = req.body;

    if (!content || typeof content !== 'string' || content.trim() === '') {
      return res.status(400).json({
        error: 'Content is required',
        code: 'BAD_REQUEST',
        status: 400,
      });
    }

    // Verify conversation ownership at query level first
    const conversation = await prisma.conversation.findFirst({
      where: {
        id,
        userId: req.user.id,
      },
    });

    if (!conversation) {
      console.log(`[API] Conversation ${id} not found or access denied for user ${req.user.id}`);
      return res.status(404).json({
        error: 'Conversation not found or access denied',
        code: 'NOT_FOUND',
        status: 404,
      });
    }

    console.log(`[API] Found conversation, calling AIService.sendMessage...`);
    // Process messaging through adapted AI Service
    const aiResponse = await AIService.sendMessage(id, content, req.user.disabilityType);
    console.log(`[API] AIService.sendMessage returned successfully`);

    // Retrieve the updated conversation messages
    const updatedConversation = await prisma.conversation.findUnique({
      where: { id },
    });

    const parsedConv = parseConversation(updatedConversation);

    return res.status(200).json({
      response: aiResponse,
      messages: parsedConv?.messages || [],
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/conversations/:id
 * Remove a conversation.
 */
router.delete('/:id', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const deleted = await prisma.conversation.deleteMany({
      where: {
        id,
        userId: req.user.id, // Query level security check
      },
    });

    if (deleted.count === 0) {
      return res.status(404).json({
        error: 'Conversation not found or access denied',
        code: 'NOT_FOUND',
        status: 404,
      });
    }

    return res.status(200).json({
      message: 'Conversation deleted successfully',
      status: 200,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
