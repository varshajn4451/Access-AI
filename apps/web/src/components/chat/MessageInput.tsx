import React, { useState, useId, useRef, useEffect } from 'react';
import { useAccessibility } from '../../hooks/useAccessibility';
import { VoiceInputButton } from './VoiceInputButton';
import { Send } from 'lucide-react';

interface MessageInputProps {
  onSend: (content: string) => void;
  disabled?: boolean;
}

export const MessageInput: React.FC<MessageInputProps> = ({ onSend, disabled }) => {
  const [content, setContent] = useState('');
  const { engine } = useAccessibility();

  const inputId = useId();
  const hintId = useId();
  const countId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    if (!content.trim() || disabled) return;

    engine.haptic.trigger('buttonPress');
    engine.screenReader.announce('Message sent', 'polite');

    onSend(content);
    setContent('');

    // Focus back to textarea
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleVoiceTranscript = (text: string) => {
    setContent(text);
  };

  const handleVoiceSend = (text: string) => {
    if (!text.trim() || disabled) return;
    engine.haptic.trigger('buttonPress');
    engine.screenReader.announce('Message sent', 'polite');
    onSend(text);
    setContent('');
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  // Focus textarea on load
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  // Listen to global voice command custom events for clearing input
  useEffect(() => {
    const handleClearCommand = () => {
      setContent('');
      engine.screenReader.announce('Input cleared', 'polite');
    };
    window.addEventListener('clear-chat-input', handleClearCommand);
    return () => window.removeEventListener('clear-chat-input', handleClearCommand);
  }, [engine]);

  return (
    <div className="flex flex-col gap-2 w-full bg-bg-secondary p-4 rounded-xl border border-neutral-850">
      <div className="flex items-end gap-3">
        {/* Textarea Label for screen readers */}
        <div className="flex-1">
          <label htmlFor={inputId} className="text-sm font-semibold text-text-primary block mb-1">
            Type your message
          </label>
          <textarea
            id={inputId}
            ref={textareaRef}
            rows={2}
            placeholder="Type your message here..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            aria-disabled={disabled}
            aria-describedby={`${hintId} ${countId}`}
            className="w-full min-h-[48px] p-3 rounded-lg bg-black border border-neutral-800 text-white placeholder:text-neutral-500 focus:outline-none focus:border-accent-primary resize-none transition-all"
          />
        </div>

        {/* Voice Input Trigger */}
        <VoiceInputButton
          onTranscript={handleVoiceTranscript}
          onClear={() => setContent('')}
          onSend={handleVoiceSend}
        />

        {/* Send Button */}
        <button
          onClick={handleSend}
          disabled={disabled || !content.trim()}
          aria-disabled={disabled || !content.trim()}
          aria-label="Send message"
          className="min-h-[48px] min-w-[48px] px-4 bg-accent-primary disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#00e077] text-black font-bold rounded-lg flex items-center justify-center transition-all touch-target"
        >
          <Send size={18} />
        </button>
      </div>

      <div className="flex justify-between items-center px-1">
        {/* Dynamic Voice Hint description */}
        <span id={hintId} className="text-xs text-text-secondary">
          Press Alt+V to toggle voice input. Say &quot;send [message]&quot; or &quot;clear&quot; to
          control by voice.
        </span>

        {/* Character counter */}
        <span id={countId} className="text-xs text-text-secondary" aria-live="polite">
          {content.length} characters
        </span>
      </div>
    </div>
  );
};

export default MessageInput;
