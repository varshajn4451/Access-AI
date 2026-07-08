import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'your-256-bit-secret';

// Store current online users: userId -> Set of socketIds
export const onlineUsers = new Map<string, Set<string>>();

export class SocketService {
  private static io: Server | null = null;

  public static init(server: HttpServer): Server {
    this.io = new Server(server, {
      cors: {
        origin: '*', // Allows connecting from the React Vite app (localhost:3000)
        methods: ['GET', 'POST'],
      },
    });

    // JWT verification middleware for Socket connections
    this.io.use((socket: Socket, next) => {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication failed: Missing token'));
      }
      try {
        const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
        (socket as any).userId = decoded.userId;
        next();
      } catch (err) {
        next(new Error('Authentication failed: Invalid token'));
      }
    });

    this.io.on('connection', (socket: Socket) => {
      const userId = (socket as any).userId;
      console.log(`[SOCKET] User connected: ${userId} (${socket.id})`);

      // Track online status
      if (!onlineUsers.has(userId)) {
        onlineUsers.set(userId, new Set());
      }
      onlineUsers.get(userId)!.add(socket.id);

      // Notify other clients that this user is online
      socket.broadcast.emit('user-online', userId);

      // Event: Join Group Room
      socket.on('join-group', (groupId: string) => {
        socket.join(groupId);
        console.log(`[SOCKET] Socket ${socket.id} joined group: ${groupId}`);
      });

      // Event: Leave Group Room
      socket.on('leave-group', (groupId: string) => {
        socket.leave(groupId);
        console.log(`[SOCKET] Socket ${socket.id} left group: ${groupId}`);
      });

      // Event: User Typing
      socket.on('typing', ({ groupId, isTyping }: { groupId: string; isTyping: boolean }) => {
        socket.to(groupId).emit('user-typing', { groupId, userId, isTyping });
      });

      // Event: Mark Messages as Read
      socket.on(
        'read-messages',
        ({ groupId, messageIds }: { groupId: string; messageIds: string[] }) => {
          socket.to(groupId).emit('messages-read', { groupId, userId, messageIds });
        }
      );

      // Event: Send Message (Realtime Relay & Database Persistence)
      socket.on(
        'send-message',
        async ({ groupId, content }: { groupId: string; content: string }) => {
          try {
            // 1. Save new message to database
            const message = await prisma.message.create({
              data: {
                groupId,
                senderId: userId,
                content,
                messageType: 'text',
              },
              include: {
                sender: {
                  select: { id: true, name: true, email: true, disabilityType: true },
                },
              },
            });

            // 2. Broadcast message to all sockets in the group room
            this.io?.to(groupId).emit('new-message', message);

            // 3. Trigger vibrations and push notifications for offline group members
            const group = await prisma.group.findUnique({
              where: { id: groupId },
              include: { members: true },
            });

            if (group) {
              let hapticPattern: number[] = [100, 50, 100];
              if (group.vibrationPattern) {
                try {
                  hapticPattern =
                    typeof group.vibrationPattern === 'string'
                      ? JSON.parse(group.vibrationPattern)
                      : group.vibrationPattern;
                } catch (e) {
                  console.error('[SOCKET ERROR] Failed to parse haptic pattern:', e);
                }
              }
              const senderName = message.sender.name;

              for (const member of group.members) {
                if (member.userId !== userId) {
                  const isOnline =
                    onlineUsers.has(member.userId) && onlineUsers.get(member.userId)!.size > 0;

                  if (!isOnline) {
                    // Lazy load NotificationService to resolve circular dependencies
                    const { NotificationService } = await import('./notifications');

                    await NotificationService.sendPushNotification(member.userId, {
                      title: `New message in ${group.name}`,
                      body: `${senderName}: ${content.substring(0, 50)}${content.length > 50 ? '...' : ''}`,
                      type: 'groupMessage',
                      hapticPattern,
                      groupId: group.id,
                    });
                  }
                }
              }
            }
          } catch (error) {
            console.error('[SOCKET ERROR] Failed to send group message:', error);
          }
        }
      );

      socket.on('disconnect', () => {
        console.log(`[SOCKET] User disconnected: ${userId} (${socket.id})`);
        const userSockets = onlineUsers.get(userId);
        if (userSockets) {
          userSockets.delete(socket.id);
          if (userSockets.size === 0) {
            onlineUsers.delete(userId);
            // Notify other clients that this user is offline
            socket.broadcast.emit('user-offline', userId);
          }
        }
      });
    });

    return this.io;
  }

  public static getIO(): Server {
    if (!this.io) {
      throw new Error('Socket.io server is not initialized.');
    }
    return this.io;
  }

  public static close(): void {
    if (this.io) {
      console.log('[SOCKET] Forcefully disconnecting all clients for shutdown...');
      this.io.disconnectSockets(true);
      this.io.close();
      this.io = null;
    }
  }
}
