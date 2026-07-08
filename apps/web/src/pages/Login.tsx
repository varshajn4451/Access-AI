import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useAccessibility } from '../hooks/useAccessibility';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';

export const Login: React.FC = () => {
  const { login, error, clearError, isLoading } = useAuthStore();
  const { engine } = useAccessibility();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);

    try {
      await login(email, password);
      engine.screenReader.announce('Login successful! Welcome back.', 'polite');
      navigate('/');
    } catch (err: any) {
      engine.haptic.trigger(engine.haptic.patterns.error);
      engine.screenReader.announce(
        err.error || 'Login failed. Please check credentials.',
        'assertive'
      );
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center py-12">
      <div className="w-full max-w-md bg-bg-secondary border border-neutral-850 p-8 rounded-2xl space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Sign In</h1>
          <p className="text-sm text-text-secondary">Access your AccessAI account</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            value={email}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />

          {error && (
            <p className="text-xs text-[#FF4444] font-bold" role="alert">
              {error}
            </p>
          )}

          <Button variant="primary" type="submit" disabled={isLoading} className="w-full">
            {isLoading ? 'Signing In...' : 'Sign In'}
          </Button>
        </form>

        <div className="text-center text-sm text-text-secondary border-t border-neutral-900 pt-4">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="text-accent-secondary font-bold hover:underline"
            onClick={() => engine.haptic.trigger(engine.haptic.patterns.newMessage)}
          >
            Create account
          </Link>
        </div>

        {/* Demo Credentials Quick Inject Panel */}
        <div className="bg-black/60 p-4 rounded-lg border border-neutral-900 space-y-2">
          <span className="text-xs font-bold text-accent-primary block">
            Quick Login Demo Accounts:
          </span>
          <div className="grid grid-cols-3 gap-1">
            {[
              { mode: 'deaf', email: 'arun@demo.com' },
              { mode: 'blind', email: 'rajan@demo.com' },
              { mode: 'motor', email: 'meera@demo.com' },
            ].map((item) => (
              <button
                key={item.mode}
                type="button"
                onClick={() => {
                  setEmail(item.email);
                  setPassword('Demo@1234');
                  engine.haptic.trigger(engine.haptic.patterns.buttonPress);
                }}
                className="py-1.5 px-2 text-[10px] font-semibold bg-neutral-900 text-text-secondary rounded border border-neutral-800 hover:border-accent-secondary uppercase"
              >
                {item.mode}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
