import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useAccessibilityStore } from '../stores/accessibilityStore';
import { useAccessibility } from '../hooks/useAccessibility';
import { api } from '../services/api';
import { Button } from '../components/common/Button';
import {
  Mic,
  Volume2,
  Vibrate,
  CheckCircle,
  ArrowRight,
  Accessibility,
  Sparkles,
  ChevronLeft,
} from 'lucide-react';

export const Onboarding: React.FC = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const { engine } = useAccessibility();

  const [step, setStep] = useState(1);
  const [selectedDisabilities, setSelectedDisabilities] = useState<string[]>(
    user?.disabilityType || []
  );
  const [micTested, setMicTested] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [micStatus, setMicStatus] = useState<'idle' | 'listening' | 'success' | 'failed'>('idle');
  const [transcriptText, setTranscriptText] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const handleToggleDisability = (type: string) => {
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);
    if (selectedDisabilities.includes(type)) {
      setSelectedDisabilities((prev) => prev.filter((t) => t !== type));
    } else {
      setSelectedDisabilities((prev) => [...prev, type]);
    }
  };

  const handleNextStep = () => {
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);
    if (step === 1) {
      engine.screenReader.announce(
        'Disability choices registered. Proceeding to voice and haptic diagnostics.'
      );
      setStep(2);
    } else if (step === 2) {
      engine.screenReader.announce('Diagnostics complete. Finalizing setup.');
      setStep(3);
    }
  };

  const handlePrevStep = () => {
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);
    setStep((prev) => prev - 1);
  };

  const testHaptics = () => {
    engine.haptic.trigger(engine.haptic.patterns.success);
    engine.screenReader.announce('Haptic pattern test completed successfully.');
  };

  const testSpeech = () => {
    engine.voice.speak('This is a speech synthesizer diagnostic test. Welcome to Access A I.');
  };

  const testMicrophone = () => {
    if (!engine.voice.isSupported()) {
      setMicStatus('failed');
      engine.screenReader.announce('Microphone input is not supported in this browser.');
      return;
    }

    engine.haptic.trigger(engine.haptic.patterns.buttonPress);
    setIsListening(true);
    setMicStatus('listening');
    setTranscriptText('');
    engine.screenReader.announce('Microphone listening. Please speak aloud: Access');

    engine.voice.listen(
      (result) => {
        setTranscriptText(result);
        const match =
          result.toLowerCase().includes('access') ||
          result.toLowerCase().includes('ai') ||
          result.length > 2;
        if (match) {
          setMicStatus('success');
          setMicTested(true);
          setIsListening(false);
          engine.voice.stopListening();
          engine.haptic.trigger(engine.haptic.patterns.success);
          engine.voice.speak('Voice registration successful.');
        }
      },
      () => {
        setIsListening(false);
        if (micStatus !== 'success') {
          setMicStatus('idle');
        }
      }
    );

    // Timeout listening after 6 seconds if nothing matches
    setTimeout(() => {
      if (micStatus === 'listening') {
        engine.voice.stopListening();
        setIsListening(false);
        setMicStatus('failed');
        engine.voice.speak('Voice recognition timed out. Please try again.');
      }
    }, 6000);
  };

  const handleFinish = async () => {
    setSaving(true);
    engine.haptic.trigger(engine.haptic.patterns.longConfirm);

    try {
      // 1. Save chosen disability types to user profile
      const userResponse = await api.patch(`/api/users/${user.id}`, {
        disabilityType: selectedDisabilities,
      });

      // 2. Adjust default settings helper profiles
      const updatedPrefs: any = {};
      if (selectedDisabilities.includes('blind')) {
        updatedPrefs.screenReaderMode = true;
        updatedPrefs.voiceSpeed = 1.0;
        updatedPrefs.largeText = true;
        updatedPrefs.highContrast = true;
      }
      if (selectedDisabilities.includes('deaf')) {
        updatedPrefs.hapticEnabled = true;
        updatedPrefs.hapticIntensity = 'high';
      }
      if (selectedDisabilities.includes('motor')) {
        updatedPrefs.screenReaderMode = true;
      }

      await api.patch(`/api/users/${user.id}/accessibility`, updatedPrefs);

      // 3. Update local store state
      useAuthStore.setState({ user: userResponse.data });
      useAccessibilityStore.getState().initFromUser(userResponse.data);

      // 4. Save local onboarded flag
      localStorage.setItem(`onboarded_${user.id}`, 'true');

      engine.screenReader.announce('Profile optimized successfully. Entering main console.');
      navigate('/');
    } catch (err) {
      console.error(err);
      engine.haptic.trigger(engine.haptic.patterns.error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="w-full max-w-xl bg-bg-secondary border border-neutral-850 p-8 rounded-2xl shadow-2xl relative overflow-hidden">
        {/* Decorative background glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-accent-primary/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-accent-secondary/5 rounded-full blur-3xl pointer-events-none" />

        {/* Step Indicator */}
        <div className="flex justify-between items-center mb-8 border-b border-neutral-900 pb-4">
          <div className="flex items-center gap-2">
            <Accessibility className="text-accent-primary" size={24} />
            <span className="font-extrabold text-white tracking-wide text-lg">
              AccessAI Config Wizard
            </span>
          </div>
          <span className="text-xs font-bold text-accent-secondary bg-accent-secondary/15 px-3 py-1 rounded-full uppercase tracking-wider">
            Step {step} of 3
          </span>
        </div>

        {/* STEP 1: CHOOSE DISABILITY PROFILE */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                <Sparkles className="text-accent-primary" size={20} /> Welcome to AccessAI!
              </h1>
              <p className="text-sm text-text-secondary">
                To build your personalized interface, please select any accessibility profiles that
                apply.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {[
                {
                  id: 'deaf',
                  title: 'Deaf / Hard of Hearing',
                  desc: 'Enables custom haptic notifications, visual speech alerts, and vibro-feedback indicators.',
                  icon: <Vibrate className="text-accent-primary" size={20} />,
                },
                {
                  id: 'blind',
                  title: 'Blind / Visually Impaired',
                  desc: 'Triggers TTS narration engine, high contrast colors, extra large text scaling, and focus-locking.',
                  icon: <Volume2 className="text-accent-secondary" size={20} />,
                },
                {
                  id: 'motor',
                  title: 'Motor Impaired (Hands-free)',
                  desc: 'Provides full hands-free voice command system control, custom speech inputs, and simplified navigation.',
                  icon: <Mic className="text-accent-primary" size={20} />,
                },
              ].map((item) => {
                const isSelected = selectedDisabilities.includes(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => handleToggleDisability(item.id)}
                    className={`p-4 rounded-xl border text-left flex gap-4 transition-all duration-200 ${
                      isSelected
                        ? 'border-accent-primary bg-accent-primary/10 shadow-lg shadow-accent-primary/5'
                        : 'border-neutral-900 bg-neutral-950 hover:border-neutral-800'
                    }`}
                    aria-pressed={isSelected}
                  >
                    <div className="mt-1 p-2 rounded-lg bg-neutral-900 border border-neutral-800">
                      {item.icon}
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-white text-sm">{item.title}</span>
                        {isSelected && (
                          <span className="text-[10px] font-extrabold text-accent-primary tracking-widest bg-accent-primary/20 px-2 py-0.5 rounded-full uppercase">
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-secondary leading-relaxed">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <Button
              variant="primary"
              onClick={handleNextStep}
              className="w-full mt-6 py-3 flex items-center justify-center gap-2"
            >
              Continue to Diagnostics <ArrowRight size={16} />
            </Button>
          </div>
        )}

        {/* STEP 2: VOICE & HAPTIC DIAGNOSTICS */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-white tracking-tight">System Diagnostics</h1>
              <p className="text-sm text-text-secondary">
                Let&apos;s run a quick diagnostic check to ensure your browser supports the selected
                accessibility services.
              </p>
            </div>

            <div className="space-y-4">
              {/* Voice recognition mic check */}
              {selectedDisabilities.includes('motor') && (
                <div className="bg-neutral-950 border border-neutral-900 p-5 rounded-xl space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Mic size={16} className="text-accent-primary" /> Microphone Diagnostics Check
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Click the start button and say the word{' '}
                    <strong className="text-white">&quot;Access&quot;</strong> to test mic speech
                    recognition.
                  </p>

                  <div className="flex items-center gap-3">
                    <Button
                      type="button"
                      variant={micTested ? 'secondary' : 'primary'}
                      onClick={testMicrophone}
                      disabled={isListening}
                      className="text-xs"
                    >
                      {isListening
                        ? 'Listening...'
                        : micTested
                          ? 'Run Test Again'
                          : 'Start Speech Diagnostic'}
                    </Button>
                    <span className="text-xs font-semibold">
                      {micStatus === 'listening' && (
                        <span className="text-accent-secondary animate-pulse">
                          🎤 Listening carefully...
                        </span>
                      )}
                      {micStatus === 'success' && (
                        <span className="text-accent-primary flex items-center gap-1">
                          ✓ Speech parsed successfully!
                        </span>
                      )}
                      {micStatus === 'failed' && (
                        <span className="text-[#FF4444]">✗ Diagnostic failed. Try again.</span>
                      )}
                      {micStatus === 'idle' && !micTested && (
                        <span className="text-text-secondary">Ready.</span>
                      )}
                    </span>
                  </div>

                  {transcriptText && (
                    <div className="bg-black p-2.5 rounded border border-neutral-900 text-xs">
                      <span className="text-text-secondary">Recognized: </span>
                      <strong className="text-white">&quot;{transcriptText}&quot;</strong>
                    </div>
                  )}
                </div>
              )}

              {/* TTS speaker test */}
              {selectedDisabilities.includes('blind') && (
                <div className="bg-neutral-950 border border-neutral-900 p-5 rounded-xl space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Volume2 size={16} className="text-accent-secondary" /> Speech Synthesizer
                    Output Check
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Test the vocalizer engine to confirm text elements are announced clearly on this
                    device.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={testSpeech}
                    className="text-xs w-full sm:w-auto"
                  >
                    Test Text to Speech Speech
                  </Button>
                </div>
              )}

              {/* Haptic vibration check */}
              {selectedDisabilities.includes('deaf') && (
                <div className="bg-neutral-950 border border-neutral-900 p-5 rounded-xl space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Vibrate size={16} className="text-accent-primary" /> Haptic Vibration Feedback
                    Check
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Test if your device supports physical vibratory alerts. Works on mobile browser
                    engines.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={testHaptics}
                    className="text-xs w-full sm:w-auto"
                  >
                    Send Vibration Pulse
                  </Button>
                </div>
              )}

              {/* Standard Fallback if nothing selected */}
              {selectedDisabilities.length === 0 && (
                <div className="bg-neutral-950 border border-neutral-900 p-5 rounded-xl text-center space-y-2">
                  <p className="text-xs text-text-secondary">
                    No custom disability profiles were selected. AccessAI will load with general
                    keyboard & contrast settings.
                  </p>
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-6 border-t border-neutral-900 pt-4">
              <Button
                variant="secondary"
                onClick={handlePrevStep}
                className="flex-1 py-3 flex items-center justify-center gap-1 text-xs"
              >
                <ChevronLeft size={16} /> Back
              </Button>
              <Button
                variant="primary"
                onClick={handleNextStep}
                className="flex-1 py-3 flex items-center justify-center gap-1 text-xs"
              >
                Continue <ArrowRight size={16} />
              </Button>
            </div>
          </div>
        )}

        {/* STEP 3: SUMMARY & CONFIRMATION */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="space-y-2 text-center">
              <div className="mx-auto w-12 h-12 bg-accent-primary/10 rounded-full flex items-center justify-center mb-2 border border-accent-primary/20">
                <CheckCircle className="text-accent-primary" size={28} />
              </div>
              <h1 className="text-2xl font-bold text-white tracking-tight">
                Configuration Complete
              </h1>
              <p className="text-sm text-text-secondary">
                You are ready to enter AccessAI. Below is a summary of your active modules.
              </p>
            </div>

            <div className="bg-neutral-950 border border-neutral-900 p-5 rounded-xl space-y-4">
              <h3 className="text-xs font-extrabold text-accent-secondary tracking-widest uppercase">
                Active Configurations
              </h3>

              <ul className="space-y-2">
                <li className="flex justify-between items-center text-xs border-b border-neutral-900 pb-2">
                  <span className="text-text-secondary font-medium">Disabilities Configured</span>
                  <strong className="text-white capitalize">
                    {selectedDisabilities.length > 0
                      ? selectedDisabilities.join(', ')
                      : 'None (General)'}
                  </strong>
                </li>
                {selectedDisabilities.includes('blind') && (
                  <li className="flex justify-between items-center text-xs border-b border-neutral-900 pb-2">
                    <span className="text-text-secondary font-medium">
                      Text-to-Speech Vocalizer
                    </span>
                    <strong className="text-accent-primary">ACTIVE</strong>
                  </li>
                )}
                {selectedDisabilities.includes('deaf') && (
                  <li className="flex justify-between items-center text-xs border-b border-neutral-900 pb-2">
                    <span className="text-text-secondary font-medium">
                      Haptic Feedback Pulse Alerts
                    </span>
                    <strong className="text-accent-primary">ACTIVE</strong>
                  </li>
                )}
                {selectedDisabilities.includes('motor') && (
                  <li className="flex justify-between items-center text-xs border-b border-neutral-900 pb-2">
                    <span className="text-text-secondary font-medium">
                      Hands-free Voice Commands
                    </span>
                    <strong className="text-accent-primary">ACTIVE</strong>
                  </li>
                )}
              </ul>
            </div>

            <div className="flex gap-3 border-t border-neutral-900 pt-4">
              <Button
                variant="secondary"
                onClick={handlePrevStep}
                disabled={saving}
                className="flex-1 py-3 flex items-center justify-center gap-1 text-xs"
              >
                <ChevronLeft size={16} /> Back
              </Button>
              <Button
                variant="primary"
                onClick={handleFinish}
                disabled={saving}
                className="flex-1 py-3 flex items-center justify-center gap-1 text-xs"
              >
                {saving ? 'Optimizing Profile...' : 'Enter App Console'} <ArrowRight size={16} />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Onboarding;
