import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOTPStore } from '../../stores/otpStore';
import { VoiceAdapter, HapticAdapter } from '../../services/otpAdapters';
import { AccessibilityEngine } from '../../services/accessibility';
import { Mic, Phone, ArrowRight, Loader2 } from 'lucide-react';
import '../../styles/auth.css';

export const PhoneEntry: React.FC = () => {
  const navigate = useNavigate();
  const {
    phoneNumber,
    setPhone,
    userName,
    setUserName,
    checkUser,
    goToProfileSelect,
    isLoading,
    error,
  } = useOTPStore();

  const [isListening, setIsListening] = useState(false);
  const [showNameField, setShowNameField] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  // Auto-focus on mount
  useEffect(() => {
    setTimeout(() => {
      phoneInputRef.current?.focus();
      AccessibilityEngine.screenReader.announce(
        'Phone number entry screen. Enter your phone number to sign in or create an account.',
        'polite'
      );
    }, 100);
    return () => {
      if (cleanupRef.current) cleanupRef.current();
    };
  }, []);

  const cleanDigits = phoneNumber.replace(/\D/g, '');
  const isValidPhone = cleanDigits.length >= 10;

  const handleVoiceInput = () => {
    if (isListening) {
      if (cleanupRef.current) cleanupRef.current();
      setIsListening(false);
      return;
    }

    if (!VoiceAdapter.isSupported()) {
      setLocalError('Voice input not supported in this browser. Please type your number.');
      HapticAdapter.trigger('error');
      return;
    }

    setIsListening(true);
    setLocalError(null);
    AccessibilityEngine.screenReader.announce(
      'Listening for your phone number. Speak now.',
      'assertive'
    );

    cleanupRef.current = VoiceAdapter.listenForDigits(
      (digits) => {
        setPhone(digits);
        setIsListening(false);
        AccessibilityEngine.screenReader.announce(
          `Detected number: ${digits.split('').join(' ')}`,
          'polite'
        );
        HapticAdapter.trigger('confirm');
        phoneInputRef.current?.focus();
      },
      (err) => {
        setLocalError(err);
        setIsListening(false);
        HapticAdapter.trigger('error');
        AccessibilityEngine.screenReader.announce(err, 'assertive');
      }
    );
  };

  const handleContinue = async () => {
    if (!isValidPhone) return;

    setLocalError(null);
    try {
      await checkUser();
      const state = useOTPStore.getState();

      if (!state.isExistingUser && !userName.trim()) {
        setShowNameField(true);
        AccessibilityEngine.screenReader.announce(
          'New phone number detected. Please also enter your name.',
          'polite'
        );
        setTimeout(() => nameInputRef.current?.focus(), 200);
        return;
      }

      goToProfileSelect();
      navigate('/auth/profile');
    } catch {
      // Error already set in store
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleContinue();
  };

  const displayError = error || localError;

  return (
    <div className="auth-container">
      <a href="#auth-main" className="skip-link">
        Skip to main content
      </a>

      <div className="auth-card" id="auth-main" role="main">
        {/* Logo */}
        <div className="auth-logo">
          <h1>AccessAI</h1>
          <p>Inclusive AI for everyone</p>
        </div>

        {/* Heading */}
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <h2
            style={{
              fontSize: '1.375rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              marginBottom: '0.25rem',
            }}
          >
            Enter your phone number
          </h2>
          <p id="phone-hint" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            {"We'll send you a one-time code to verify"}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          {/* Phone Input */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            <label
              htmlFor="phone-input"
              style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}
            >
              Phone number
            </label>
            <div style={{ position: 'relative' }}>
              <Phone
                size={18}
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-secondary)',
                  pointerEvents: 'none',
                }}
              />
              <input
                ref={phoneInputRef}
                id="phone-input"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                aria-describedby="phone-hint"
                autoComplete="tel"
                autoFocus
                style={{
                  width: '100%',
                  minHeight: '56px',
                  paddingLeft: '44px',
                  paddingRight: '1rem',
                  borderRadius: '0.75rem',
                  background: 'rgba(255,255,255,0.04)',
                  border: displayError
                    ? '2px solid var(--error)'
                    : '2px solid rgba(255,255,255,0.1)',
                  color: 'var(--text-primary)',
                  fontSize: '1.1rem',
                  fontWeight: 600,
                  letterSpacing: '0.05em',
                  outline: 'none',
                  transition: 'border-color 0.2s',
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = 'var(--accent-primary)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = displayError
                    ? 'var(--error)'
                    : 'rgba(255,255,255,0.1)';
                }}
              />
            </div>
          </div>

          {/* Voice Input Button */}
          <button
            type="button"
            onClick={handleVoiceInput}
            className={`mic-button ${isListening ? 'listening' : ''}`}
            aria-label={isListening ? 'Stop listening' : 'Speak your phone number'}
            style={{
              width: '56px',
              height: '56px',
              minWidth: '56px',
              minHeight: '56px',
              margin: '0 auto',
              borderRadius: '50%',
            }}
          >
            <Mic size={24} />
          </button>
          <p
            style={{
              textAlign: 'center',
              fontSize: '0.75rem',
              color: isListening ? 'var(--accent-primary)' : 'var(--text-secondary)',
              fontWeight: isListening ? 600 : 400,
            }}
            aria-live="polite"
          >
            {isListening ? 'Listening...' : 'Speak your number'}
          </p>

          {/* Name field (slides in for new users) */}
          {showNameField && (
            <div
              className="name-slide-enter"
              style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}
            >
              <label
                htmlFor="name-input"
                style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}
              >
                Your name
              </label>
              <input
                ref={nameInputRef}
                id="name-input"
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Enter your name"
                autoComplete="name"
                aria-live="polite"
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
                  transition: 'border-color 0.2s',
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = 'var(--accent-primary)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'rgba(255,255,255,0.1)';
                }}
              />
            </div>
          )}

          {/* Error Display */}
          {displayError && (
            <div className="auth-error" role="alert">
              {displayError}
            </div>
          )}

          {/* Continue Button */}
          <button
            type="submit"
            disabled={!isValidPhone || isLoading || (showNameField && !userName.trim())}
            style={{
              minHeight: '56px',
              width: '100%',
              borderRadius: '0.75rem',
              background:
                isValidPhone && !isLoading ? 'var(--accent-primary)' : 'rgba(255,255,255,0.08)',
              color: isValidPhone && !isLoading ? '#000' : 'var(--text-secondary)',
              fontWeight: 700,
              fontSize: '1rem',
              border: 'none',
              cursor: isValidPhone && !isLoading ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              transition: 'all 0.2s',
              opacity: isValidPhone && !isLoading ? 1 : 0.5,
            }}
            aria-busy={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2
                  size={20}
                  style={{ animation: 'spin 1s linear infinite' }}
                  aria-label="Loading"
                />
                Checking...
              </>
            ) : (
              <>
                Continue
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        {/* Demo Quick-Fill Panel */}
        <div className="demo-panel">
          <div className="demo-label">Demo Accounts (tap to fill)</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.375rem' }}>
            {[
              { phone: '+911111111111', label: 'Deaf', name: 'Arun' },
              { phone: '+912222222222', label: 'Motor', name: 'Meera' },
              { phone: '+913333333333', label: 'Blind', name: 'Rajan' },
            ].map((demo) => (
              <button
                key={demo.phone}
                type="button"
                className="demo-phone-btn"
                onClick={() => {
                  setPhone(demo.phone);
                  HapticAdapter.trigger('confirm');
                }}
                aria-label={`Fill ${demo.name}'s phone number for ${demo.label} demo`}
              >
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '0.65rem',
                    textTransform: 'uppercase',
                    color: 'var(--accent-secondary)',
                  }}
                >
                  {demo.label}
                </div>
                <div style={{ fontSize: '0.65rem', marginTop: '2px' }}>{demo.name}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PhoneEntry;
