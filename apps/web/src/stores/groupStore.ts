import { create } from 'zustand';
import { api } from '../services/api';
import { Group, Message } from '@accessai/shared';

interface GroupState {
  groups: Group[];
  activeGroupId: string | null;
  messages: Record<string, Message[]>; // maps groupId to Message[]
  typingUsers: Record<string, string[]>; // maps groupId to string[] (names)
  unreadCounts: Record<string, number>; // maps groupId to unreadCount
  isLoading: boolean;
  
  fetchGroups: () => Promise<void>;
  createGroup: (name: string, description?: string) => Promise<void>;
  fetchMessages: (groupId: string) => Promise<void>;
  sendMessage: (groupId: string, content: string) => Promise<void>;
  switchGroup: (id: string | null) => void;
  
  // Real-time socket sync utilities
  addMessage: (groupId: string, message: Message) => void;
  updateTyping: (groupId: string, username: string, isTyping: boolean) => void;
  incrementUnread: (groupId: string) => void;
  clearUnread: (groupId: string) => void;
}

export const useGroupStore = create<GroupState>()((set, get) => ({
  groups: [],
  activeGroupId: null,
  messages: {},
  typingUsers: {},
  unreadCounts: {},
  isLoading: false,

  fetchGroups: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/api/groups');
      const groups: Group[] = response.data;
      set({ groups, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch groups:', error);
      set({ isLoading: false });
    }
  },

  createGroup: async (name: string, description?: string) => {
    set({ isLoading: true });
    try {
      const response = await api.post('/api/groups', { name, description });
      const newGroup: Group = response.data;
      set((state) => ({
        groups: [...state.groups, newGroup],
        isLoading: false,
      }));
    } catch (error) {
      console.error('Failed to create group:', error);
      set({ isLoading: false });
      throw error;
    }
  },

  fetchMessages: async (groupId: string) => {
    set({ isLoading: true });
    try {
      const response = await api.get(`/api/groups/${groupId}/messages`);
      const groupMessages: Message[] = response.data;
      set((state) => ({
        messages: {
          ...state.messages,
          [groupId]: groupMessages,
        },
        isLoading: false,
      }));
    } catch (error) {
      console.error(`Failed to fetch messages for group ${groupId}:`, error);
      set({ isLoading: false });
    }
  },

  sendMessage: async (groupId: string, content: string) => {
    // We send via HTTP so standard fallback is always covered;
    // socket relays will broadcast the message to everyone including ourselves
    try {
      await api.post(`/api/groups/${groupId}/messages`, { content });
    } catch (error) {
      console.error('Failed to send group message:', error);
      throw error;
    }
  },

  switchGroup: (id: string | null) => {
    set({ activeGroupId: id });
    if (id) {
      get().clearUnread(id);
      get().fetchMessages(id);
    }
  },

  addMessage: (groupId: string, message: Message) => {
    const current = get().messages[groupId] || [];
    // Deduplicate just in case of race conditions with socket & http
    if (current.find((m) => m.id === message.id)) return;

    set((state) => ({
      messages: {
        ...state.messages,
        [groupId]: [...current, message],
      },
    }));

    // Increment unread if not currently active
    if (groupId !== get().activeGroupId) {
      get().incrementUnread(groupId);
    }
  },

  updateTyping: (groupId: string, name: string, isTyping: boolean) => {
    const currentList = get().typingUsers[groupId] || [];
    let nextList = [...currentList];
    
    if (isTyping) {
      if (!nextList.includes(name)) {
        nextList.push(name);
      }
    } else {
      nextList = nextList.filter((n) => n !== name);
    }

    set((state) => ({
      typingUsers: {
        ...state.typingUsers,
        [groupId]: nextList,
      },
    }));
  },

  incrementUnread: (groupId: string) => {
    const currentCount = get().unreadCounts[groupId] || 0;
    set((state) => ({
      unreadCounts: {
        ...state.unreadCounts,
        [groupId]: currentCount + 1,
      },
    }));
  },

  clearUnread: (groupId: string) => {
    set((state) => ({
      unreadCounts: {
        ...state.unreadCounts,
        [groupId]: 0,
      },
    }));
  },
}));
