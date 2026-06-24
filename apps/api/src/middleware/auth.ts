import { Response, NextFunction } from 'express';
import * as jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'your-256-bit-secret';

export const requireAuth = async (req: any, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authorization header is missing or invalid',
        code: 'UNAUTHORIZED',
        status: 401,
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: { settings: true },
    });

    if (!user) {
      return res.status(401).json({
        error: 'User not found or deleted',
        code: 'UNAUTHORIZED',
        status: 401,
      });
    }

    // Parse SQLite serialized fields
    if (user) {
      if (typeof user.disabilityType === 'string') {
        try {
          (user as any).disabilityType = JSON.parse(user.disabilityType);
        } catch {
          (user as any).disabilityType = [];
        }
      }
      if (user.settings && typeof user.settings.notificationPreferences === 'string') {
        try {
          (user.settings as any).notificationPreferences = JSON.parse(user.settings.notificationPreferences);
        } catch {
          (user.settings as any).notificationPreferences = {};
        }
      }
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      error: 'Invalid or expired authentication token',
      code: 'UNAUTHORIZED',
      status: 401,
    });
  }
};
