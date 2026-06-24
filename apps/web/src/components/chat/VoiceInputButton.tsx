import React, { useEffect, useState } from 'react';
import { useVoiceRecognition } from '../../hooks/useVoiceRecognition';
import { useAccessibility } from '../../hooks/useAccessibility';
import { Mic, MicOff, Loader } from 'lucide-react';

interface VoiceInputButtonProps {
  onTranscript: (text: string) => void;
  onClear?: () => void;
  onSend?: (text: string) => void;
}

export const VoiceInputButton: React.FC<VoiceInputButtonProps> = ({
  onTranscript,
  onClear,
  onSend,
}) => {
  const { isListening, toggleListening, stopListening, isSupported } = useVoiceRecognition();
  const { engine } = useAccessibility();
  const [isProcessing, setIsProcessing] = useState(false);

  // Global Alt+V key toggle
  useEffect(() => {
    const handleGlobalVoiceToggle = () => {
      handleToggle();
    };

    window.addEventListener('toggle-voice-input', handleGlobalVoiceToggle);
    return () => window.removeEventListener('toggle-voice-input', handleGlobalVoiceToggle);
  }, [isListening, isSupported]);

  const handleToggle = () => {
    if (!isSupported) {
      engine.haptic.trigger('error');
      engine.screenReader.announce('Voice input unavailable', 'assertive');
      return;
    }

    engine.haptic.trigger('buttonPress');

    if (isListening) {
      setIsProcessing(true);
      engine.screenReader.announce('Processing speech', 'polite');
      stopListening();
      // Simulate brief processing delay
      setTimeout(() => {
        setIsProcessing(false);
      }, 800);
      return;
    }

    engine.screenReader.announce('Listening — click to stop', 'polite');

    toggleListening((text: string) => {
      const normalized = text.toLowerCase().trim();
      
      // Parse Voice Command: send [message]
      if (normalized.startsWith('send ')) {
        const spokenMsg = text.substring(5);
        onTranscript(spokenMsg);
        if (onSend) {
          onSend(spokenMsg);
        }
        stopListening();
        return;
      }

      // Parse Voice Command: clear
      if (normalized === 'clear') {
        if (onClear) onClear();
        // Dispatch custom clear event for textareas to clear
        window.dispatchEvent(new CustomEvent('clear-chat-input'));
        stopListening();
        return;
      }

      onTranscript(text);
    });
  };

  if (!isSupported) {
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        aria-label="Voice input unavailable"
        className="min-h-[48px] min-w-[48px] p-3 rounded-full flex items-center justify-center bg-neutral-900 text-neutral-600 border border-neutral-800 cursor-not-allowed"
      >
        <MicOff size={20} />
      </button>
    );
  }

  if (isProcessing) {
    return (
      <button
        type="button"
        aria-busy="true"
        aria-label="Processing speech"
        className="min-h-[48px] min-w-[48px] p-3 rounded-full flex items-center justify-center bg-accent-secondary text-black"
      >
        <Loader className="animate-spin" size={20} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isListening}
      aria-label={isListening ? 'Listening — click to stop' : 'Start voice input'}
      className={`min-h-[48px] min-w-[48px] p-3 rounded-full flex items-center justify-center transition-all focus-visible:outline-none ${
        isListening
          ? 'bg-[#00FF88] text-black ring-4 ring-[#00FF88]/30 animate-pulse'
          : 'bg-neutral-800 text-text-secondary hover:text-white border border-neutral-700 hover:border-accent-primary'
      }`}
    >
      {isListening ? (
        <Mic size={20} className="animate-bounce" />
      ) : (
        <MicOff size={20} />
      )}
    </button>
  );
};

export default VoiceInputButton;
