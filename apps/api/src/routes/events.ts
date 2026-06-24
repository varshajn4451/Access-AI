import { Router, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';
import { NotificationService } from '../services/notifications';

const router = Router();
const prisma = new PrismaClient();

// Helper to parse SQLite serialized Event fields
const parseEvent = (e: any) => {
  if (!e) return null;
  const parsed = { ...e };
  if (typeof parsed.accessibilityFeatures === 'string') {
    try {
      parsed.accessibilityFeatures = JSON.parse(parsed.accessibilityFeatures);
    } catch {
      parsed.accessibilityFeatures = [];
    }
  }
  return parsed;
};

// Helper to parse Booking fields
const parseBooking = (b: any) => {
  if (!b) return null;
  const parsed = { ...b };
  if (typeof parsed.reminderSettings === 'string') {
    try {
      parsed.reminderSettings = JSON.parse(parsed.reminderSettings);
    } catch {
      parsed.reminderSettings = {};
    }
  }
  if (parsed.event) {
    parsed.event = parseEvent(parsed.event);
  }
  return parsed;
};

/**
 * GET /api/events
 * List events with search/date/category parameters
 */
router.get('/events', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { search, date, category } = req.query;

    const whereClause: any = {};

    if (search && typeof search === 'string') {
      whereClause.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
        { location: { contains: search } },
      ];
    }

    if (category && typeof category === 'string') {
      whereClause.category = category;
    }

    if (date && typeof date === 'string') {
      const queryDate = new Date(date);
      if (!isNaN(queryDate.getTime())) {
        const startOfDay = new Date(queryDate.setHours(0, 0, 0, 0));
        const endOfDay = new Date(queryDate.setHours(23, 59, 59, 999));
        whereClause.datetime = {
          gte: startOfDay,
          lte: endOfDay,
        };
      }
    }

    const events = await prisma.event.findMany({
      where: whereClause,
      orderBy: { datetime: 'asc' },
    });

    const parsed = events.map(parseEvent);
    return res.status(200).json(parsed);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/events/:id
 * Retrieve details for a specific event
 */
router.get('/events/:id', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const event = await prisma.event.findUnique({
      where: { id },
    });

    if (!event) {
      return res.status(404).json({
        error: 'Event not found',
        code: 'NOT_FOUND',
        status: 404,
      });
    }

    return res.status(200).json(parseEvent(event));
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/events/:id/book
 * Book an event and schedule reminder
 */
router.post('/events/:id/book', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { reminderSettings } = req.body;

    const event = await prisma.event.findUnique({
      where: { id },
    });

    if (!event) {
      return res.status(404).json({
        error: 'Event not found',
        code: 'NOT_FOUND',
        status: 404,
      });
    }

    // Check duplicate booking
    const existing = await prisma.booking.findFirst({
      where: {
        userId: req.user.id,
        eventId: id,
      },
    });

    if (existing) {
      return res.status(400).json({
        error: 'You have already booked this event',
        code: 'DUPLICATE_BOOKING',
        status: 400,
      });
    }

    // Create booking
    const booking = await prisma.booking.create({
      data: {
        userId: req.user.id,
        eventId: id,
        reminderSettings: typeof reminderSettings === 'string'
          ? reminderSettings
          : JSON.stringify(reminderSettings || { minutesBefore: 30 }),
      },
      include: {
        event: true,
      },
    });

    // Schedule node-cron reminder
    await NotificationService.scheduleEventReminder(booking.id);

    return res.status(201).json(parseBooking(booking));
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/bookings
 * Get current user's event bookings
 */
router.get('/bookings', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { userId: req.user.id }, // Query level security check
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
    const parsed = bookings.map(parseBooking);
    return res.status(200).json(parsed);
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/bookings/:id
 * Cancel user's event booking
 */
router.delete('/bookings/:id', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    // Enforce booking ownership inside the query constraint
    const booking = await prisma.booking.findFirst({
      where: {
        id,
        userId: req.user.id,
      },
    });

    if (!booking) {
      return res.status(404).json({
        error: 'Booking not found or access denied',
        code: 'NOT_FOUND',
        status: 404,
      });
    }

    // Cancel Cron task
    NotificationService.cancelEventReminder(id);

    // Delete DB record
    await prisma.booking.delete({
      where: { id },
    });

    return res.status(200).json({
      message: 'Booking cancelled successfully',
      status: 200,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/bookings/:id/reschedule
 * Modify booking reminder or timing parameters
 */
router.patch('/bookings/:id/reschedule', requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { reminderSettings } = req.body;

    const booking = await prisma.booking.findFirst({
      where: {
        id,
        userId: req.user.id, // Enforce ownership at query level
      },
    });

    if (!booking) {
      return res.status(404).json({
        error: 'Booking not found or access denied',
        code: 'NOT_FOUND',
        status: 404,
      });
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: {
        reminderSettings: typeof reminderSettings === 'string'
          ? reminderSettings
          : JSON.stringify(reminderSettings || {}),
      },
      include: {
        event: true,
      },
    });

    // Reschedule reminder
    await NotificationService.scheduleEventReminder(updated.id);

    return res.status(200).json(parseBooking(updated));
  } catch (error) {
    next(error);
  }
});

export default router;
