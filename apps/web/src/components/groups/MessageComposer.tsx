import React, { useState, useRef, useEffect, useId } from 'react';
import { useAccessibility } from '../../hooks/useAccessibility';
import { VoiceInputButton } from '../chat/VoiceInputButton';
import { Send } from 'lucide-react';

interface MessageComposerProps {
  onSend: (content: string) => void;
  onTyping: (isTyping: boolean) => void;
  disabled?: boolean;
  groupName: string;
}

export const MessageComposer = ({
  onSend,
  onTyping,
  disabled,
  groupName,
}: MessageComposerProps) => {
  const [content, setContent] = useState('');
  const { engine } = useAccessibility();
  
  const inputId = useId();
  const hintId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSend = () => {
    if (!content.trim() || disabled) return;

    // Clear typing indicator
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      onTyping(false);
    }

    engine.haptic.trigger('buttonPress');
    engine.screenReader.announce('Message sent to group', 'polite');

    onSend(content);
    setContent('');
    
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    
    // Notify room that user is typing
    onTyping(true);

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      onTyping(false);
    }, 2000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Register voice command for "send message [content]"
  useEffect(() => {
    engine.voice.registerCommand('send message ', (spokenText?: string) => {
      if (spokenText) {
        const idx = spokenText.toLowerCase().indexOf('send message ');
        if (idx !== -1) {
          const spokenMsg = spokenText.substring(idx + 13).trim();
          if (spokenMsg) {
            onSend(spokenMsg);
            setContent('');
            engine.haptic.trigger('buttonPress');
            engine.screenReader.announce('Message sent to group', 'polite');
            requestAnimationFrame(() => {
              textareaRef.current?.focus();
            });
          }
        }
      }
    });
    
    return () => {
      engine.voice.commands.delete('send message ');
    };
  }, [onSend, engine]);

  const handleVoiceSend = (text: string) => {
    if (!text.trim() || disabled) return;
    
    onSend(text);
    setContent('');
    engine.haptic.trigger('buttonPress');
    engine.screenReader.announce('Message sent to group', 'polite');
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  return (
    <div className="flex flex-col gap-1.5 bg-bg-secondary p-4 rounded-xl border border-neutral-850">
      <div className="flex items-end gap-3">
        
        {/* Input Field */}
        <div className="flex-1">
          <label htmlFor={inputId} className="text-sm font-semibold text-text-primary block mb-1">
            Type a message to #{groupName}
          </label>
          <textarea
            id={inputId}
            ref={textareaRef}
            rows={2}
            placeholder={`Message #${groupName}`}
            value={content}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            aria-disabled={disabled}
            aria-describedby={hintId}
            className="w-full min-h-[48px] p-3 rounded-lg bg-black border border-neutral-800 text-white placeholder-neutral-500 focus:outline-none focus:border-accent-primary resize-none text-sm transition-all"
          />
        </div>

        {/* Voice Recognition Button */}
        <VoiceInputButton
          onTranscript={(text: string) => setContent(text)}
          onClear={() => setContent('')}
          onSend={handleVoiceSend}
        />

        {/* Send Action */}
        <button
          onClick={handleSend}
          disabled={disabled || !content.trim()}
          aria-disabled={disabled || !content.trim()}
          aria-label="Send message to channel"
          className="min-h-[48px] min-w-[48px] px-4 bg-accent-primary disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#00e077] text-black font-bold rounded-lg flex items-center justify-center transition-all touch-target"
        >
          <Send size={18} />
        </button>

      </div>

      <span id={hintId} className="text-xs text-text-secondary pl-1">
        Press Alt+V to toggle microphone. Say "send message [content]" or "clear" to control hands-free.
      </span>
    </div>
  );
};

export default MessageComposer;
