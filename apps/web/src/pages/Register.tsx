import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useAccessibility } from '../hooks/useAccessibility';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';

export const Register: React.FC = () => {
  const { register, error, clearError, isLoading } = useAuthStore();
  const { engine } = useAccessibility();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [disabilities, setDisabilities] = useState<string[]>([]);

  const handleDisabilityToggle = (mode: string) => {
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);
    setDisabilities((prev) =>
      prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);

    if (disabilities.length === 0) {
      engine.haptic.trigger(engine.haptic.patterns.error);
      engine.screenReader.announce('Please select at least one disability mode.', 'assertive');
      return;
    }

    try {
      await register({
        name,
        email,
        password,
        disabilityType: disabilities,
      });
      engine.screenReader.announce('Registration successful! Opening onboarding wizard.', 'polite');
      navigate('/');
    } catch (err: any) {
      engine.haptic.trigger(engine.haptic.patterns.error);
      engine.screenReader.announce(err.error || 'Registration failed. Please check parameters.', 'assertive');
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center py-12">
      <div className="w-full max-w-md bg-bg-secondary border border-neutral-850 p-8 rounded-2xl space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Create Account</h1>
          <p className="text-sm text-text-secondary">Register to start using AccessAI</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Full Name"
            value={name}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
            required
            autoComplete="name"
          />
          <Input
            label="Email Address"
            type="email"
            value={email}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          <Input
            label="Password (min 6 characters)"
            type="password"
            value={password}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
          />

          {/* Disability category selector */}
          <div className="space-y-2">
            <span className="text-sm font-semibold text-text-primary block">Select Disability Types</span>
            <div className="grid grid-cols-1 gap-1.5" role="group" aria-label="Disability preferences checklist">
              {['deaf', 'blind', 'motor'].map((mode) => {
                const isActive = disabilities.includes(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleDisabilityToggle(mode)}
                    aria-pressed={isActive}
                    className={`py-3 px-4 rounded-lg border text-left flex justify-between items-center transition-all ${
                      isActive
                        ? 'border-accent-primary bg-black'
                        : 'border-neutral-800 bg-neutral-950 text-text-secondary hover:border-neutral-750'
                    }`}
                  >
                    <span className="capitalize font-bold text-xs">
                      {mode === 'deaf' && 'Deaf / Hard of Hearing'}
                      {mode === 'blind' && 'Blind / Visually Impaired'}
                      {mode === 'motor' && 'Motor Impaired (Hands-free)'}
                    </span>
                    <span className="text-[10px] text-text-secondary">
                      {isActive ? 'ENABLED' : 'DISABLED'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#FF4444] font-bold" role="alert">
              {error}
            </p>
          )}

          <Button variant="primary" type="submit" disabled={isLoading} className="w-full">
            {isLoading ? 'Creating Account...' : 'Register'}
          </Button>
        </form>

        <div className="text-center text-sm text-text-secondary border-t border-neutral-900 pt-4">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-accent-secondary font-bold hover:underline"
            onClick={() => engine.haptic.trigger(engine.haptic.patterns.newMessage)}
          >
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
