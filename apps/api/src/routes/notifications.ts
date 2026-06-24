import { Router, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

// Helper to parse SQLite serialized Notification fields
const parseNotification = (n: any) => {
  if (!n) return null;
  const parsed = { ...n };
  if (typeof parsed.hapticPattern === 'string') {
    try {
      parsed.hapticPattern = JSON.parse(parsed.hapticPattern);
    } catch {
      parsed.hapticPattern = [];
    }
  }
  return parsed;
};

/**
 * GET /api/notifications
 * Retrieve notification history for the authenticated user (unread first, then newest)
 */
router.get('/', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user.id }, // Query level security check
      orderBy: [
        { read: 'asc' },
        { createdAt: 'desc' }
      ],
      take: 100
    });
    const parsed = notifications.map(parseNotification);
    return res.status(200).json(parsed);
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/notifications/:id/read
 * Mark a specific notification as read
 */
router.patch('/:id/read', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const notification = await prisma.notification.findFirst({
      where: {
        id,
        userId: req.user.id // Enforce ownership at query level
      }
    });

    if (!notification) {
      return res.status(404).json({
        error: 'Notification not found or access denied',
        code: 'NOT_FOUND',
        status: 404
      });
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { read: true }
    });

    return res.status(200).json(parseNotification(updated));
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/notifications/read-all
 * Mark all notifications for user as read
 */
router.patch('/read-all', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    await prisma.notification.updateMany({
      where: {
        userId: req.user.id,
        read: false
      },
      data: {
        read: true
      }
    });
    return res.status(200).json({ message: 'All notifications marked as read', status: 200 });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/notifications/preferences
 * Update FCM push token or notification preferences
 */
router.patch('/preferences', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { fcmToken, preferences } = req.body;

    // Retrieve settings
    const settings = await prisma.accessibilitySettings.findUnique({
      where: { userId: req.user.id }
    });

    if (!settings) {
      return res.status(404).json({
        error: 'Accessibility settings profile not found',
        code: 'NOT_FOUND',
        status: 404
      });
    }

    let currentPrefs: Record<string, any> = {};
    if (typeof settings.notificationPreferences === 'string') {
      try {
        currentPrefs = JSON.parse(settings.notificationPreferences);
      } catch {
        currentPrefs = {};
      }
    } else if (settings.notificationPreferences && typeof settings.notificationPreferences === 'object') {
      currentPrefs = settings.notificationPreferences;
    }

    // 1. Add/Update fcmToken to settings/user profile if supplied
    if (fcmToken && typeof fcmToken === 'string') {
      const tokensList: string[] = currentPrefs.fcmTokens || [];
      if (!tokensList.includes(fcmToken)) {
        tokensList.push(fcmToken);
      }
      currentPrefs.fcmTokens = tokensList;

      // Update User.fcmToken too
      await prisma.user.update({
        where: { id: req.user.id },
        data: { fcmToken }
      });
    }

    // 2. Merge additional preference fields
    if (preferences && typeof preferences === 'object') {
      Object.assign(currentPrefs, preferences);
    }

    // Update settings in database
    const updatedSettings = await prisma.accessibilitySettings.update({
      where: { id: settings.id },
      data: {
        notificationPreferences: JSON.stringify(currentPrefs)
      }
    });

    const parsedSettings = {
      ...updatedSettings,
      notificationPreferences: currentPrefs
    };

    return res.status(200).json(parsedSettings);
  } catch (error) {
    next(error);
  }
});

export default router;
