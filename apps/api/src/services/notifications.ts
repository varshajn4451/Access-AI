import * as admin from 'firebase-admin';
import * as cron from 'node-cron';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Initialize Firebase Admin SDK
let firebaseApp: admin.app.App | null = null;
try {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  let privateKey = process.env.FIREBASE_PRIVATE_KEY;

  const isPlaceholder =
    projectId?.includes('placeholder') ||
    clientEmail?.includes('placeholder') ||
    privateKey?.includes('placeholder');

  if (projectId && clientEmail && privateKey && !isPlaceholder) {
    privateKey = privateKey.replace(/\\n/g, '\n').replace(/"/g, ''); // Fix formatting issues
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
    console.log('Firebase Admin initialized successfully.');
  } else {
    console.warn('[INFO] Firebase credentials are missing or are placeholders in .env.');
    console.warn(
      '[INFO] Push notifications will run in Mock mode. To fix Firebase, provide real credentials.'
    );
  }
} catch (error: any) {
  console.warn(
    `[WARN] Firebase initialization failed (${error.message || 'Unknown error'}). Push notifications will run in Mock mode.`
  );
}

// Global registry of scheduled node-cron tasks to prevent memory leaks
const scheduledReminders = new Map<string, cron.ScheduledTask>();

export class NotificationService {
  /**
   * Send push notification to a user using FCM
   */
  public static async sendPushNotification(
    userId: string,
    payload: {
      title: string;
      body: string;
      type: string;
      hapticPattern: number[];
      groupId?: string;
    }
  ): Promise<void> {
    try {
      // 1. Get user preferences and FCM tokens from DB
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { settings: true },
      });

      if (!user) {
        throw new Error(`User ${userId} not found`);
      }

      // Save notification to notification table history
      const savedNotification = await prisma.notification.create({
        data: {
          userId: user.id,
          title: payload.title,
          body: payload.body,
          type: payload.type,
          hapticPattern: JSON.stringify(payload.hapticPattern), // JSON string for SQLite
          read: false,
        },
      });

      const settings = user.settings;
      let prefs: Record<string, any> = {};
      if (typeof settings?.notificationPreferences === 'string') {
        try {
          prefs = JSON.parse(settings.notificationPreferences);
        } catch {
          prefs = {};
        }
      } else if (
        settings?.notificationPreferences &&
        typeof settings.notificationPreferences === 'object'
      ) {
        prefs = settings.notificationPreferences;
      }

      const fcmTokens: string[] = prefs.fcmTokens || [];

      console.log(`[PUSH] Stored notification ${savedNotification.id} for user ${user.name}`);

      if (fcmTokens.length === 0) {
        console.log(`[PUSH MOCK] No FCM tokens for user ${user.name}. Skipping send.`);
        return;
      }

      const message: admin.messaging.MulticastMessage = {
        tokens: fcmTokens,
        notification: {
          title: payload.title,
          body: payload.body,
        },
        data: {
          type: payload.type,
          hapticPattern: JSON.stringify(payload.hapticPattern),
          groupId: payload.groupId || '',
          notificationId: savedNotification.id,
        },
      };

      if (firebaseApp) {
        const response = await admin.messaging().sendEachForMulticast(message);
        console.log(
          `[PUSH SUCCESS] Multicast delivery status: ${response.successCount} sent successfully.`
        );
      } else {
        console.log(`[PUSH MOCK] Send push payload directly in mock:`, JSON.stringify(message));
      }
    } catch (error) {
      console.error('[PUSH ERROR] Failed to send push notification:', error);
    }
  }

  /**
   * Schedule event reminders (30 minutes prior to event.datetime)
   */
  public static async scheduleEventReminder(bookingId: string): Promise<void> {
    try {
      // 1. Load booking with event details
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          event: true,
          user: {
            include: { settings: true },
          },
        },
      });

      if (!booking || !booking.event) {
        throw new Error(`Booking ${bookingId} not found`);
      }

      const event = booking.event;
      const eventTime = new Date(event.datetime).getTime();
      const triggerTimeMs = eventTime - 30 * 60 * 1000; // 30 minutes before

      // Cancel if already scheduled
      const existingTask = scheduledReminders.get(bookingId);
      if (existingTask) {
        existingTask.stop();
        scheduledReminders.delete(bookingId);
      }

      // If event starts in less than 30 minutes or has already passed, schedule immediately in 5 seconds
      let triggerTime = new Date(triggerTimeMs);
      if (triggerTimeMs <= Date.now()) {
        triggerTime = new Date(Date.now() + 5000);
      }

      const minute = triggerTime.getMinutes();
      const hour = triggerTime.getHours();
      const day = triggerTime.getDate();
      const month = triggerTime.getMonth() + 1; // 1-indexed

      const cronExpression = `${minute} ${hour} ${day} ${month} *`;

      console.log(
        `[SCHEDULE] Scheduled reminder for Event "${event.title}" on cron: ${cronExpression} (Booking ID: ${bookingId})`
      );

      const task = cron.schedule(cronExpression, async () => {
        // Stop and remove job so it runs only once
        task.stop();
        scheduledReminders.delete(bookingId);

        console.log(`[REMINDER TRIGGERED] Executing reminder for booking ${bookingId}`);

        // Custom adaptations based on disability profiles
        let userDisabilities: string[] = [];
        if (typeof booking.user.disabilityType === 'string') {
          try {
            userDisabilities = JSON.parse(booking.user.disabilityType);
          } catch {
            userDisabilities = [];
          }
        }

        let eventFeatures: string[] = [];
        if (typeof event.accessibilityFeatures === 'string') {
          try {
            eventFeatures = JSON.parse(event.accessibilityFeatures);
          } catch {
            eventFeatures = [];
          }
        }

        const isBlind = userDisabilities.includes('blind');
        const features = eventFeatures.join(', ');

        const title = 'Event Reminder';
        const body = isBlind
          ? `Your event "${event.title}" starts in 30 minutes at ${event.location || 'Online'}. Accessibility features: ${features || 'none'}.`
          : `Your event "${event.title}" starts in 30 minutes`;

        await this.sendPushNotification(booking.userId, {
          title,
          body,
          type: 'eventReminder',
          hapticPattern: [300],
        });
      });

      scheduledReminders.set(bookingId, task);
    } catch (error) {
      console.error('[SCHEDULE ERROR] Failed to schedule event reminder:', error);
    }
  }

  /**
   * Cancel a scheduled event reminder
   */
  public static cancelEventReminder(bookingId: string): void {
    const task = scheduledReminders.get(bookingId);
    if (task) {
      task.stop();
      scheduledReminders.delete(bookingId);
      console.log(`[SCHEDULE] Cancelled scheduled reminder for Booking ID: ${bookingId}`);
    }
  }
}
