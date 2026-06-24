import { Router, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';
import { SocketService, onlineUsers } from '../services/socket';
import { NotificationService } from '../services/notifications';

const router = Router();
const prisma = new PrismaClient();

// Helpers to parse SQLite serialized Group and Message fields
const parseGroup = (group: any) => {
  if (!group) return null;
  const parsed = { ...group };
  if (typeof parsed.vibrationPattern === 'string') {
    try {
      parsed.vibrationPattern = JSON.parse(parsed.vibrationPattern);
    } catch {
      parsed.vibrationPattern = [100, 50, 100];
    }
  }
  if (parsed.members) {
    parsed.members = parsed.members.map((m: any) => {
      const pm = { ...m };
      if (pm.user && typeof pm.user.disabilityType === 'string') {
        try {
          pm.user.disabilityType = JSON.parse(pm.user.disabilityType);
        } catch {
          pm.user.disabilityType = [];
        }
      }
      return pm;
    });
  }
  return parsed;
};

const parseMessage = (msg: any) => {
  if (!msg) return null;
  const parsed = { ...msg };
  if (typeof parsed.readBy === 'string') {
    try {
      parsed.readBy = JSON.parse(parsed.readBy);
    } catch {
      parsed.readBy = [];
    }
  }
  if (parsed.sender && typeof parsed.sender.disabilityType === 'string') {
    try {
      parsed.sender.disabilityType = JSON.parse(parsed.sender.disabilityType);
    } catch {
      parsed.sender.disabilityType = [];
    }
  }
  return parsed;
};

/**
 * Helper to check if requester is a group member
 */
const checkGroupMembership = async (groupId: string, userId: string): Promise<boolean> => {
  const member = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: { groupId, userId }
    }
  });
  return !!member;
};

/**
 * GET /api/groups
 * List all groups for the authenticated user
 */
router.get('/', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const groups = await prisma.group.findMany({
      where: {
        members: {
          some: { userId: req.user.id }
        }
      },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, disabilityType: true }
            }
          }
        }
      }
    });

    const parsed = groups.map(parseGroup);
    return res.status(200).json(parsed);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/groups
 * Create a new messaging group and add creator as admin
 */
router.post('/', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { name, description, vibrationPattern } = req.body;

    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({
        error: 'Group name is required',
        code: 'BAD_REQUEST',
        status: 400
      });
    }

    const defaultPattern = vibrationPattern && Array.isArray(vibrationPattern) 
      ? vibrationPattern.map(Number)
      : [100, 50, 100];

    const group = await prisma.group.create({
      data: {
        name,
        description: description || '',
        createdBy: req.user.id,
        vibrationPattern: JSON.stringify(defaultPattern),
        members: {
          create: {
            userId: req.user.id,
            role: 'admin'
          }
        }
      },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, disabilityType: true }
            }
          }
        }
      }
    });

    return res.status(201).json(parseGroup(group));
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/groups/:id
 * Retrieve details for a specific group (requires membership)
 */
router.get('/:id', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const isMember = await checkGroupMembership(id, req.user.id);
    if (!isMember) {
      return res.status(403).json({
        error: 'Access denied: You are not a member of this group',
        code: 'FORBIDDEN',
        status: 403
      });
    }

    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, disabilityType: true }
            }
          }
        }
      }
    });

    return res.status(200).json(parseGroup(group));
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/groups/:id
 * Update group settings (requires membership)
 */
router.patch('/:id', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name, description, vibrationPattern } = req.body;

    const isMember = await checkGroupMembership(id, req.user.id);
    if (!isMember) {
      return res.status(403).json({
        error: 'Access denied: You are not a member of this group',
        code: 'FORBIDDEN',
        status: 403
      });
    }

    const updates: any = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (vibrationPattern !== undefined && Array.isArray(vibrationPattern)) {
      updates.vibrationPattern = JSON.stringify(vibrationPattern.map(Number));
    }

    const updatedGroup = await prisma.group.update({
      where: { id },
      data: updates,
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, disabilityType: true }
            }
          }
        }
      }
    });

    return res.status(200).json(parseGroup(updatedGroup));
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/groups/:id
 * Delete group (only admin/creator can delete)
 */
router.delete('/:id', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const group = await prisma.group.findUnique({
      where: { id }
    });

    if (!group) {
      return res.status(404).json({
        error: 'Group not found',
        code: 'NOT_FOUND',
        status: 404
      });
    }

    const membership = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: { groupId: id, userId: req.user.id }
      }
    });

    if (!membership || (membership.role !== 'admin' && group.createdBy !== req.user.id)) {
      return res.status(403).json({
        error: 'Access denied: Only group admin or creator can delete the group',
        code: 'FORBIDDEN',
        status: 403
      });
    }

    // Delete members, messages first
    await prisma.message.deleteMany({ where: { groupId: id } });
    await prisma.groupMember.deleteMany({ where: { groupId: id } });
    await prisma.group.delete({ where: { id } });

    return res.status(200).json({
      message: 'Group deleted successfully',
      status: 200
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/groups/:id/members
 * Add a new member to the group
 */
router.post('/:id/members', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        error: 'Email is required',
        code: 'BAD_REQUEST',
        status: 400
      });
    }

    const isMember = await checkGroupMembership(id, req.user.id);
    if (!isMember) {
      return res.status(403).json({
        error: 'Access denied: You must be a member to add others',
        code: 'FORBIDDEN',
        status: 403
      });
    }

    // Check target user exists by email
    const targetUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });
    if (!targetUser) {
      return res.status(404).json({
        error: 'Target user not found',
        code: 'NOT_FOUND',
        status: 404
      });
    }

    const userId = targetUser.id;

    // Check already member
    const alreadyMember = await checkGroupMembership(id, userId);
    if (alreadyMember) {
      return res.status(400).json({
        error: 'User is already a member of this group',
        code: 'DUPLICATE_MEMBER',
        status: 400
      });
    }

    const newMember = await prisma.groupMember.create({
      data: {
        groupId: id,
        userId,
        role: 'member'
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, disabilityType: true }
        }
      }
    });

    const parsedMember: any = { ...newMember };
    if (parsedMember.user && typeof parsedMember.user.disabilityType === 'string') {
      try {
        parsedMember.user.disabilityType = JSON.parse(parsedMember.user.disabilityType);
      } catch {
        parsedMember.user.disabilityType = [];
      }
    }

    return res.status(201).json(parsedMember);
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/groups/:id/members/:userId
 * Remove a member from the group
 */
router.delete('/:id/members/:userId', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id, userId } = req.params;

    const isMember = await checkGroupMembership(id, req.user.id);
    if (!isMember) {
      return res.status(403).json({
        error: 'Access denied: You are not a member of this group',
        code: 'FORBIDDEN',
        status: 403
      });
    }

    const targetMember = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: { groupId: id, userId }
      }
    });

    if (!targetMember) {
      return res.status(404).json({
        error: 'User is not a member of this group',
        code: 'NOT_FOUND',
        status: 404
      });
    }

    // Check authorization: can remove oneself, or admin can remove anyone
    const requesterMember = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: { groupId: id, userId: req.user.id }
      }
    });

    const isSelf = req.user.id === userId;
    const isAdmin = requesterMember?.role === 'admin';

    if (!isSelf && !isAdmin) {
      return res.status(403).json({
        error: 'Access denied: You can only remove yourself, unless you are an admin',
        code: 'FORBIDDEN',
        status: 403
      });
    }

    await prisma.groupMember.delete({
      where: {
        groupId_userId: { groupId: id, userId }
      }
    });

    return res.status(200).json({
      message: 'Member removed successfully',
      status: 200
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/groups/:id/messages
 * Retrieve messages for group (paginated)
 */
router.get('/:id/messages', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const isMember = await checkGroupMembership(id, req.user.id);
    if (!isMember) {
      return res.status(403).json({
        error: 'Access denied: You are not a member of this group',
        code: 'FORBIDDEN',
        status: 403
      });
    }

    const messages = await prisma.message.findMany({
      where: { groupId: id },
      include: {
        sender: {
          select: { id: true, name: true, email: true, disabilityType: true }
        }
      },
      orderBy: { sentAt: 'asc' },
      skip,
      take: limit
    });

    const parsed = messages.map(parseMessage);
    return res.status(200).json(parsed);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/groups/:id/messages
 * Post a new message to the group (HTTP flow)
 */
router.post('/:id/messages', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    if (!content || typeof content !== 'string' || content.trim() === '') {
      return res.status(400).json({
        error: 'Message content is required',
        code: 'BAD_REQUEST',
        status: 400
      });
    }

    const isMember = await checkGroupMembership(id, req.user.id);
    if (!isMember) {
      return res.status(403).json({
        error: 'Access denied: You are not a member of this group',
        code: 'FORBIDDEN',
        status: 403
      });
    }

    // Create message in Database
    const message = await prisma.message.create({
      data: {
        groupId: id,
        senderId: req.user.id,
        content,
        messageType: 'text',
        readBy: JSON.stringify([])
      },
      include: {
        sender: {
          select: { id: true, name: true, email: true, disabilityType: true }
        }
      }
    });

    const parsedMessage = parseMessage(message);

    // Relay via Socket.io if running
    try {
      const io = SocketService.getIO();
      io.to(id).emit('new-message', parsedMessage);
    } catch {
      // socket server offline or not running
    }

    // Trigger offline haptic push reminders
    const group = await prisma.group.findUnique({
      where: { id },
      include: { members: true }
    });

    if (group) {
      let vibrationPattern = [100, 50, 100];
      if (typeof group.vibrationPattern === 'string') {
        try {
          vibrationPattern = JSON.parse(group.vibrationPattern);
        } catch {
          vibrationPattern = [100, 50, 100];
        }
      }
      const senderName = req.user.name;

      for (const member of group.members) {
        if (member.userId !== req.user.id) {
          const isOnline = onlineUsers.has(member.userId) && onlineUsers.get(member.userId)!.size > 0;
          if (!isOnline) {
            await NotificationService.sendPushNotification(member.userId, {
              title: `New message in ${group.name}`,
              body: `${senderName}: ${content.substring(0, 50)}${content.length > 50 ? '...' : ''}`,
              type: 'groupMessage',
              hapticPattern: vibrationPattern,
              groupId: group.id
            });
          }
        }
      }
    }

    return res.status(201).json(parsedMessage);
  } catch (error) {
    next(error);
  }
});

export default router;
