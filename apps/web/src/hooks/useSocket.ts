import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/authStore';
import { useGroupStore } from '../stores/groupStore';
import { useAccessibility } from './useAccessibility';

const WS_URL = (import.meta as any).env.VITE_WS_URL || 'ws://localhost:3001';

export const useSocket = () => {
  const socketRef = useRef<Socket | null>(null);
  const [socketInstance, setSocketInstance] = useState<Socket | null>(null);
  const { token, user } = useAuthStore();
  const { activeGroupId, addMessage, updateTyping, groups } = useGroupStore();
  const { engine } = useAccessibility();

  useEffect(() => {
    if (!token || !user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocketInstance(null);
      }
      return;
    }

    // Initialize Socket Connection
    const socket = io(WS_URL, {
      auth: { token },
      transports: ['websocket'],
    });

    socketRef.current = socket;
    setTimeout(() => setSocketInstance(socket), 0);

    socket.on('connect', () => {
      console.log('[SOCKET] Connected to real-time server.');
      // Auto-join active group if loaded
      if (activeGroupId) {
        socket.emit('join-group', activeGroupId);
      }
    });

    // Handle New Message Event
    socket.on('new-message', (message: any) => {
      const { groupId, sender, content } = message;
      addMessage(groupId, message);

      // Trigger accessibility cues
      const targetGroup = groups.find((g) => g.id === groupId);
      const groupName = targetGroup ? targetGroup.name : 'Group';

      // 1. Live announcement
      const preview = content.substring(0, 20);
      engine.screenReader.announce(
        `New message in ${groupName} from ${sender.name}: ${preview}${content.length > 20 ? '...' : ''}`
      );

      // 2. Vibration Pattern trigger
      const pattern = targetGroup?.vibrationPattern || [100, 50, 100];
      engine.haptic.trigger(pattern);
    });

    // Handle User Typing
    socket.on('user-typing', ({ groupId, userId, isTyping }: any) => {
      // Find user name from group membership list if possible
      const group = groups.find((g) => g.id === groupId);
      const member = group?.members?.find((m) => m.userId === userId);
      const name = (member as any)?.user?.name || member?.name || 'Someone';

      updateTyping(groupId, name, isTyping);

      if (isTyping && activeGroupId === groupId) {
        engine.screenReader.announce(`${name} is typing`, 'polite');
      }
    });

    socket.on('user-online', (userId: string) => {
      console.log(`[SOCKET] User went online: ${userId}`);
    });

    socket.on('user-offline', (userId: string) => {
      console.log(`[SOCKET] User went offline: ${userId}`);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketInstance(null);
    };
  }, [token, user?.id]); // Reconnect when authentication states change

  // Join/leave rooms on group switch
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !socket.connected) return;

    if (activeGroupId) {
      socket.emit('join-group', activeGroupId);
    }

    return () => {
      if (activeGroupId) {
        socket.emit('leave-group', activeGroupId);
      }
    };
  }, [activeGroupId]);

  const sendSocketMessage = (groupId: string, content: string) => {
    const socket = socketRef.current;
    if (socket && socket.connected) {
      socket.emit('send-message', { groupId, content });
    }
  };

  const sendTypingStatus = (groupId: string, isTyping: boolean) => {
    const socket = socketRef.current;
    if (socket && socket.connected) {
      socket.emit('typing', { groupId, isTyping });
    }
  };

  return {
    socket: socketInstance,
    sendMessage: sendSocketMessage,
    sendTyping: sendTypingStatus,
  };
};
