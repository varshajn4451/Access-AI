import { Router, Request, Response, NextFunction } from 'express';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimiter';

const router = Router();
const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'your-256-bit-secret';

// Helper to sign JWT
const signToken = (userId: string): string => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
};

// Helper to parse SQLite serialized User fields
const parseUserFields = (user: any) => {
  if (!user) return null;
  const parsed = { ...user };
  if (typeof parsed.disabilityType === 'string') {
    try {
      parsed.disabilityType = JSON.parse(parsed.disabilityType);
    } catch {
      parsed.disabilityType = [];
    }
  }
  if (parsed.settings) {
    if (typeof parsed.settings.notificationPreferences === 'string') {
      try {
        parsed.settings.notificationPreferences = JSON.parse(parsed.settings.notificationPreferences);
      } catch {
        parsed.settings.notificationPreferences = {};
      }
    }
  }
  return parsed;
};

/**
 * POST /api/auth/register
 */
router.post('/register', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, password, disabilityType } = req.body;

    // Validation
    const errors: Record<string, string> = {};
    if (!name || typeof name !== 'string' || name.trim() === '') {
      errors.name = 'Name is required';
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      errors.email = 'Valid email is required';
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      errors.password = 'Password must be at least 8 characters long';
    }
    if (!Array.isArray(disabilityType)) {
      errors.disabilityType = 'Disability types must be an array';
    } else {
      const validTypes = ['deaf', 'blind', 'motor'];
      const invalid = disabilityType.filter(t => !validTypes.includes(t));
      if (invalid.length > 0) {
        errors.disabilityType = `Invalid disability types: ${invalid.join(', ')}. Must be combination of: deaf, blind, motor.`;
      }
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        error: 'Validation failed',
        code: 'VALIDATION_ERROR',
        status: 400,
        fields: errors
      });
    }

    // Check unique email
    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });
    if (existing) {
      return res.status(400).json({
        error: 'Email already registered',
        code: 'EMAIL_EXISTS',
        status: 400
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user and default accessibility settings
    const user = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        passwordHash,
        disabilityType: JSON.stringify(disabilityType),
        settings: {
          create: {
            hapticEnabled: !disabilityType.includes('blind'),
            hapticIntensity: disabilityType.includes('deaf') ? 'high' : 'medium',
            voiceSpeed: disabilityType.includes('blind') ? 1.2 : 1.0,
            voicePitch: 1.0,
            highContrast: disabilityType.includes('motor'),
            largeText: disabilityType.includes('motor'),
            screenReaderMode: disabilityType.includes('blind'),
            notificationPreferences: JSON.stringify({})
          }
        }
      },
      include: {
        settings: true
      }
    });

    const token = signToken(user.id);
    const parsedUser = parseUserFields(user);
    const { passwordHash: _, ...safeUser } = parsedUser;

    return res.status(201).json({
      user: safeUser,
      token
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/login
 */
router.post('/login', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required',
        code: 'BAD_REQUEST',
        status: 400
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { settings: true }
    });

    if (!user) {
      return res.status(401).json({
        error: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS',
        status: 401
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        error: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS',
        status: 401
      });
    }

    const token = signToken(user.id);
    const parsedUser = parseUserFields(user);
    const { passwordHash: _, ...safeUser } = parsedUser;

    return res.status(200).json({
      user: safeUser,
      token
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    return res.status(200).json({
      message: 'Logged out successfully',
      status: 200
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/auth/me
 */
router.get('/me', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { passwordHash: _, ...safeUser } = req.user;
    return res.status(200).json({
      user: safeUser,
      settings: req.user.settings
    });
  } catch (error) {
    next(error);
  }
});

export default router;
