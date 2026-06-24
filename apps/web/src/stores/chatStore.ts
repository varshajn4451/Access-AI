import { create } from 'zustand';
import { api } from '../services/api';
import { Conversation } from '@accessai/shared';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: Record<string, any[]>; // maps conversationId to array of { role, content, sentAt }
  isLoading: boolean;
  fetchConversations: () => Promise<void>;
  createConversation: () => Promise<string>;
  loadConversation: (id: string) => Promise<void>;
  sendMessage: (conversationId: string, content: string) => Promise<void>;
}

export const useChatStore = create<ChatState>()((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: {},
  isLoading: false,

  fetchConversations: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/api/conversations');
      set({ conversations: response.data, isLoading: false });
    } catch (error) {
      console.error('Failed to load conversations:', error);
      set({ isLoading: false });
    }
  },

  createConversation: async () => {
    set({ isLoading: true });
    try {
      const response = await api.post('/api/conversations');
      const newConv: Conversation = response.data;
      
      set((state) => ({
        conversations: [newConv, ...state.conversations],
        activeConversationId: newConv.id,
        messages: {
          ...state.messages,
          [newConv.id]: [],
        },
        isLoading: false,
      }));
      return newConv.id;
    } catch (error) {
      console.error('Failed to create conversation:', error);
      set({ isLoading: false });
      throw error;
    }
  },

  loadConversation: async (id: string) => {
    set({ isLoading: true });
    try {
      const response = await api.get(`/api/conversations/${id}`);
      const conversation: Conversation = response.data;
      
      set((state) => ({
        activeConversationId: id,
        messages: {
          ...state.messages,
          [id]: conversation.messages || [],
        },
        isLoading: false,
      }));
    } catch (error) {
      console.error(`Failed to load conversation ${id}:`, error);
      set({ isLoading: false });
    }
  },

  sendMessage: async (conversationId: string, content: string) => {
    // 1. Optimistically append user message to local state
    const currentMessages = get().messages[conversationId] || [];
    const optimisticMessage = {
      role: 'user',
      content,
      sentAt: new Date().toISOString(),
    };

    set((state) => ({
      messages: {
        ...state.messages,
        [conversationId]: [...currentMessages, optimisticMessage],
      },
    }));

    try {
      const response = await api.post(`/api/conversations/${conversationId}/messages`, { content });
      const { messages } = response.data; // response contains full updated array from DB

      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: messages,
        },
      }));
    } catch (error) {
      console.error('Failed to send AI message:', error);
      // Revert to original
      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: currentMessages,
        },
      }));
      throw error;
    }
  },
}));
