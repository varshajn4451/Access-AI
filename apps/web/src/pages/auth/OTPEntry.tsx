import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOTPStore } from '../../stores/otpStore';
import { VoiceAdapter, HapticAdapter, MorseInputAdapter } from '../../services/otpAdapters';
import { AccessibilityEngine } from '../../services/accessibility';
import { ArrowLeft, Loader2, Mic, RotateCcw, Check, Headphones, Delete, X } from 'lucide-react';
import '../../styles/auth.css';

// ── Helper: format seconds as M:SS ──
const formatTime = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

// ══════════════════════════════════════════════════════════════
// Standard / Deaf OTP Input
// ══════════════════════════════════════════════════════════════
// 6 individual digit boxes. All start EMPTY.
// NO auto-fill. NO dev banner. NO vibrate-OTP button.
// Only user typing, pasting, or arrow keys populate the boxes.

const StandardOTPInput: React.FC<{
  userEnteredOTP: string;
  onAppendDigit: (digit: string) => void;
  onRemoveLastDigit: () => void;
  onSetFullOTP: (otp: string) => void;
}> = ({ userEnteredOTP, onAppendDigit, onRemoveLastDigit, onSetFullOTP }) => {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    // Focus first empty box on mount
    const firstEmpty = userEnteredOTP.length;
    if (firstEmpty < 6 && inputRefs.current[firstEmpty]) {
      inputRefs.current[firstEmpty]?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep focus synced with current digit count
  useEffect(() => {
    const idx = Math.min(userEnteredOTP.length, 5);
    if (inputRefs.current[idx]) {
      inputRefs.current[idx]?.focus();
    }
  }, [userEnteredOTP]);

  const handleInput = (index: number, value: string) => {
    if (!/^\d$/.test(value)) return;
    // Only allow input at the current position
    if (index === userEnteredOTP.length) {
      onAppendDigit(value);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      onRemoveLastDigit();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length > 0) {
      onSetFullOTP(pasted);
    }
  };

  return (
    <div>
      <p
        style={{
          textAlign: 'center',
          color: 'var(--text-secondary)',
          fontSize: '0.85rem',
          marginBottom: '0.5rem',
        }}
      >
        Check your SMS messages and enter the code below
      </p>

      {/* 6 digit boxes */}
      <div className="otp-digit-row" style={{ marginTop: '1.25rem' }} onPaste={handlePaste}>
        {Array.from({ length: 6 }).map((_, i) => (
          <input
            key={i}
            ref={(el) => {
              inputRefs.current[i] = el;
            }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={userEnteredOTP[i] || ''}
            onChange={(e) => handleInput(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            className={`otp-digit-box ${userEnteredOTP[i] ? 'filled' : ''}`}
            aria-label={`Digit ${i + 1} of 6`}
            autoComplete="off"
            readOnly={i !== userEnteredOTP.length && i !== Math.min(userEnteredOTP.length, 5)}
          />
        ))}
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// Blind / Voice OTP Input
// ══════════════════════════════════════════════════════════════
// The app does NOT know the OTP. The OTP was sent to the user's
// phone via SMS. The user reads it from their SMS and speaks it
// back to the app, or switches to typing.

const BlindOTPInput: React.FC<{
  userEnteredOTP: string;
  isSpeakerSafe: boolean;
  onAppendDigit: (digit: string) => void;
  onSetFullOTP: (otp: string) => void;
  onClear: () => void;
  onConfirmSpeaker: () => void;
}> = ({
  userEnteredOTP,
  isSpeakerSafe,
  onAppendDigit,
  onSetFullOTP,
  onClear,
  onConfirmSpeaker,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [showHeadphoneModal, setShowHeadphoneModal] = useState(!isSpeakerSafe);
  const [showTypingFallback, setShowTypingFallback] = useState(false);
  const [voiceConfirmStep, setVoiceConfirmStep] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Announce instructions on mount
  useEffect(() => {
    if (isSpeakerSafe || !showHeadphoneModal) {
      AccessibilityEngine.screenReader.announce(
        "We have sent a 6-digit code to your phone via SMS. Please check your phone's SMS messages. Then tap the microphone button and speak your code.",
        'polite'
      );
    }
  }, [isSpeakerSafe, showHeadphoneModal]);

  useEffect(() => {
    return () => {
      if (cleanupRef.current) cleanupRef.current();
    };
  }, []);

  const handleVoiceListen = () => {
    if (isListening) {
      if (cleanupRef.current) cleanupRef.current();
      setIsListening(false);
      return;
    }

    setIsListening(true);
    setVoiceConfirmStep(false);
    AccessibilityEngine.screenReader.announce(
      'Listening for your 6-digit code. Speak now.',
      'assertive'
    );

    cleanupRef.current = VoiceAdapter.listenForDigits(
      (digits) => {
        setIsListening(false);
        const d = digits.slice(0, 6);
        onSetFullOTP(d);
        setVoiceConfirmStep(true);
        HapticAdapter.trigger('confirm');
        AccessibilityEngine.screenReader.announce(
          `I heard: ${d.split('').join(' ')}. Is this correct? Tap Yes to verify, or No to try again.`,
          'polite'
        );
      },
      (err) => {
        setIsListening(false);
        HapticAdapter.trigger('error');
        AccessibilityEngine.screenReader.announce(err, 'assertive');
      }
    );
  };

  // Headphone safety modal
  if (showHeadphoneModal && !isSpeakerSafe) {
    return (
      <div
        className="headphone-modal-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="headphone-title"
      >
        <div className="headphone-modal">
          <Headphones
            size={40}
            style={{ color: 'var(--accent-secondary)', margin: '0 auto 1rem' }}
          />
          <h3 id="headphone-title">Are you using headphones?</h3>
          <p>For your security, are you using headphones or earphones?</p>
          <div className="btn-group">
            <button
              type="button"
              onClick={() => {
                setShowHeadphoneModal(false);
                onConfirmSpeaker();
              }}
              style={{
                minHeight: '56px',
                borderRadius: '0.75rem',
                background: 'var(--accent-primary)',
                color: '#000',
                fontWeight: 700,
                fontSize: '0.95rem',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Yes, I have headphones
            </button>
            <button
              type="button"
              onClick={() => {
                setShowHeadphoneModal(false);
                setShowTypingFallback(true);
                AccessibilityEngine.screenReader.announce(
                  'Please use headphones for privacy, or type the code from your SMS instead. Showing typing input.',
                  'polite'
                );
              }}
              style={{
                minHeight: '56px',
                borderRadius: '0.75rem',
                background: 'rgba(255,255,255,0.06)',
                color: 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.875rem',
                border: '1px solid rgba(255,255,255,0.1)',
                cursor: 'pointer',
              }}
            >
              {"No, I'll type it instead"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Typing fallback view (same as StandardOTPInput but with accessibility)
  if (showTypingFallback) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
        <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
          Type the 6-digit code from your SMS below
        </p>
        <div className="otp-digit-row">
          {Array.from({ length: 6 }).map((_, i) => (
            <input
              key={i}
              ref={(el) => {
                inputRefs.current[i] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={userEnteredOTP[i] || ''}
              onChange={(e) => {
                if (/^\d$/.test(e.target.value) && i === userEnteredOTP.length) {
                  onAppendDigit(e.target.value);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Backspace') {
                  e.preventDefault();
                  const { removeLastDigit } = useOTPStore.getState();
                  removeLastDigit();
                }
              }}
              className={`otp-digit-box ${userEnteredOTP[i] ? 'filled' : ''}`}
              aria-label={`Digit ${i + 1} of 6`}
              autoComplete="off"
              autoFocus={i === 0}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setShowTypingFallback(false);
          }}
          style={{
            background: 'none',
            border: '1px solid rgba(255,255,255,0.12)',
            color: 'var(--accent-secondary)',
            padding: '0.625rem 1.25rem',
            borderRadius: '0.75rem',
            fontSize: '0.8rem',
            fontWeight: 600,
            cursor: 'pointer',
            minHeight: '48px',
          }}
        >
          Switch to voice input
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
      <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
        {"Check your phone's SMS messages for the 6-digit code."}
        {' Then tap the microphone and speak your code.'}
      </p>

      {/* Voice input button */}
      <button
        type="button"
        onClick={handleVoiceListen}
        className={`mic-button ${isListening ? 'listening' : ''}`}
        aria-label={isListening ? 'Stop listening' : 'Tap to speak your OTP code'}
        style={{ width: '80px', height: '80px', minWidth: '80px', minHeight: '80px' }}
      >
        <Mic size={32} />
      </button>
      <p
        style={{
          textAlign: 'center',
          fontSize: '0.8rem',
          fontWeight: isListening ? 700 : 400,
          color: isListening ? 'var(--accent-primary)' : 'var(--text-secondary)',
        }}
        aria-live="polite"
      >
        {isListening
          ? 'Listening... speak your 6-digit code now'
          : 'Tap and speak your 6-digit code'}
      </p>

      {/* Show what was heard + confirmation */}
      {voiceConfirmStep && userEnteredOTP && (
        <div className="voice-result" style={{ width: '100%' }}>
          <p
            style={{
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
              marginBottom: '0.5rem',
              textAlign: 'center',
            }}
          >
            Is this correct?
          </p>
          <div className="otp-digit-row" style={{ justifyContent: 'center' }}>
            {userEnteredOTP.split('').map((d, i) => (
              <div
                key={i}
                className="otp-digit-box filled"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                {d}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
            <button
              type="button"
              onClick={() => setVoiceConfirmStep(false)}
              style={{
                flex: 1,
                minHeight: '48px',
                borderRadius: '0.75rem',
                background: 'var(--accent-primary)',
                color: '#000',
                fontWeight: 700,
                fontSize: '0.875rem',
                border: 'none',
                cursor: 'pointer',
              }}
              aria-label="Yes, verify this code"
            >
              <Check size={16} style={{ marginRight: '0.25rem' }} /> Yes, verify
            </button>
            <button
              type="button"
              onClick={() => {
                onClear();
                setVoiceConfirmStep(false);
                AccessibilityEngine.screenReader.announce(
                  'Cleared. Tap the microphone to try again.',
                  'polite'
                );
              }}
              style={{
                flex: 1,
                minHeight: '48px',
                borderRadius: '0.75rem',
                background: 'rgba(255,255,255,0.06)',
                color: 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.875rem',
                border: '1px solid rgba(255,255,255,0.1)',
                cursor: 'pointer',
              }}
              aria-label="No, try again"
            >
              <RotateCcw size={16} style={{ marginRight: '0.25rem' }} /> No, try again
            </button>
          </div>
        </div>
      )}

      {/* Non-confirm display of digits */}
      {!voiceConfirmStep && userEnteredOTP && (
        <div className="voice-result" style={{ width: '100%' }}>
          <p
            style={{
              fontSize: '0.75rem',
              color: 'var(--text-secondary)',
              marginBottom: '0.375rem',
            }}
          >
            I heard:
          </p>
          <div className="heard-text">{userEnteredOTP.split('').join(' ')}</div>
        </div>
      )}

      {/* Manual fallback */}
      <button
        type="button"
        onClick={() => setShowTypingFallback(true)}
        style={{
          background: 'none',
          border: '1px solid rgba(255,255,255,0.12)',
          color: 'var(--accent-secondary)',
          padding: '0.625rem 1.25rem',
          borderRadius: '0.75rem',
          fontSize: '0.8rem',
          fontWeight: 600,
          cursor: 'pointer',
          minHeight: '48px',
        }}
      >
        Prefer to type it?
      </button>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// Motor Impaired OTP Entry
// ══════════════════════════════════════════════════════════════
// Large numpad + voice input. NO auto-speak of OTP.
// User reads OTP from their SMS and enters it here.

const MotorOTPInput: React.FC<{
  userEnteredOTP: string;
  onAppendDigit: (digit: string) => void;
  onRemoveLastDigit: () => void;
  onSetFullOTP: (otp: string) => void;
  onClear: () => void;
}> = ({ userEnteredOTP, onAppendDigit, onRemoveLastDigit, onSetFullOTP, onClear }) => {
  const [isListening, setIsListening] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (cleanupRef.current) cleanupRef.current();
    };
  }, []);

  const handleVoiceListen = () => {
    if (isListening) {
      if (cleanupRef.current) cleanupRef.current();
      setIsListening(false);
      return;
    }

    setIsListening(true);
    AccessibilityEngine.screenReader.announce(
      'Listening for your 6-digit code. Speak now.',
      'assertive'
    );

    cleanupRef.current = VoiceAdapter.listenForDigits(
      (digits) => {
        setIsListening(false);
        onSetFullOTP(digits);
        HapticAdapter.trigger('confirm');
        AccessibilityEngine.screenReader.announce(`Heard: ${digits.split('').join(' ')}`, 'polite');
      },
      (err) => {
        setIsListening(false);
        HapticAdapter.trigger('error');
        AccessibilityEngine.screenReader.announce(err, 'assertive');
      }
    );
  };

  const numpadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <p
        style={{
          textAlign: 'center',
          color: 'var(--text-secondary)',
          fontSize: '0.85rem',
        }}
      >
        Check your SMS for the code. Speak it or use the keypad below.
      </p>

      {/* Progress display */}
      <div className="otp-display">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={`digit-slot ${userEnteredOTP[i] ? 'filled' : ''}`}>
            {userEnteredOTP[i] || '_'}
          </div>
        ))}
      </div>

      <p style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
        {userEnteredOTP.length} of 6 digits entered
      </p>

      {/* Voice input section */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={handleVoiceListen}
          className={`mic-button ${isListening ? 'listening' : ''}`}
          aria-label={isListening ? 'Stop listening' : 'Speak your OTP'}
          style={{ width: '56px', height: '56px', minWidth: '56px', minHeight: '56px' }}
        >
          <Mic size={24} />
        </button>
      </div>
      <p
        style={{ textAlign: 'center', fontSize: '0.7rem', color: 'var(--text-secondary)' }}
        aria-live="polite"
      >
        {isListening ? 'Listening...' : 'Or use the keypad below'}
      </p>

      {/* Extra-large numpad */}
      <div className="numpad-grid">
        {numpadDigits.map((digit) => (
          <button
            key={digit}
            type="button"
            className="numpad-btn"
            onClick={() => {
              if (userEnteredOTP.length < 6) onAppendDigit(digit);
            }}
            disabled={userEnteredOTP.length >= 6}
            aria-label={`Digit ${digit}`}
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          className="numpad-btn action"
          onClick={onRemoveLastDigit}
          aria-label="Delete last digit"
        >
          <Delete size={20} />
        </button>
        <button
          type="button"
          className="numpad-btn"
          onClick={() => {
            if (userEnteredOTP.length < 6) onAppendDigit('0');
          }}
          disabled={userEnteredOTP.length >= 6}
          aria-label="Digit 0"
        >
          0
        </button>
        <button
          type="button"
          className="numpad-btn action"
          onClick={onClear}
          aria-label="Clear all digits"
        >
          <X size={20} />
        </button>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// Deaf-Blind / Morse OTP Entry
// ══════════════════════════════════════════════════════════════
// User reads OTP from their SMS and enters it using Morse code
// taps. NO auto-vibrate of OTP (we don't have it on the frontend).

const MorseOTPInput: React.FC<{
  userEnteredOTP: string;
  onAppendDigit: (digit: string) => void;
  onRemoveLastDigit: () => void;
  onClear: () => void;
}> = ({ userEnteredOTP, onAppendDigit, onRemoveLastDigit, onClear }) => {
  const [showReference, setShowReference] = useState(false);
  const [currentSymbols, setCurrentSymbols] = useState('');
  const [isTapping, setIsTapping] = useState(false);

  useEffect(() => {
    AccessibilityEngine.screenReader.announce(
      'Your OTP was sent as an SMS to your phone. Enter it using Morse code taps below.',
      'polite'
    );
    return () => {
      MorseInputAdapter.reset();
    };
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    setIsTapping(true);
    MorseInputAdapter.onTouchStart();
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent | React.MouseEvent) => {
      e.preventDefault();
      setIsTapping(false);
      MorseInputAdapter.onTouchEnd((digit?: string) => {
        if (digit && userEnteredOTP.length < 6) {
          onAppendDigit(digit);
        }
        setCurrentSymbols('');
      });
      // Update visual feedback for current symbols
      setCurrentSymbols(MorseInputAdapter.currentSymbols.join(''));
    },
    [userEnteredOTP, onAppendDigit]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div
        style={{
          textAlign: 'center',
          padding: '1rem',
          background: 'rgba(255,255,255,0.04)',
          borderRadius: '0.75rem',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <p
          style={{
            fontSize: '1rem',
            fontWeight: 700,
            color: 'var(--text-primary)',
            marginBottom: '0.5rem',
          }}
        >
          YOUR OTP WAS SENT AS AN SMS TO YOUR PHONE
        </p>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          ENTER IT USING MORSE CODE TAPS BELOW
        </p>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
          SHORT TAP = DOT &nbsp; LONG TAP = DASH
        </p>
      </div>

      {/* Digit display */}
      <div className="otp-display">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={`digit-slot ${userEnteredOTP[i] ? 'filled' : ''}`}>
            {userEnteredOTP[i] || '_'}
          </div>
        ))}
      </div>

      {/* Current Morse input */}
      {currentSymbols && (
        <p
          style={{
            textAlign: 'center',
            fontSize: '1.25rem',
            letterSpacing: '0.25em',
            color: 'var(--accent-secondary)',
            fontFamily: 'monospace',
          }}
        >
          {currentSymbols}
        </p>
      )}

      {/* Touch zone */}
      <div
        className="morse-zone"
        onMouseDown={handleTouchStart}
        onMouseUp={handleTouchEnd}
        onMouseLeave={() => setIsTapping(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => setIsTapping(false)}
        role="button"
        tabIndex={0}
        aria-label="Morse code input zone. Short tap for dot, long tap for dash. Wait 1 second between digits."
        style={{
          background: isTapping ? 'rgba(100, 255, 100, 0.15)' : 'rgba(255, 255, 255, 0.05)',
          border: isTapping
            ? '2px solid var(--accent-primary)'
            : '2px dashed rgba(255, 255, 255, 0.2)',
          transition: 'all 0.1s ease-out',
        }}
      >
        <div className="morse-label">Tap to input Morse code</div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
          Short tap = dot &nbsp;·&nbsp; Long tap = dash
        </p>
        <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
          Wait 1 second between digits
        </p>
      </div>

      {/* Actions row */}
      <div style={{ display: 'flex', gap: '0.75rem', width: '100%' }}>
        <button
          type="button"
          onClick={() => {
            onRemoveLastDigit();
            MorseInputAdapter.reset();
            setCurrentSymbols('');
          }}
          disabled={userEnteredOTP.length === 0}
          style={{
            flex: 1,
            minHeight: '72px',
            borderRadius: '0.75rem',
            background: 'rgba(255,255,255,0.08)',
            border: '2px solid rgba(255,255,255,0.1)',
            color: 'var(--text-primary)',
            fontWeight: 700,
            fontSize: '0.8rem',
            cursor: userEnteredOTP.length === 0 ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.375rem',
            opacity: userEnteredOTP.length === 0 ? 0.5 : 1,
          }}
          aria-label="Remove last digit"
        >
          <Delete size={18} /> Remove last
        </button>

        <button
          type="button"
          onClick={() => {
            onClear();
            MorseInputAdapter.reset();
            setCurrentSymbols('');
          }}
          disabled={userEnteredOTP.length === 0}
          style={{
            flex: 1,
            minHeight: '72px',
            borderRadius: '0.75rem',
            background: 'rgba(255,68,68,0.08)',
            border: '2px solid rgba(255,68,68,0.25)',
            color: 'var(--error)',
            fontWeight: 700,
            fontSize: '0.8rem',
            cursor: userEnteredOTP.length === 0 ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.375rem',
            opacity: userEnteredOTP.length === 0 ? 0.5 : 1,
          }}
          aria-label="Clear all entered digits"
        >
          <X size={18} /> Clear all
        </button>
      </div>

      {/* Morse reference card */}
      <button
        type="button"
        onClick={() => setShowReference(!showReference)}
        style={{
          background: 'none',
          border: '1px dashed rgba(255,255,255,0.12)',
          borderRadius: '0.5rem',
          color: 'var(--text-secondary)',
          fontSize: '0.75rem',
          padding: '0.5rem',
          cursor: 'pointer',
          minHeight: '48px',
        }}
        aria-expanded={showReference}
      >
        {showReference ? 'Hide' : 'Show'} Morse reference
      </button>

      {showReference && (
        <div className="morse-reference">
          0: ─────&nbsp;&nbsp; 1: ·────&nbsp;&nbsp; 2: ··───&nbsp;&nbsp; 3: ···──&nbsp;&nbsp; 4:
          ····─
          <br />
          5: ·····&nbsp;&nbsp; 6: ─····&nbsp;&nbsp; 7: ──···&nbsp;&nbsp; 8: ───··&nbsp;&nbsp; 9:
          ────·
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// Main OTPEntry Screen
// ══════════════════════════════════════════════════════════════

export const OTPEntry: React.FC = () => {
  const navigate = useNavigate();
  const {
    phoneNumber,
    selectedProfile,
    userEnteredOTP,
    isSpeakerSafe,
    isLoading,
    error,
    resendCountdown,
    expiryCountdown,
    attemptsLeft,
    appendDigit,
    removeLastDigit,
    setFullOTP,
    clearOTP,
    verifyOTP,
    confirmSpeakerSafe,
    sendOTP,
    goBack,
    userName,
    setUserName,
    isExistingUser,
  } = useOTPStore();

  const [showNameInput, setShowNameInput] = useState(false);
  const [effectiveProfile, setEffectiveProfile] = useState(selectedProfile);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEffectiveProfile(selectedProfile);
    AccessibilityEngine.screenReader.announce(
      'OTP entry screen. Enter your 6-digit verification code.',
      'polite'
    );
  }, [selectedProfile]);

  // NO auto-deliver useEffect — removed entirely

  const handleVerify = async () => {
    if (userEnteredOTP.length !== 6) return;

    // Check if name is needed for new user
    if (!isExistingUser && !userName.trim()) {
      setShowNameInput(true);
      AccessibilityEngine.screenReader.announce(
        'Please enter your name to create your account.',
        'polite'
      );
      return;
    }

    try {
      await verifyOTP(navigate);
    } catch {
      // Error set in store
    }
  };

  const handleResend = async () => {
    if (resendCountdown > 0) return;
    try {
      await sendOTP();
      AccessibilityEngine.screenReader.announce('New OTP sent. Check your SMS.', 'polite');
    } catch {
      // Error set in store
    }
  };

  const handleBack = () => {
    goBack();
    navigate('/auth/profile');
  };

  // Mask phone display
  const maskedPhone =
    phoneNumber.length > 4
      ? phoneNumber.slice(0, -4).replace(/./g, '•') + phoneNumber.slice(-4)
      : phoneNumber;

  return (
    <div className="auth-container">
      <a href="#auth-main" className="skip-link">
        Skip to main content
      </a>

      <div className="auth-card" id="auth-main" role="main" style={{ maxWidth: '520px' }}>
        {/* Back button */}
        <button
          type="button"
          onClick={handleBack}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.375rem',
            fontSize: '0.8rem',
            cursor: 'pointer',
            padding: '0.5rem',
            marginBottom: '0.5rem',
            minHeight: '48px',
            minWidth: '48px',
            borderRadius: '0.5rem',
          }}
          aria-label="Go back to profile selection"
        >
          <ArrowLeft size={16} /> Back
        </button>

        {/* Heading */}
        <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
          <h2
            style={{
              fontSize: '1.25rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              marginBottom: '0.25rem',
            }}
          >
            Enter your verification code
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            We sent a 6-digit code to {maskedPhone}
          </p>

          {/* Expiry countdown */}
          {expiryCountdown > 0 && (
            <p
              className={`countdown ${expiryCountdown < 60 ? 'expiring' : ''}`}
              style={{
                fontSize: '0.75rem',
                marginTop: '0.375rem',
                color: expiryCountdown < 60 ? 'var(--error)' : 'var(--text-secondary)',
              }}
              aria-live="polite"
            >
              Code expires in {formatTime(expiryCountdown)}
            </p>
          )}
          {expiryCountdown === 0 && (
            <p
              style={{ fontSize: '0.75rem', color: 'var(--error)', marginTop: '0.375rem' }}
              role="alert"
            >
              Code expired. Request a new one.
            </p>
          )}
        </div>

        {/* Profile-specific OTP input variant */}
        {(effectiveProfile === 'standard' || effectiveProfile === 'deaf') && (
          <StandardOTPInput
            userEnteredOTP={userEnteredOTP}
            onAppendDigit={appendDigit}
            onRemoveLastDigit={removeLastDigit}
            onSetFullOTP={setFullOTP}
          />
        )}

        {effectiveProfile === 'blind' && (
          <BlindOTPInput
            userEnteredOTP={userEnteredOTP}
            isSpeakerSafe={isSpeakerSafe}
            onAppendDigit={appendDigit}
            onSetFullOTP={setFullOTP}
            onClear={clearOTP}
            onConfirmSpeaker={confirmSpeakerSafe}
          />
        )}

        {effectiveProfile === 'motor' && (
          <MotorOTPInput
            userEnteredOTP={userEnteredOTP}
            onAppendDigit={appendDigit}
            onRemoveLastDigit={removeLastDigit}
            onSetFullOTP={setFullOTP}
            onClear={clearOTP}
          />
        )}

        {effectiveProfile === 'deafblind' && (
          <MorseOTPInput
            userEnteredOTP={userEnteredOTP}
            onAppendDigit={appendDigit}
            onRemoveLastDigit={removeLastDigit}
            onClear={clearOTP}
          />
        )}

        {/* Name input for new users */}
        {showNameInput && (
          <div
            className="name-slide-enter"
            style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.375rem' }}
          >
            <label
              htmlFor="otp-name-input"
              style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}
            >
              Your name (new account)
            </label>
            <input
              id="otp-name-input"
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Enter your name"
              autoComplete="name"
              autoFocus
              style={{
                width: '100%',
                minHeight: '56px',
                padding: '0 1rem',
                borderRadius: '0.75rem',
                background: 'rgba(255,255,255,0.04)',
                border: '2px solid rgba(255,255,255,0.1)',
                color: 'var(--text-primary)',
                fontSize: '1rem',
                fontWeight: 500,
                outline: 'none',
              }}
            />
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div className="auth-error" role="alert" style={{ marginTop: '1rem' }}>
            {error}
            {attemptsLeft < 5 && attemptsLeft > 0 && (
              <span style={{ display: 'block', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                {attemptsLeft} attempt{attemptsLeft !== 1 ? 's' : ''} remaining
              </span>
            )}
          </div>
        )}

        {/* Verify Button */}
        <button
          type="button"
          onClick={handleVerify}
          disabled={userEnteredOTP.length !== 6 || isLoading || (showNameInput && !userName.trim())}
          style={{
            minHeight: '56px',
            width: '100%',
            borderRadius: '0.75rem',
            background:
              userEnteredOTP.length === 6 && !isLoading
                ? 'var(--accent-primary)'
                : 'rgba(255,255,255,0.08)',
            color: userEnteredOTP.length === 6 && !isLoading ? '#000' : 'var(--text-secondary)',
            fontWeight: 700,
            fontSize: '1rem',
            border: 'none',
            cursor: userEnteredOTP.length === 6 && !isLoading ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            transition: 'all 0.2s',
            opacity: userEnteredOTP.length === 6 && !isLoading ? 1 : 0.5,
            marginTop: '1.25rem',
          }}
          aria-busy={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2
                size={20}
                style={{ animation: 'spin 1s linear infinite' }}
                aria-label="Verifying"
              />
              Verifying...
            </>
          ) : (
            <>
              <Check size={18} />
              Verify OTP
            </>
          )}
        </button>

        {/* Resend OTP */}
        <div style={{ textAlign: 'center', marginTop: '0.75rem' }}>
          <button
            type="button"
            className="resend-link"
            onClick={handleResend}
            disabled={resendCountdown > 0}
            aria-label={
              resendCountdown > 0 ? `Resend available in ${resendCountdown} seconds` : 'Resend OTP'
            }
          >
            {resendCountdown > 0
              ? `Resend in ${resendCountdown}s...`
              : "Didn't receive it? Resend OTP"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default OTPEntry;
