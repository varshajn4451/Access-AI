# Socket Service (API)

## Overview

The Socket Service orchestrates real-time WebSocket communication utilizing `socket.io`. It manages user presence, grouping, and instantaneous message delivery across the platform.

## Key Responsibilities

1. **Authentication**: Intercepts connections and validates JSON Web Tokens (JWT) provided in the handshake, rejecting unauthorized connections and extracting user identities.
2. **Presence Tracking**: Maintains an in-memory map of online users (mapping user IDs to a set of active socket connection IDs). Broadly emits `user-online` and `user-offline` events to connected clients.
3. **Room Management**: Allows sockets to join and leave specific group rooms for compartmentalized broadcasting.
4. **Message Broadcasting and Persistence**: Listens for new messages, persists them to the Prisma database, and relays the payload to all users in the corresponding group room.
5. **Offline Notifications**: Intelligently triggers the Notification Service to send push notifications to group members who are currently offline.

## Important Events

### connection

Fired when a client connects. The service extracts the user ID, tracks them as online, and broadcasts their status.

### join-group & leave-group

Manages subscription to specific conversation rooms.

### typing

Relays typing indicators (`isTyping` boolean) to a specific group.

### read-messages

Relays read receipts for specific message IDs within a group.

### send-message

The core messaging event. Expects a `groupId` and `content`. Saves to the database, emits `new-message` to the room, and handles offline push notifications.

### disconnect

Cleans up the memory map when a client drops, broadcasting an offline event if no other sockets exist for that user.
