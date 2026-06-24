export const HAPTIC_PATTERNS = {
  newMessage:    [100, 50, 100],
  eventReminder: [300],
  urgent:        [100, 50, 100, 50, 100],
  success:       [50, 100, 200],
  error:         [200, 100, 50],
  buttonPress:   [50],
  longConfirm:   [100, 100, 100],
} as const;

export const DISABILITY_TYPES = ['deaf', 'blind', 'motor'] as const;

export const VOICE_COMMANDS = {
  navigation: ['go to chat', 'go to events', 'go to groups', 'go to settings'],
  chat:       ['send', 'new conversation', 'read last message', 'clear'],
  events:     ['what events', 'book', 'search for', 'show my bookings'],
  groups:     ['switch to', 'send message', 'read last message', 'create group'],
  global:     ['help', 'stop', 'read page', 'go back'],
} as const;

export const WCAG_COLORS = {
  bgPrimary:       '#000000',
  bgSecondary:     '#1A1A1A',
  textPrimary:     '#FFFFFF',
  textSecondary:   '#CCCCCC',
  accentPrimary:   '#00FF88',
  accentSecondary: '#00CCFF',
  error:           '#FF4444',
  warning:         '#FFAA00',
  success:         '#00FF88',
} as const;
