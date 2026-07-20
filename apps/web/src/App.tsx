import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import { useAccessibility } from './hooks/useAccessibility';
import { Layout } from './components/common/Layout';
import { LiveAnnouncer } from './components/accessibility/LiveAnnouncer';

// Pages
import Home from './pages/Home';
import Chat from './pages/Chat';
import Events from './pages/Events';
import Groups from './pages/Groups';
import Settings from './pages/Settings';
import Onboarding from './pages/Onboarding';

// OTP Auth Pages
import PhoneEntry from './pages/auth/PhoneEntry';
import ProfileSelect from './pages/auth/ProfileSelect';
import OTPEntry from './pages/auth/OTPEntry';

// Protected Route Guard
const ProtectedRoute = ({
  children,
  requireOnboarded = true,
}: {
  children: React.ReactNode;
  requireOnboarded?: boolean;
}) => {
  const { token, user } = useAuthStore();

  if (!token) {
    return <Navigate to="/auth/phone" replace />;
  }

  if (user && requireOnboarded && !localStorage.getItem(`onboarded_${user.id}`)) {
    return <Navigate to="/onboarding" replace />;
  }

  if (requireOnboarded) {
    return <Layout>{children}</Layout>;
  }
  return <>{children}</>;
};

// Public Route Guard (Redirects logged-in users away from auth forms)
const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { token } = useAuthStore();

  if (token) {
    return <Navigate to="/chat" replace />;
  }

  return <>{children}</>;
};

const AppContent: React.FC = () => {
  const { loadMe, user } = useAuthStore();
  const navigate = useNavigate();
  const { engine } = useAccessibility();

  // Try to restore user session on startup
  useEffect(() => {
    loadMe();
  }, []);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey) {
        if (e.key === '1') {
          e.preventDefault();
          engine.haptic.trigger(engine.haptic.patterns.buttonPress);
          navigate('/');
        } else if (e.key === '2') {
          e.preventDefault();
          engine.haptic.trigger(engine.haptic.patterns.buttonPress);
          navigate('/chat');
        } else if (e.key === '3') {
          e.preventDefault();
          engine.haptic.trigger(engine.haptic.patterns.buttonPress);
          navigate('/events');
        } else if (e.key === '4') {
          e.preventDefault();
          engine.haptic.trigger(engine.haptic.patterns.buttonPress);
          navigate('/groups');
        } else if (e.key === 's' || e.key === 'S') {
          e.preventDefault();
          engine.haptic.trigger(engine.haptic.patterns.buttonPress);
          navigate('/settings');
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          engine.haptic.trigger(engine.haptic.patterns.buttonPress);
          const mainContent = document.getElementById('main-content');
          if (mainContent) {
            engine.voice.speak(mainContent.innerText || mainContent.textContent || '');
          }
        }
      }

      if (e.key === 'Escape') {
        engine.voice.stopSpeaking();
        engine.voice.stopListening();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [engine, navigate]);

  // Global Voice Commands
  useEffect(() => {
    if (!user) return;

    engine.voice.registerCommand('go to chat', () => {
      engine.voice.speak('Navigating to chat console.');
      navigate('/chat');
    });
    engine.voice.registerCommand('go to events', () => {
      engine.voice.speak('Navigating to events booking.');
      navigate('/events');
    });
    engine.voice.registerCommand('go to groups', () => {
      engine.voice.speak('Navigating to group channels.');
      navigate('/groups');
    });
    engine.voice.registerCommand('go to settings', () => {
      engine.voice.speak('Navigating to system settings.');
      navigate('/settings');
    });
    engine.voice.registerCommand('go back', () => {
      engine.voice.speak('Going back.');
      navigate(-1);
    });
    engine.voice.registerCommand('help', () => {
      engine.voice.speak(
        'Say go to chat, go to events, go to groups, go to settings, or read page.'
      );
    });
    engine.voice.registerCommand('read page', () => {
      const mainContent = document.getElementById('main-content');
      if (mainContent) {
        engine.voice.speak(mainContent.innerText || mainContent.textContent || '');
      } else {
        engine.voice.speak('No content block detected.');
      }
    });
  }, [user, engine, navigate]);

  return (
    <Routes>
      {/* OTP Auth Routes (public) */}
      <Route
        path="/auth/phone"
        element={
          <PublicRoute>
            <PhoneEntry />
          </PublicRoute>
        }
      />
      <Route
        path="/auth/profile"
        element={
          <PublicRoute>
            <ProfileSelect />
          </PublicRoute>
        }
      />
      <Route
        path="/auth/otp"
        element={
          <PublicRoute>
            <OTPEntry />
          </PublicRoute>
        }
      />

      {/* Backward-compatible redirects from old auth routes */}
      <Route path="/login" element={<Navigate to="/auth/phone" replace />} />
      <Route path="/register" element={<Navigate to="/auth/phone" replace />} />

      {/* Onboarding Flow (Protected but doesn't require onboarded status check) */}
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute requireOnboarded={false}>
            <Onboarding />
          </ProtectedRoute>
        }
      />

      {/* Accessibility-adapted protected pages */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        }
      />
      <Route
        path="/chat"
        element={
          <ProtectedRoute>
            <Chat />
          </ProtectedRoute>
        }
      />
      <Route
        path="/events"
        element={
          <ProtectedRoute>
            <Events />
          </ProtectedRoute>
        }
      />
      <Route
        path="/groups"
        element={
          <ProtectedRoute>
            <Groups />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <Settings />
          </ProtectedRoute>
        }
      />

      {/* Fallback route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      {/* Mounted at application root once for global voice announcements */}
      <LiveAnnouncer />
      <AppContent />
    </BrowserRouter>
  );
};

export default App;
