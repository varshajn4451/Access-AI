import { create } from 'zustand';
import { api } from '../services/api';
import { Event, Booking } from '@accessai/shared';

interface EventState {
  events: Event[];
  bookings: Booking[];
  searchQuery: string;
  isLoading: boolean;
  setSearchQuery: (query: string) => void;
  fetchEvents: (query?: string) => Promise<void>;
  fetchBookings: () => Promise<void>;
  bookEvent: (eventId: string, reminderSettings?: any) => Promise<void>;
  cancelBooking: (bookingId: string) => Promise<void>;
}

export const useEventStore = create<EventState>()((set, get) => ({
  events: [],
  bookings: [],
  searchQuery: '',
  isLoading: false,

  setSearchQuery: (query: string) => set({ searchQuery: query }),

  fetchEvents: async (query?: string) => {
    set({ isLoading: true });
    try {
      const qString = query !== undefined ? query : get().searchQuery;
      const response = await api.get('/api/events', {
        params: { search: qString },
      });
      set({ events: response.data, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch events:', error);
      set({ isLoading: false });
    }
  },

  fetchBookings: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/api/bookings');
      set({ bookings: response.data, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch bookings:', error);
      set({ isLoading: false });
    }
  },

  bookEvent: async (eventId: string, reminderSettings?: any) => {
    set({ isLoading: true });
    try {
      const response = await api.post(`/api/events/${eventId}/book`, {
        reminderSettings: reminderSettings || {},
      });
      const newBooking: Booking = response.data;
      
      // Update state
      set((state) => ({
        bookings: [newBooking, ...state.bookings],
        isLoading: false,
      }));
    } catch (error) {
      console.error(`Failed to book event ${eventId}:`, error);
      set({ isLoading: false });
      throw error;
    }
  },

  cancelBooking: async (bookingId: string) => {
    set({ isLoading: true });
    try {
      await api.delete(`/api/bookings/${bookingId}`);
      
      // Remove from local state
      set((state) => ({
        bookings: state.bookings.filter((b) => b.id !== bookingId),
        isLoading: false,
      }));
    } catch (error) {
      console.error(`Failed to cancel booking ${bookingId}:`, error);
      set({ isLoading: false });
      throw error;
    }
  },
}));
