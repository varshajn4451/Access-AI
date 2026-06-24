import React, { useEffect } from 'react';
import { useAccessibility } from '../../hooks/useAccessibility';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../services/api';
import { FocusTrap } from './FocusTrap';
import { X, Volume2, Vibrate } from 'lucide-react';
import { AccessibilityEngine } from '../../services/accessibility';

interface AccessibilityPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccessibilityPanel: React.FC<AccessibilityPanelProps> = ({ isOpen, onClose }) => {
  const { settings, updateSettings } = useAccessibility();
  const { user, loadMe } = useAuthStore();

  // Escape key closes panel
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  // Toggle user's primary disabilityType profile
  const handleDisabilityTypeToggle = async (type: string) => {
    let nextTypes = [...(user.disabilityType || [])];
    if (nextTypes.includes(type)) {
      nextTypes = nextTypes.filter((t) => t !== type);
    } else {
      nextTypes.push(type);
    }

    try {
      const response = await api.patch(`/api/users/${user.id}`, {
        disabilityType: nextTypes,
      });
      // Refresh user store
      useAuthStore.setState({ user: response.data });
      // Reload settings & helper states
      loadMe();
      
      // Haptic confirmation
      AccessibilityEngine.haptic.triggerCustom([50]);
      AccessibilityEngine.screenReader.announce(`Updated disability profile: ${type} mode toggled.`);
    } catch (e) {
      console.error(e);
    }
  };

  const handleIntensityChange = (level: 'off' | 'low' | 'medium' | 'high') => {
    updateSettings({
      hapticIntensity: level,
      hapticEnabled: level !== 'off',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      role="none"
      onClick={onClose}
    >
      <FocusTrap>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="accessibility-panel-title"
          aria-describedby="accessibility-panel-desc"
          className="h-full w-full max-w-md bg-bg-secondary border-l border-neutral-800 p-6 flex flex-col justify-between overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex justify-between items-center pb-4 border-b border-neutral-800">
            <div>
              <h2
                id="accessibility-panel-title"
                className="text-2xl font-bold text-accent-primary flex items-center gap-2"
              >
                Accessibility Controls
              </h2>
              <p id="accessibility-panel-desc" className="text-sm text-text-secondary">
                Adjust visual modes, voice output, and haptics.
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-text-secondary hover:text-white rounded-full hover:bg-neutral-800 touch-target transition-all"
              aria-label="Close Accessibility Panel"
            >
              <X size={24} />
            </button>
          </div>

          {/* Form Content */}
          <div className="flex-1 py-6 space-y-6">
            {/* Section 1: Disability profiles */}
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-white">Disability Profiles</h3>
              <div className="grid grid-cols-1 gap-2" role="group" aria-label="Disability Profile Modes">
                {['deaf', 'blind', 'motor'].map((mode) => (
                  <label
                    key={mode}
                    className="flex items-center justify-between p-3 rounded-lg border border-neutral-800 bg-black hover:border-accent-primary cursor-pointer transition-all"
                  >
                    <span className="capitalize text-sm font-medium text-text-primary">
                      {mode === 'deaf' && 'Deaf / Hard of Hearing'}
                      {mode === 'blind' && 'Blind / Visually Impaired'}
                      {mode === 'motor' && 'Motor Impaired (Hands-free)'}
                    </span>
                    <input
                      type="checkbox"
                      checked={user.disabilityType.includes(mode)}
                      onChange={() => handleDisabilityTypeToggle(mode)}
                      className="w-5 h-5 rounded border-neutral-800 text-accent-primary focus:ring-accent-primary"
                      aria-label={`Toggle ${mode} mode`}
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Section 2: Haptic intensity */}
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Vibrate size={18} /> Haptic Intensity
              </h3>
              <div className="grid grid-cols-4 gap-1">
                {['off', 'low', 'medium', 'high'].map((level) => (
                  <button
                    key={level}
                    onClick={() => handleIntensityChange(level as any)}
                    className={`py-2 px-1 text-xs font-semibold rounded uppercase transition-all ${
                      settings.hapticIntensity === level
                        ? 'bg-accent-primary text-black'
                        : 'bg-black text-text-secondary border border-neutral-800 hover:border-accent-primary'
                    }`}
                    aria-label={`Set haptic intensity to ${level}`}
                    aria-pressed={settings.hapticIntensity === level}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {/* Section 3: TTS voice configuration */}
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Volume2 size={18} /> Text to Speech Speed
              </h3>
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-text-secondary">
                  <span>0.5x</span>
                  <span className="text-accent-secondary font-bold">{settings.voiceSpeed.toFixed(1)}x</span>
                  <span>2.0x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={settings.voiceSpeed}
                  onChange={(e) => updateSettings({ voiceSpeed: parseFloat(e.target.value) })}
                  className="w-full h-2 rounded bg-neutral-800 accent-accent-secondary appearance-none cursor-pointer"
                  aria-label="Voice speed controller"
                  aria-valuemin={0.5}
                  aria-valuemax={2.0}
                  aria-valuenow={settings.voiceSpeed}
                />
              </div>
            </div>

            {/* Section 4: Visual preferences */}
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-white">Display Preferences</h3>

              {/* Text Sizing */}
              <div className="space-y-2">
                <span className="text-sm text-text-secondary block">Text Size</span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { label: 'Normal', value: false, extra: false },
                    { label: 'Large', value: true, extra: false },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => updateSettings({ largeText: opt.value })}
                      className={`py-2 rounded text-xs font-semibold transition-all ${
                        settings.largeText === opt.value
                          ? 'bg-accent-primary text-black'
                          : 'bg-black text-text-secondary border border-neutral-800'
                      }`}
                      aria-label={`Set text size to ${opt.label}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Contrast and Screen Reader toggles */}
              <div className="space-y-2 pt-2">
                <label className="flex items-center justify-between p-3 rounded bg-black border border-neutral-900 cursor-pointer">
                  <span className="text-sm text-text-primary">High Contrast Colors</span>
                  <input
                    type="checkbox"
                    checked={settings.highContrast}
                    onChange={(e) => updateSettings({ highContrast: e.target.checked })}
                    className="w-5 h-5 rounded text-accent-primary focus:ring-accent-primary"
                    aria-label="Toggle High Contrast Mode"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded bg-black border border-neutral-900 cursor-pointer">
                  <span className="text-sm text-text-primary">Vocalize via Screen Reader</span>
                  <input
                    type="checkbox"
                    checked={settings.screenReaderMode}
                    onChange={(e) => updateSettings({ screenReaderMode: e.target.checked })}
                    className="w-5 h-5 rounded text-accent-primary focus:ring-accent-primary"
                    aria-label="Toggle Screen Reader vocalisation"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-neutral-800 text-center">
            <button
              onClick={onClose}
              className="w-full bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-white font-semibold py-3 rounded-lg touch-target-large transition-all"
              aria-label="Save and close panel"
            >
              Done
            </button>
          </div>
        </div>
      </FocusTrap>
    </div>
  );
};

export default AccessibilityPanel;
