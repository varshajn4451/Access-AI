import React, { useEffect, useRef } from 'react';
import { useGroupStore } from '../../stores/groupStore';
import { useAccessibility } from '../../hooks/useAccessibility';

export const MessageThread: React.FC = () => {
  const { activeGroupId, messages, typingUsers, groups } = useGroupStore();
  const { engine } = useAccessibility();
  const scrollRef = useRef<HTMLDivElement>(null);

  const activeGroup = groups.find((g) => g.id === activeGroupId);
  const groupName = activeGroup ? activeGroup.name : 'Channel';

  const threadMessages = activeGroupId ? messages[activeGroupId] || [] : [];
  const messageCount = threadMessages.length;

  const groupTyping = activeGroupId ? typingUsers[activeGroupId] || [] : [];

  // Auto scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messageCount, groupTyping.length]);

  // Voice commands: "read last message" & "read all messages"
  useEffect(() => {
    if (!activeGroupId) return;

    // Command: "read last message" -> read the latest message
    engine.voice.registerCommand('read last message', () => {
      const msgs = getLatestMessages();
      if (msgs.length === 0) {
        engine.voice.speak('There are no messages in this group yet.');
        return;
      }
      const last = msgs[msgs.length - 1];
      engine.voice.speak(`${last.senderName || 'Someone'} said: ${last.content}`);
    });

    // Command: "read all messages" -> read the last 5 messages
    engine.voice.registerCommand('read all messages', () => {
      const msgs = getLatestMessages();
      if (msgs.length === 0) {
        engine.voice.speak('There are no messages in this group yet.');
        return;
      }
      const count = Math.min(5, msgs.length);
      const lastN = msgs.slice(-count);
      
      let speechText = `Reading the last ${count} messages. `;
      lastN.forEach((msg, idx) => {
        speechText += `Message ${idx + 1} from ${msg.senderName || 'Someone'}: ${msg.content}. `;
      });

      engine.voice.speak(speechText);
    });

    return () => {
      engine.voice.commands.delete('read last message');
      engine.voice.commands.delete('read all messages');
    };
  }, [activeGroupId, messageCount]); // Re-register when messages list changes

  const getLatestMessages = () => {
    return useGroupStore.getState().messages[activeGroupId!] || [];
  };

  return (
    <div className="flex-1 flex flex-col justify-between h-full overflow-hidden">
      {/* Messages View */}
      <div
        role="log"
        aria-label={`Messages in ${groupName}`}
        aria-live="polite"
        className="flex-1 flex flex-col gap-4 overflow-y-auto pr-2 mb-4"
      >
        {threadMessages.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-text-secondary text-sm">
            This is the start of the channel conversation. Say hello!
          </div>
        ) : (
          threadMessages.map((msg) => {
            const timeString = new Date(msg.sentAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            const senderName = msg.senderName || (msg as any).sender?.name || 'Someone';
            const accessibleLabel = `${senderName} at ${timeString}: ${msg.content}`;

            return (
              <div
                key={msg.id}
                role="document"
                aria-label={accessibleLabel}
                className="flex flex-col p-3 rounded-lg border border-neutral-900 bg-neutral-950/40 max-w-[85%] self-start"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-sm font-bold text-accent-secondary">{senderName}</span>
                  <span className="text-[10px] text-neutral-500">{timeString}</span>
                </div>
                <p className="text-sm text-white whitespace-pre-wrap">{msg.content}</p>
              </div>
            );
          })
        )}
        
        {/* Typing indicator */}
        {groupTyping.length > 0 && (
          <div
            className="text-xs text-accent-primary animate-pulse py-1 pl-1"
            aria-live="polite"
            role="status"
          >
            {groupTyping.join(', ')} {groupTyping.length === 1 ? 'is' : 'are'} typing...
          </div>
        )}

        <div ref={scrollRef} />
      </div>
    </div>
  );
};

export default MessageThread;
