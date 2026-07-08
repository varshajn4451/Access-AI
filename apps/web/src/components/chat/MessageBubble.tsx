import React from 'react';

interface MessageBubbleProps {
  role: 'user' | 'assistant';
  content: string;
  sentAt: string;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ role, content, sentAt }) => {
  const isUser = role === 'user';
  const timeString = new Date(sentAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const senderName = isUser ? 'User' : 'Assistant';

  const accessibilityLabel = `${senderName} said: ${content} at ${timeString}`;

  return (
    <div
      role="log"
      aria-label={accessibilityLabel}
      className={`flex flex-col max-w-[75%] p-4 rounded-xl border transition-all ${
        isUser
          ? 'self-end bg-accent-primary text-black border-accent-primary font-medium'
          : 'self-start bg-[#252525] text-text-primary border-neutral-800'
      }`}
    >
      <div
        className={`text-xs mb-1 font-bold flex items-center gap-1 ${isUser ? 'text-black opacity-80' : 'text-accent-secondary'}`}
      >
        <span>{isUser ? '👤' : '🤖'}</span>
        <span>{isUser ? 'You' : 'AccessAI'}</span>
      </div>
      <p className="text-base whitespace-pre-wrap leading-relaxed">{content}</p>
      <span
        className={`text-[10px] self-end mt-1 ${isUser ? 'text-black/70' : 'text-neutral-500'}`}
        aria-label={`sent at ${timeString}`}
      >
        {timeString}
      </span>
    </div>
  );
};

export default MessageBubble;
