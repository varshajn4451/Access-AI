import React, { useEffect, useRef } from 'react';
import { useChatStore } from '../../stores/chatStore';
import { useAccessibility } from '../../hooks/useAccessibility';
import { MessageBubble } from './MessageBubble';
import { MessageInput } from './MessageInput';
import { ConversationHistory } from './ConversationHistory';

export const ChatWindow: React.FC = () => {
  const { activeConversationId, messages, sendMessage, isLoading, fetchConversations } =
    useChatStore();
  const { engine, isBlind, settings, isDeaf } = useAccessibility();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load conversations list on mount
  useEffect(() => {
    fetchConversations();
  }, []);

  const activeMessages = activeConversationId ? messages[activeConversationId] || [] : [];
  const messageCount = activeMessages.length;

  // Auto-scroll to bottom of message list on updates
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messageCount, isLoading]);

  // Monitor incoming AI assistant messages to trigger accessibility actions
  useEffect(() => {
    if (messageCount === 0) return;
    const lastMsg = activeMessages[messageCount - 1];

    if (lastMsg && lastMsg.role === 'assistant') {
      // 1. Trigger haptic vibration pulse
      if (isDeaf) {
        engine.haptic.trigger('newMessage');
      }

      // 2. Announce via LiveAnnouncer
      engine.screenReader.announce('New message from AccessAI', 'polite');

      // 3. TTS speech vocalization for blind users
      if (isBlind || settings.screenReaderMode) {
        engine.voice.speak(lastMsg.content);
      }
    }
  }, [messageCount]);

  const handleSend = async (content: string) => {
    if (!activeConversationId) return;
    try {
      await sendMessage(activeConversationId, content);
    } catch (e: any) {
      engine.haptic.trigger('error');
      engine.screenReader.announce(e.error || 'Failed to send message', 'assertive');
      if (isBlind) {
        engine.voice.speak("I'm having trouble responding right now. Please try again.");
      }
    }
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 h-[calc(100vh-140px)] w-full">
      {/* History Sidebar */}
      <ConversationHistory />

      {/* Main chat interface */}
      <div className="flex-1 flex flex-col justify-between bg-bg-secondary border border-neutral-850 p-4 rounded-xl h-full overflow-hidden">
        {activeConversationId ? (
          <>
            {/* Messages Feed */}
            <div
              className="flex-1 flex flex-col gap-4 overflow-y-auto pr-2 mb-4"
              role="log"
              aria-label="AI conversation"
              aria-live="polite"
            >
              {activeMessages.length === 0 && !isLoading ? (
                <div className="flex-1 flex items-center justify-center text-text-secondary text-sm">
                  Say hello to try voice input or start typing below!
                </div>
              ) : (
                activeMessages.map((msg, idx) => (
                  <MessageBubble
                    key={idx}
                    role={msg.role || 'assistant'}
                    content={msg.content}
                    sentAt={msg.sentAt}
                  />
                ))
              )}
              {isLoading && (
                <div
                  className="self-start bg-[#252525] text-text-secondary border border-neutral-800 p-4 rounded-xl flex items-center gap-2"
                  role="status"
                  aria-busy="true"
                  aria-label="AccessAI is thinking..."
                >
                  <div className="flex gap-1 mr-1">
                    <span
                      className="h-2.5 w-2.5 bg-accent-secondary rounded-full animate-bounce"
                      style={{ animationDelay: '0ms' }}
                    />
                    <span
                      className="h-2.5 w-2.5 bg-accent-secondary rounded-full animate-bounce"
                      style={{ animationDelay: '150ms' }}
                    />
                    <span
                      className="h-2.5 w-2.5 bg-accent-secondary rounded-full animate-bounce"
                      style={{ animationDelay: '300ms' }}
                    />
                  </div>
                  <span className="text-sm font-semibold flex items-center gap-1">
                    <span>🤖</span> AccessAI is thinking...
                  </span>
                </div>
              )}
              {/* Anchor element for scrolling */}
              <div ref={scrollRef} />
            </div>

            {/* Input Composer */}
            <MessageInput onSend={handleSend} disabled={isLoading} />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-text-secondary text-sm">
            Select a conversation on the left, or click the plus button to create a new session.
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatWindow;
