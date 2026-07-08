import dotenv from 'dotenv';
// Load environment variables first
dotenv.config();

import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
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

// 1. Mount Security Middleware
app.use(helmet());
app.use(
  cors({
    origin: '*', // In production, replace with VITE_API_URL or local web server origin
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'PUT', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Rate limiter applied globally
app.use(globalRateLimiter);

// 2. Body Parser
app.use(express.json());

// 3. Root Endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    message: 'AccessAI API Server is running!',
    health: `http://localhost:${PORT}/health`,
    status: 'active'
  });
});

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

// 4. API Routes Registration
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/conversations', conversationsRouter);
app.use('/api', eventsRouter); // Register bookings and events
app.use('/api/groups', groupsRouter);
app.use('/api/notifications', notificationsRouter);

// 5. Fallback 404 Route
app.use((req, res, next) => {
  res.status(404).json({
    error: `Cannot ${req.method} ${req.path}`,
    code: 'NOT_FOUND',
    status: 404,
  });
});

// 6. Global Error Handler
app.use(errorHandler);

// 7. Initialize Real-Time WebSocket Server
SocketService.init(server);

// 8. Start Listening
server.listen(PORT, () => {
  console.log(`=========================================`);
  console.log(`   AccessAI API Server booting up...      `);
  console.log(`   Running on port: http://localhost:${PORT}`);
  console.log(`=========================================`);
});
// Trigger reload

