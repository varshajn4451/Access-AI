import { io, Socket } from 'socket.io-client';

let baseWsUrl = (import.meta as any).env.VITE_WS_URL || 'ws://localhost:3001';
if (
  typeof window !== 'undefined' &&
  window.location.hostname &&
  window.location.hostname !== 'localhost'
) {
  baseWsUrl = baseWsUrl.replace('localhost', window.location.hostname);
}

export let socket: Socket | null = null;

export const connectSocket = (token: string) => {
  if (socket) return socket;
  socket = io(baseWsUrl, {
    auth: { token },
    transports: ['websocket'],
  });
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const joinGroup = (groupId: string) => {
  if (socket) socket.emit('join-group', groupId);
};

export const leaveGroup = (groupId: string) => {
  if (socket) socket.emit('leave-group', groupId);
};
