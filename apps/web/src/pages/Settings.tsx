import React, { useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import { useAccessibilityStore } from '../stores/accessibilityStore';
import { useAccessibility } from '../hooks/useAccessibility';
import { api } from '../services/api';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';
import { User, Volume2, Vibrate, Accessibility as AccessIcon, Bell } from 'lucide-react';

export const Settings: React.FC = () => {
  const { user } = useAuthStore();
  const { engine, settings, updateSettings } = useAccessibility();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [disabilityType, setDisabilityType] = useState<string[]>(user?.disabilityType || []);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  if (!user) return null;

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccess('');
    setProfileError('');
    setIsLoading(true);
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);

    try {
      const response = await api.patch(`/api/users/${user.id}`, { name, email, disabilityType });
      useAuthStore.setState({ user: response.data });
      // Sync local accessibility store flags with user model
      const { initFromUser } = useAccessibilityStore.getState();
      initFromUser(response.data);
      setProfileSuccess('Profile details successfully updated.');
      engine.screenReader.announce('Profile details updated.');
      setIsLoading(false);
    } catch (err: any) {
      setProfileError(err.error || 'Failed to update profile.');
      engine.haptic.trigger(engine.haptic.patterns.error);
      setIsLoading(false);
    }
  };

  const handleDisabilityChange = (type: string, checked: boolean) => {
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);
    if (checked) {
      setDisabilityType((prev) => [...prev, type]);
    } else {
      setDisabilityType((prev) => prev.filter((t) => t !== type));
    }
  };

  const testVoiceSettings = () => {
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);
    // Bypass constraints to test synthesis immediately
    if (engine.voice.synthesis) {
      engine.voice.speak(
        'This is a test of the text to speech speed and pitch settings on Access A I.',
        {
          rate: settings.voiceSpeed,
          pitch: settings.voicePitch,
        }
      );
    }
  };

  const notifPrefs = settings.notificationPreferences || {};
  const handleNotifPrefChange = (key: string, checked: boolean) => {
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);
    const updated = {
      ...notifPrefs,
      [key]: checked,
    };
    updateSettings({ notificationPreferences: updated });
  };

  return (
    <div className="space-y-6 w-full max-w-5xl mx-auto px-4 py-6">
      <h1 className="text-3xl font-extrabold text-white tracking-tight">System Settings</h1>
      <p className="text-sm text-text-secondary">
        Customize your profile, disability support assistance levels, and notifications.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* Left column: Profile credentials and disabilities */}
        <div className="bg-bg-secondary border border-neutral-850 p-6 rounded-xl space-y-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2 pb-2 border-b border-neutral-900">
            <User size={18} className="text-accent-primary" /> Profile Credentials
          </h2>
          <form onSubmit={handleUpdateProfile} className="space-y-6">
            <Input
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            {/* Disability Selection */}
            <div className="space-y-3">
              <span className="block text-xs font-semibold text-text-secondary">
                Primary Disability Profile
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'deaf', label: 'Deaf' },
                  { id: 'blind', label: 'Blind' },
                  { id: 'motor', label: 'Motor' },
                ].map((type) => (
                  <label
                    key={type.id}
                    className={`flex items-center gap-2 p-3 rounded-lg border text-xs font-semibold cursor-pointer select-none transition-all ${
                      disabilityType.includes(type.id)
                        ? 'border-accent-primary bg-accent-primary/10 text-white'
                        : 'border-neutral-900 bg-neutral-950 text-text-secondary hover:border-neutral-800'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={disabilityType.includes(type.id)}
                      onChange={(e) => handleDisabilityChange(type.id, e.target.checked)}
                      className="sr-only"
                    />
                    <span>{type.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {profileSuccess && (
              <p className="text-xs text-accent-primary font-bold" role="status">
                {profileSuccess}
              </p>
            )}
            {profileError && (
              <p className="text-xs text-[#FF4444] font-bold" role="alert">
                {profileError}
              </p>
            )}
            <Button variant="primary" type="submit" disabled={isLoading} className="w-full">
              Update Profile Details
            </Button>
          </form>
        </div>

        {/* Right column: Accessibility preferences */}
        <div className="bg-bg-secondary border border-neutral-850 p-6 rounded-xl space-y-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2 pb-2 border-b border-neutral-900">
            <AccessIcon size={18} className="text-accent-secondary" /> Accessibility Controls
          </h2>

          {/* Haptic controls */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Vibrate size={14} className="text-accent-secondary" /> Haptic Intensity Alerts
            </h3>
            <div className="grid grid-cols-4 gap-1">
              {['off', 'low', 'medium', 'high'].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() =>
                    updateSettings({
                      hapticIntensity: level as any,
                      hapticEnabled: level !== 'off',
                    })
                  }
                  className={`py-2 px-1 text-xs font-semibold rounded uppercase transition-all ${
                    settings.hapticIntensity === level
                      ? 'bg-accent-primary text-black'
                      : 'bg-black text-text-secondary border border-neutral-850 hover:border-neutral-700'
                  }`}
                  aria-pressed={settings.hapticIntensity === level}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          {/* Voice rate & Pitch */}
          <div className="space-y-4 pt-2 border-t border-neutral-900">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Volume2 size={14} className="text-accent-secondary" /> Text to Speech Settings
            </h3>

            {/* Speed slider */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-text-secondary">
                <span>Speed: 0.5x</span>
                <span className="text-accent-secondary font-bold">
                  {(settings.voiceSpeed || 1.0).toFixed(1)}x
                </span>
                <span>2.0x</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.1"
                value={settings.voiceSpeed || 1.0}
                onChange={(e) => updateSettings({ voiceSpeed: parseFloat(e.target.value) })}
                className="w-full h-2 rounded bg-neutral-850 accent-accent-secondary appearance-none cursor-pointer"
                aria-label="Voice speed"
              />
            </div>

            {/* Pitch slider */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-text-secondary">
                <span>Pitch: 0.5</span>
                <span className="text-accent-secondary font-bold">
                  {(settings.voicePitch || 1.0).toFixed(1)}
                </span>
                <span>2.0</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.1"
                value={settings.voicePitch || 1.0}
                onChange={(e) => updateSettings({ voicePitch: parseFloat(e.target.value) })}
                className="w-full h-2 rounded bg-neutral-850 accent-accent-secondary appearance-none cursor-pointer"
                aria-label="Voice pitch"
              />
            </div>

            <Button
              type="button"
              variant="secondary"
              onClick={testVoiceSettings}
              className="w-full text-xs py-2"
            >
              Test Voice Settings
            </Button>
          </div>

          {/* Visual preferences */}
          <div className="space-y-3 pt-2 border-t border-neutral-900">
            <h3 className="text-sm font-semibold text-white">Visual and Voice Preferences</h3>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  const extendedSettings = settings as any;
                  const newTheme = extendedSettings.theme === 'light' ? 'dark' : 'light';
                  updateSettings({ theme: newTheme } as any);
                }}
                className={`w-full p-3 rounded-lg border text-left flex justify-between items-center text-xs transition-all ${
                  (settings as any).theme === 'light'
                    ? 'border-accent-primary bg-black'
                    : 'border-neutral-900 bg-neutral-950 hover:border-neutral-800'
                }`}
              >
                <span className="font-semibold text-white">Light Theme Mode</span>
                <span className="text-text-secondary">
                  {(settings as any).theme === 'light' ? 'ENABLED' : 'DISABLED'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateSettings({ dyslexicFont: !(settings as any).dyslexicFont } as any)
                }
                className={`w-full p-3 rounded-lg border text-left flex justify-between items-center text-xs transition-all ${
                  (settings as any).dyslexicFont
                    ? 'border-accent-primary bg-black'
                    : 'border-neutral-900 bg-neutral-950 hover:border-neutral-800'
                }`}
              >
                <span className="font-semibold text-white">Dyslexia-Friendly Font</span>
                <span className="text-text-secondary">
                  {(settings as any).dyslexicFont ? 'ENABLED' : 'DISABLED'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => updateSettings({ largeText: !settings.largeText })}
                className={`w-full p-3 rounded-lg border text-left flex justify-between items-center text-xs transition-all ${
                  settings.largeText
                    ? 'border-accent-primary bg-black'
                    : 'border-neutral-900 bg-neutral-950 hover:border-neutral-800'
                }`}
              >
                <span className="font-semibold text-white">Large Sizing (1.25x scale)</span>
                <span className="text-text-secondary">
                  {settings.largeText ? 'ENABLED' : 'DISABLED'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => updateSettings({ highContrast: !settings.highContrast })}
                className={`w-full p-3 rounded-lg border text-left flex justify-between items-center text-xs transition-all ${
                  settings.highContrast
                    ? 'border-accent-primary bg-black'
                    : 'border-neutral-900 bg-neutral-950 hover:border-neutral-800'
                }`}
              >
                <span className="font-semibold text-white">High Contrast AAA Color Theme</span>
                <span className="text-text-secondary">
                  {settings.highContrast ? 'ENABLED' : 'DISABLED'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => updateSettings({ screenReaderMode: !settings.screenReaderMode })}
                className={`w-full p-3 rounded-lg border text-left flex justify-between items-center text-xs transition-all ${
                  settings.screenReaderMode
                    ? 'border-accent-primary bg-black'
                    : 'border-neutral-900 bg-neutral-950 hover:border-neutral-800'
                }`}
              >
                <span className="font-semibold text-white">Vocalize screen reader statements</span>
                <span className="text-text-secondary">
                  {settings.screenReaderMode ? 'ENABLED' : 'DISABLED'}
                </span>
              </button>
            </div>
          </div>

          {/* Notification delivery preferences */}
          <div className="space-y-3 pt-2 border-t border-neutral-900">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Bell size={14} className="text-accent-secondary" /> Notification Delivery
            </h3>

            <div className="space-y-2">
              {[
                { id: 'inApp', label: 'In-App Alerts' },
                { id: 'email', label: 'Email Reminders' },
                { id: 'push', label: 'Web Push Notifications' },
              ].map((channel) => (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => handleNotifPrefChange(channel.id, !notifPrefs[channel.id])}
                  className={`w-full p-3 rounded-lg border text-left flex justify-between items-center text-xs transition-all ${
                    notifPrefs[channel.id]
                      ? 'border-accent-primary bg-black'
                      : 'border-neutral-900 bg-neutral-950 hover:border-neutral-800'
                  }`}
                >
                  <span className="font-semibold text-white">{channel.label}</span>
                  <span className="text-text-secondary">
                    {notifPrefs[channel.id] ? 'ENABLED' : 'DISABLED'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
