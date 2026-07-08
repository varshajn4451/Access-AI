import { Router, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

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

// Helper to parse settings
const parseSettingsFields = (settings: any) => {
  if (!settings) return null;
  const parsed = { ...settings };
  if (typeof parsed.notificationPreferences === 'string') {
    try {
      parsed.notificationPreferences = JSON.parse(parsed.notificationPreferences);
    } catch {
      parsed.notificationPreferences = {};
    }
  }
  return parsed;
};

/**
 * GET /api/users/:id
 * Retrieve a user's details. Query filters by req.user.id.
 */
router.get('/:id', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    // Enforce own data check at query level
    const user = await prisma.user.findFirst({
      where: {
        id: id,
        email: req.user.email, // Query constraints enforce query-level security
      },
      include: {
        settings: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        error: 'User not found or access denied',
        code: 'NOT_FOUND',
        status: 404,
      });
    }

    const parsedUser = parseUserFields(user);
    const { passwordHash: _, ...safeUser } = parsedUser;
    return res.status(200).json(safeUser);
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/users/:id
 * Update name/email. Query constraints ensure own-user modification.
 */
router.patch('/:id', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name, email, disabilityType } = req.body;

    // Validation
    const updates: Record<string, any> = {};
    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim() === '') {
        return res
          .status(400)
          .json({ error: 'Name must be a valid string', code: 'BAD_REQUEST', status: 400 });
      }
      updates.name = name;
    }
    if (email !== undefined) {
      if (typeof email !== 'string' || !email.includes('@')) {
        return res
          .status(400)
          .json({ error: 'Valid email is required', code: 'BAD_REQUEST', status: 400 });
      }
      updates.email = email.toLowerCase();
    }
    if (disabilityType !== undefined) {
      if (!Array.isArray(disabilityType)) {
        return res
          .status(400)
          .json({
            error: 'disabilityType must be an array of strings',
            code: 'BAD_REQUEST',
            status: 400,
          });
      }
      updates.disabilityType = JSON.stringify(disabilityType);
    }

    // Enforce ownership inside the query update constraints
    const updatedUser = await prisma.user.updateMany({
      where: {
        id: id,
        email: req.user.email, // Query constraints enforce query-level security
      },
      data: updates,
    });

    if (updatedUser.count === 0) {
      return res.status(404).json({
        error: 'User not found or access denied',
        code: 'NOT_FOUND',
        status: 404,
      });
    }

    // Retrieve full updated user
    const user = await prisma.user.findUnique({
      where: { id },
      include: { settings: true },
    });

    const parsedUser = parseUserFields(user);
    const { passwordHash: _, ...safeUser } = parsedUser!;
    return res.status(200).json(safeUser);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({
        error: 'Email already in use',
        code: 'EMAIL_EXISTS',
        status: 400,
      });
    }
    next(error);
  }
});

/**
 * GET /api/users/:id/accessibility
 * Retrieve user's accessibility profile.
 */
router.get(
  '/:id/accessibility',
  requireAuth,
  async (req: any, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      // Enforce own settings via relation query constraint
      const settings = await prisma.accessibilitySettings.findFirst({
        where: {
          userId: id,
          user: {
            id: req.user.id, // Enforced at query level
          },
        },
      });

      if (!settings) {
        return res.status(404).json({
          error: 'Accessibility settings not found or access denied',
          code: 'NOT_FOUND',
          status: 404,
        });
      }

      const parsedSettings = parseSettingsFields(settings);
      return res.status(200).json(parsedSettings);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /api/users/:id/accessibility
 * Update user's accessibility profile immediately.
 */
router.patch(
  '/:id/accessibility',
  requireAuth,
  async (req: any, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const {
        hapticEnabled,
        hapticIntensity,
        voiceSpeed,
        voicePitch,
        highContrast,
        largeText,
        screenReaderMode,
        theme,
        dyslexicFont,
        notificationPreferences,
      } = req.body;

      const data: Record<string, any> = {};
      if (hapticEnabled !== undefined) data.hapticEnabled = !!hapticEnabled;
      if (hapticIntensity !== undefined) data.hapticIntensity = String(hapticIntensity);
      if (voiceSpeed !== undefined) data.voiceSpeed = parseFloat(voiceSpeed);
      if (voicePitch !== undefined) data.voicePitch = parseFloat(voicePitch);
      if (highContrast !== undefined) data.highContrast = !!highContrast;
      if (largeText !== undefined) data.largeText = !!largeText;
      if (screenReaderMode !== undefined) data.screenReaderMode = !!screenReaderMode;
      if (theme !== undefined) data.theme = String(theme);
      if (dyslexicFont !== undefined) data.dyslexicFont = !!dyslexicFont;
      if (notificationPreferences !== undefined) {
        data.notificationPreferences =
          typeof notificationPreferences === 'string'
            ? notificationPreferences
            : JSON.stringify(notificationPreferences);
      }

      // Verify own settings update via transaction query
      const targetSettings = await prisma.accessibilitySettings.findFirst({
        where: {
          userId: id,
          user: { id: req.user.id }, // Enforced at query level
        },
      });

      if (!targetSettings) {
        return res.status(404).json({
          error: 'Accessibility settings not found or access denied',
          code: 'NOT_FOUND',
          status: 404,
        });
      }

      const updatedSettings = await prisma.accessibilitySettings.update({
        where: { id: targetSettings.id },
        data,
      });

      const parsedSettings = parseSettingsFields(updatedSettings);
      return res.status(200).json(parsedSettings);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
