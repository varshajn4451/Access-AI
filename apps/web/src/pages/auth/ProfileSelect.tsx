import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOTPStore, AccessProfile } from '../../stores/otpStore';
import { HapticAdapter } from '../../services/otpAdapters';
import { AccessibilityEngine } from '../../services/accessibility';
import {
  Eye,
  Mic,
  Smartphone,
  Hand,
  CircleDot,
  ChevronDown,
  ChevronUp,
  Check,
  ArrowLeft,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import '../../styles/auth.css';

interface ProfileOption {
  id: AccessProfile;
  icon: React.ReactNode;
  title: string;
  description: string;
  ariaLabel: string;
}

const PROFILES: ProfileOption[] = [
  {
    id: 'standard',
    icon: <Eye size={22} />,
    title: 'Type the code',
    description: 'Type the SMS code into digit boxes on screen',
    ariaLabel: 'Standard visual entry. Type the code from your SMS.',
  },
  {
    id: 'blind',
    icon: <Mic size={22} />,
    title: 'Speak the code',
    description: 'Read the SMS code and speak it to the app',
    ariaLabel: 'Voice entry for blind users. Speak the code from your SMS.',
  },
  {
    id: 'deaf',
    icon: <Smartphone size={22} />,
    title: 'Type with vibration',
    description: 'Type the SMS code with vibration feedback on each digit',
    ariaLabel: 'Visual entry with haptic feedback for deaf users.',
  },
  {
    id: 'motor',
    icon: <Hand size={22} />,
    title: 'Voice or large buttons',
    description: 'Speak your SMS code or tap large digit buttons',
    ariaLabel: 'Voice or large-button entry for motor impaired users.',
  },
];

const MORSE_PROFILE: ProfileOption = {
  id: 'deafblind',
  icon: <CircleDot size={22} />,
  title: 'Morse code',
  description: 'For deaf-blind users. Enter your SMS code via Morse taps.',
  ariaLabel: 'Morse code entry for deaf-blind users. Enter SMS code via taps.',
};

export const ProfileSelect: React.FC = () => {
  const navigate = useNavigate();
  const { selectedProfile, selectProfile, sendOTP, isLoading, error, goBack } = useOTPStore();

  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    AccessibilityEngine.screenReader.announce(
      'Accessibility profile selection. Choose how you would like to receive your verification code.',
      'polite'
    );
  }, []);

  const handleSelect = (profile: AccessProfile) => {
    selectProfile(profile);
    HapticAdapter.trigger('confirm');
    AccessibilityEngine.screenReader.announce(
      `${profile} mode selected. Press Continue to proceed.`,
      'polite'
    );
  };

  const handleContinue = async () => {
    if (!selectedProfile) return;
    try {
      await sendOTP();
      navigate('/auth/otp');
    } catch {
      // Error set in store
    }
  };

  const handleBack = () => {
    goBack();
    navigate('/auth/phone');
  };

  const renderCard = (profile: ProfileOption, isFullWidth: boolean = false) => {
    const isSelected = selectedProfile === profile.id;
    return (
      <button
        key={profile.id}
        type="button"
        className={`profile-card ${isSelected ? 'selected' : ''}`}
        onClick={() => handleSelect(profile.id)}
        aria-label={profile.ariaLabel}
        aria-pressed={isSelected}
        style={{
          position: 'relative',
          ...(isFullWidth && {
            flexDirection: 'row',
            justifyContent: 'flex-start',
            textAlign: 'left',
            minHeight: '88px',
            padding: '1rem 1.5rem',
            gap: '1rem',
          }),
        }}
      >
        {isSelected && (
          <div className="check-badge" aria-hidden="true">
            <Check size={14} strokeWidth={3} />
          </div>
        )}
        <div className="card-icon">{profile.icon}</div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isFullWidth ? 'flex-start' : 'center',
            flex: 1,
          }}
        >
          <div className="card-title" style={{ marginBottom: '0.25rem' }}>
            {profile.title}
          </div>
          <div className="card-desc">{profile.description}</div>
        </div>
      </button>
    );
  };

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
            marginBottom: '0.75rem',
            minHeight: '48px',
            minWidth: '48px',
            borderRadius: '0.5rem',
          }}
          aria-label="Go back to phone entry"
        >
          <ArrowLeft size={16} /> Back
        </button>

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
            How would you like to receive your OTP?
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Choose the option that works best for you
          </p>
        </div>

        {/* Profile Grid */}
        <div className="profile-grid" role="group" aria-label="OTP delivery method selection">
          {PROFILES.map(renderCard)}

          {/* Advanced expand for Morse */}
          <button
            type="button"
            className="advanced-expand"
            onClick={() => {
              setShowAdvanced(!showAdvanced);
              HapticAdapter.trigger('confirm');
            }}
            aria-expanded={showAdvanced}
            aria-controls="morse-option"
          >
            {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            {showAdvanced ? 'Hide advanced' : 'Advanced options'}
          </button>

          {showAdvanced && (
            <div id="morse-option" style={{ gridColumn: '1 / -1' }}>
              {renderCard(MORSE_PROFILE, true)}
            </div>
          )}
        </div>

        {/* Error Display */}
        {error && (
          <div className="auth-error" role="alert" style={{ marginTop: '1rem' }}>
            {error}
          </div>
        )}

        {/* Continue Button */}
        <button
          type="button"
          onClick={handleContinue}
          disabled={!selectedProfile || isLoading}
          style={{
            minHeight: '56px',
            width: '100%',
            borderRadius: '0.75rem',
            background:
              selectedProfile && !isLoading ? 'var(--accent-primary)' : 'rgba(255,255,255,0.08)',
            color: selectedProfile && !isLoading ? '#000' : 'var(--text-secondary)',
            fontWeight: 700,
            fontSize: '1rem',
            border: 'none',
            cursor: selectedProfile && !isLoading ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            transition: 'all 0.2s',
            opacity: selectedProfile && !isLoading ? 1 : 0.5,
            marginTop: '1.25rem',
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
              Sending OTP...
            </>
          ) : (
            <>
              Continue
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default ProfileSelect;
