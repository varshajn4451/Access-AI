import dotenv from 'dotenv';
// Load environment variables first
dotenv.config();

import express from 'express';
import 'express-async-errors';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import { PrismaClient } from '@prisma/client';
import { globalRateLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';
import { SocketService } from './services/socket';

// Route Imports
import authRouter from './routes/auth';
import usersRouter from './routes/users';
import conversationsRouter from './routes/conversations';
import eventsRouter from './routes/events'; // Maps events and bookings
import groupsRouter from './routes/groups';
import notificationsRouter from './routes/notifications';

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3001;
const prisma = new PrismaClient();

// 1. Mount Security Middleware
app.use(helmet());
app.use(
  cors({
    origin:
      process.env.NODE_ENV === 'production'
        ? process.env.FRONTEND_URL || 'http://localhost:5173'
        : '*',
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'PUT', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Rate limiter applied globally
app.use(globalRateLimiter);

// 2. Body Parser
app.use(express.json());

// 2.5 Request Logging Middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const status =
      res.statusCode >= 400
        ? `\x1b[31m${res.statusCode}\x1b[0m`
        : `\x1b[32m${res.statusCode}\x1b[0m`;
    console.log(`[API] ${req.method} ${req.originalUrl} - ${status} (${duration}ms)`);
  });
  next();
});

// 3. Root Endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    message: 'AccessAI API Server is running!',
    health: `http://localhost:${PORT}/health`,
    status: 'active',
  });
});

// 4. Health Check
app.get('/health', async (req, res) => {
  try {
    // Ping the database to ensure it's actually alive
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ok',
      uptime: process.uptime(),
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      message: 'Database connection failed',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  }
});

// 5. API Routes Registration
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/conversations', conversationsRouter);
app.use('/api', eventsRouter); // Register bookings and events
app.use('/api/groups', groupsRouter);
app.use('/api/notifications', notificationsRouter);

// 6. Fallback 404 Route
app.use((req, res, next) => {
  res.status(404).json({
    error: `Cannot ${req.method} ${req.path}`,
    code: 'NOT_FOUND',
    status: 404,
  });
});

// 7. Global Error Handler
app.use(errorHandler);

// 8. Initialize Real-Time WebSocket Server
SocketService.init(server);

// 9. Start Listening
server.listen(PORT, () => {
  console.log(`=========================================`);
  console.log(`   AccessAI API Server booting up...      `);
  console.log(`   Running on port: http://localhost:${PORT}`);
  console.log(`=========================================`);
});

// 10. Process Error Handlers & Graceful Shutdown
const shutdown = async (signal: string) => {
  console.log(`\n[${signal}] Received. Shutting down gracefully...`);

  // Force close after 10s if graceful fails
  setTimeout(() => {
    console.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 10000);

  // Forcefully disconnect WebSockets immediately so the HTTP server can close
  try {
    SocketService.close();
  } catch (err) {
    console.error('Socket closure error:', err);
  }

  server.close(async () => {
    console.log('HTTP server closed.');
    try {
      await prisma.$disconnect();
      console.log('Database connections closed.');
      process.exit(0);
    } catch (err) {
      console.error('Error during shutdown cleanup:', err);
      process.exit(1);
    }
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('uncaughtException', (error) => {
  console.error(
    JSON.stringify({
      level: 'fatal',
      type: 'UNCAUGHT_EXCEPTION',
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
    })
  );
  shutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason: any, promise) => {
  console.error(
    JSON.stringify({
      level: 'fatal',
      type: 'UNHANDLED_REJECTION',
      reason: reason?.message || reason,
      stack: reason?.stack,
      timestamp: new Date().toISOString(),
    })
  );
  shutdown('UNHANDLED_REJECTION');
});
// Trigger reload
