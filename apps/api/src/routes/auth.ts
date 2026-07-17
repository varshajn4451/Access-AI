import { Router, Request, Response, NextFunction } from 'express';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimiter';
import { sendOTPviaSMS } from '../services/sms';

const router = Router();
const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'your-256-bit-secret';

// Helper to sign JWT
const signToken = (userId: string): string => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
};

// ── In-memory OTP storage (replaces Redis for dev/SQLite setup) ──
interface OTPEntry {
  otp: string;
  expiresAt: number;
}

interface RateLimitEntry {
  count: number;
  windowStart: number;
}

const otpStore = new Map<string, OTPEntry>();
const sendRateLimit = new Map<string, RateLimitEntry>(); // max 3 per phone per 10 min
const verifyRateLimit = new Map<string, RateLimitEntry>(); // max 5 per phone per 10 min

// Cleanup expired entries every 60 seconds
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of otpStore) {
    if (entry.expiresAt < now) otpStore.delete(key);
  }
  for (const [key, entry] of sendRateLimit) {
    if (now - entry.windowStart > 10 * 60 * 1000) sendRateLimit.delete(key);
  }
  for (const [key, entry] of verifyRateLimit) {
    if (now - entry.windowStart > 10 * 60 * 1000) verifyRateLimit.delete(key);
  }
}, 60_000);

// Check rate limit — returns true if allowed, false if blocked
const checkRateLimit = (
  store: Map<string, RateLimitEntry>,
  key: string,
  maxCount: number,
  windowMs: number = 10 * 60 * 1000
): boolean => {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || now - entry.windowStart > windowMs) {
    store.set(key, { count: 1, windowStart: now });
    return true;
  }
  if (entry.count >= maxCount) return false;
  entry.count++;
  return true;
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
        parsed.settings.notificationPreferences = JSON.parse(
          parsed.settings.notificationPreferences
        );
      } catch {
        parsed.settings.notificationPreferences = {};
      }
    }
  }
  return parsed;
};

/**
 * POST /api/auth/check-user
 * Check if a user with the given phone number exists
 */
router.post('/check-user', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { phoneNumber } = req.body;

    if (!phoneNumber || typeof phoneNumber !== 'string') {
      return res.status(400).json({
        error: 'Phone number is required',
        code: 'BAD_REQUEST',
        status: 400,
      });
    }

    const user = await prisma.user.findFirst({
      where: { phoneNumber },
    });

    if (user) {
      return res.status(200).json({
        isExistingUser: true,
        message: 'Welcome back',
      });
    }

    return res.status(200).json({
      isExistingUser: false,
      message: 'Name field required',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/send-otp
 * Generate and store a 6-digit OTP for the given phone number
 */
router.post('/send-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { phoneNumber } = req.body;

    if (!phoneNumber || typeof phoneNumber !== 'string' || phoneNumber.trim().length < 10) {
      return res.status(400).json({
        error: 'Valid phone number is required',
        code: 'INVALID_PHONE',
        status: 400,
      });
    }

    const phone = phoneNumber.trim();

    // Rate limit: max 3 OTP requests per phone per 10 minutes
    if (!checkRateLimit(sendRateLimit, phone, 3)) {
      return res.status(429).json({
        error: 'Too many OTP requests. Please wait 10 minutes.',
        code: 'RATE_LIMITED',
        status: 429,
      });
    }

    // Generate 6-digit OTP
    const otp = '000000'; // Hardcoded for easier local testing. Change back to: String(Math.floor(100000 + Math.random() * 900000)) later.
    // const otp = String(Math.floor(100000 + Math.random() * 900000));

    // Store with 5-minute TTL
    otpStore.set(`otp:${phone}`, {
      otp,
      expiresAt: Date.now() + 300_000,
    });

    // Send SMS to the user's actual phone (or print to console in dev mode)
    await sendOTPviaSMS(phone, otp);

    // CRITICAL: Never return the OTP in the API response.
    // The response must NEVER contain the otp value.
    const isDevConsole = process.env.DEV_CONSOLE_OTP === 'true';
    return res.status(200).json({
      success: true,
      message: isDevConsole
        ? 'OTP printed in server console (dev mode)'
        : `OTP sent to ${phone.slice(0, 4)}****${phone.slice(-3)}`,
      expiresIn: 300,
      // NO otp field here — ever
    });
  } catch (error: any) {
    console.error('Send OTP error:', error);
    return res.status(500).json({
      error: 'Failed to send OTP. Please try again.',
      code: 'SMS_FAILED',
      status: 500,
    });
  }
});

/**
 * POST /api/auth/verify-otp
 * Validate OTP, find or create user, return JWT
 */
router.post('/verify-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { phoneNumber, otp, name } = req.body;

    if (!phoneNumber || !otp) {
      return res.status(400).json({
        error: 'Phone number and OTP are required',
        code: 'MISSING_FIELDS',
        status: 400,
      });
    }

    const phone = phoneNumber.trim();
    const enteredOTP = otp.toString().trim();

    // Rate limit: max 5 verify attempts per phone per 10 minutes
    const rateLimitEntry = verifyRateLimit.get(phone);
    const currentFailCount = rateLimitEntry ? rateLimitEntry.count : 0;

    if (!checkRateLimit(verifyRateLimit, phone, 5)) {
      return res.status(429).json({
        error: 'Too many failed attempts. Please wait 10 minutes.',
        code: 'TOO_MANY_FAILURES',
        status: 429,
        attemptsLeft: 0,
      });
    }

    // Retrieve stored OTP
    const storedEntry = otpStore.get(`otp:${phone}`);

    if (!storedEntry || storedEntry.expiresAt < Date.now()) {
      otpStore.delete(`otp:${phone}`);
      return res.status(400).json({
        error: 'OTP has expired. Please request a new one.',
        code: 'OTP_EXPIRED',
        status: 400,
      });
    }

    // Compare what USER entered vs what WAS SENT to their phone
    if (storedEntry.otp !== enteredOTP) {
      // The rate limiter already incremented the count above
      const updatedEntry = verifyRateLimit.get(phone);
      const fails = updatedEntry ? updatedEntry.count : 1;
      const remaining = Math.max(0, 5 - fails);

      return res.status(400).json({
        error: `Incorrect OTP. ${remaining} attempts remaining.`,
        code: 'OTP_INVALID',
        status: 400,
        attemptsLeft: remaining,
      });
    }

    // OTP is correct — delete it immediately (one-time use)
    otpStore.delete(`otp:${phone}`);
    // Reset failure counter on success
    verifyRateLimit.delete(phone);

    // Find or create user by phoneNumber
    let user = await prisma.user.findFirst({
      where: { phoneNumber: phone },
      include: { settings: true },
    });

    if (!user) {
      // New user — name is required
      if (!name || typeof name !== 'string' || name.trim() === '') {
        return res.status(400).json({
          error: 'Please enter your name to complete registration.',
          code: 'NAME_REQUIRED',
          status: 400,
        });
      }

      // Create user with phone number (no password needed for OTP auth)
      user = await prisma.user.create({
        data: {
          name: name.trim(),
          email: `${phone.replace(/\+/g, '')}@phone.accessai.local`,
          phoneNumber: phone,
          passwordHash: '', // No password for OTP-only users
          disabilityType: JSON.stringify([]),
          settings: {
            create: {
              hapticEnabled: true,
              hapticIntensity: 'medium',
              voiceSpeed: 1.0,
              voicePitch: 1.0,
              highContrast: false,
              largeText: false,
              screenReaderMode: false,
              notificationPreferences: JSON.stringify({}),
            },
          },
        },
        include: { settings: true },
      });
    }

    const token = signToken(user.id);
    const parsedUser = parseUserFields(user);
    const { passwordHash: _, ...safeUser } = parsedUser;

    return res.status(200).json({
      success: true,
      user: safeUser,
      token,
    });
  } catch (error: any) {
    console.error('Verify OTP error:', error);
    return res.status(500).json({
      error: 'Verification failed. Please try again.',
      code: 'VERIFY_FAILED',
      status: 500,
    });
  }
});

/**
 * POST /api/auth/register
 */
router.post(
  '/register',
  authRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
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
        const invalid = disabilityType.filter((t) => !validTypes.includes(t));
        if (invalid.length > 0) {
          errors.disabilityType = `Invalid disability types: ${invalid.join(', ')}. Must be combination of: deaf, blind, motor.`;
        }
      }

      if (Object.keys(errors).length > 0) {
        return res.status(400).json({
          error: 'Validation failed',
          code: 'VALIDATION_ERROR',
          status: 400,
          fields: errors,
        });
      }

      // Check unique email
      const existing = await prisma.user.findUnique({
        where: { email: email.toLowerCase() },
      });
      if (existing) {
        return res.status(400).json({
          error: 'Email already registered',
          code: 'EMAIL_EXISTS',
          status: 400,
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
              notificationPreferences: JSON.stringify({}),
            },
          },
        },
        include: {
          settings: true,
        },
      });

      const token = signToken(user.id);
      const parsedUser = parseUserFields(user);
      const { passwordHash: _, ...safeUser } = parsedUser;

      return res.status(201).json({
        user: safeUser,
        token,
      });
    } catch (error) {
      next(error);
    }
  }
);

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
        status: 400,
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { settings: true },
    });

    if (!user) {
      return res.status(401).json({
        error: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS',
        status: 401,
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        error: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS',
        status: 401,
      });
    }

    const token = signToken(user.id);
    const parsedUser = parseUserFields(user);
    const { passwordHash: _, ...safeUser } = parsedUser;

    return res.status(200).json({
      user: safeUser,
      token,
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
      status: 200,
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
      settings: req.user.settings,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
