export interface User {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  disabilityType: string[];
  settings?: AccessibilitySettings;
}

export interface AccessibilitySettings {
  id?: string;
  userId?: string;
  hapticEnabled: boolean;
  hapticIntensity: 'off' | 'low' | 'medium' | 'high';
  voiceSpeed: number;
  voicePitch: number;
  highContrast: boolean;
  largeText: boolean;
  screenReaderMode: boolean;
  notificationPreferences?: Record<string, boolean>;
}

export interface Message {
  id: string;
  role?: 'user' | 'assistant';
  senderId?: string;
  senderName?: string;
  content: string;
  sentAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: string;
}

export interface Event {
  id: string;
  title: string;
  description?: string;
  datetime: string;
  location?: string;
  category: string;
  accessibilityFeatures: string[];
}

export interface Booking {
  id: string;
  eventId: string;
  event: Event;
  bookedAt: string;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  vibrationPattern: number[];
  members: GroupMember[];
}

export interface GroupMember {
  userId: string;
  name: string;
  role: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: string;
  hapticPattern: number[];
  read: boolean;
  createdAt: string;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  code?: string;
}
