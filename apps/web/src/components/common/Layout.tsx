import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useAccessibility } from '../../hooks/useAccessibility';
import { AccessibilityPanel } from '../accessibility/AccessibilityPanel';
import { SkipLink } from '../accessibility/SkipLink';
import {
  Accessibility,
  LogOut,
  MessageSquare,
  Calendar,
  Users,
  Settings as SettingsIcon,
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, logout } = useAuthStore();
  const { engine } = useAccessibility();
  const location = useLocation();
  const navigate = useNavigate();
  const [panelOpen, setPanelOpen] = useState(false);

  // 1. Announce page loaded on route changes
  useEffect(() => {
    const path = location.pathname;
    let pageName = 'Home';
    if (path.startsWith('/chat')) pageName = 'Chat';
    else if (path.startsWith('/events')) pageName = 'Events';
    else if (path.startsWith('/groups')) pageName = 'Groups';
    else if (path.startsWith('/settings')) pageName = 'Settings';

    engine.screenReader.announce(`${pageName} page loaded`, 'polite');
  }, [location.pathname]);

  // 2. Keyboard Shortcuts listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept shortcuts when user is typing in inputs/textareas
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.hasAttribute('contenteditable'))
      ) {
        return;
      }

      // Require Alt key
      if (e.altKey) {
        if (e.key === '1') {
          e.preventDefault();
          engine.haptic.trigger('buttonPress');
          navigate('/chat');
        } else if (e.key === '2') {
          e.preventDefault();
          engine.haptic.trigger('buttonPress');
          navigate('/events');
        } else if (e.key === '3') {
          e.preventDefault();
          engine.haptic.trigger('buttonPress');
          navigate('/groups');
        } else if (e.key === '4') {
          e.preventDefault();
          engine.haptic.trigger('buttonPress');
          navigate('/settings');
        } else if (e.key.toLowerCase() === 'v') {
          e.preventDefault();
          engine.haptic.trigger('buttonPress');
          window.dispatchEvent(new CustomEvent('toggle-voice-input'));
        } else if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          engine.haptic.trigger('buttonPress');
          const mainContent = document.getElementById('main-content');
          if (mainContent) {
            const textToRead = mainContent.innerText || mainContent.textContent || '';
            engine.voice.speak(`Reading page content: ${textToRead}`);
          }
        } else if (e.key.toLowerCase() === 'a') {
          e.preventDefault();
          engine.haptic.trigger('buttonPress');
          setPanelOpen((prev) => !prev);
        }
      }

      // Escape stops speech/voice listening
      if (e.key === 'Escape') {
        engine.voice.stopSpeaking();
        engine.voice.stopListening();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, engine]);

  const handleLogout = () => {
    engine.haptic.trigger('buttonPress');
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary flex flex-col pb-16 md:pb-0">
      {/* Skip Navigation Link */}
      <SkipLink />

      {/* Top Navbar */}
      <header className="sticky top-0 z-50 bg-black/40 backdrop-blur-xl border-b border-white/5 px-6 py-4 flex items-center justify-between">
        <Link
          to="/"
          className="flex items-center gap-3 text-2xl font-bold tracking-wider text-accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-primary"
          aria-label="AccessAI logo, go to home"
          onClick={() => engine.haptic.trigger('buttonPress')}
        >
          <img src="/logo-square.svg" alt="" className="w-8 h-8 rounded-md" aria-hidden="true" />
          AccessAI
        </Link>

        {user && (
          <>
            <nav
              role="navigation"
              aria-label="Main navigation"
              className="hidden md:flex items-center gap-6"
            >
              <NavLink
                to="/chat"
                className={({ isActive }) =>
                  `flex items-center gap-2 font-bold px-3 py-2 rounded-md transition-all ${
                    isActive
                      ? 'text-accent-primary border-b-2 border-accent-primary'
                      : 'text-text-secondary hover:text-white'
                  }`
                }
                title="Chat (Alt+1)"
                aria-current={location.pathname.startsWith('/chat') ? 'page' : undefined}
                onClick={() => engine.haptic.trigger('buttonPress')}
              >
                <MessageSquare size={18} /> Chat
              </NavLink>

              <NavLink
                to="/events"
                className={({ isActive }) =>
                  `flex items-center gap-2 font-bold px-3 py-2 rounded-md transition-all ${
                    isActive
                      ? 'text-accent-primary border-b-2 border-accent-primary'
                      : 'text-text-secondary hover:text-white'
                  }`
                }
                title="Events (Alt+2)"
                aria-current={location.pathname.startsWith('/events') ? 'page' : undefined}
                onClick={() => engine.haptic.trigger('buttonPress')}
              >
                <Calendar size={18} /> Events
              </NavLink>

              <NavLink
                to="/groups"
                className={({ isActive }) =>
                  `flex items-center gap-2 font-bold px-3 py-2 rounded-md transition-all ${
                    isActive
                      ? 'text-accent-primary border-b-2 border-accent-primary'
                      : 'text-text-secondary hover:text-white'
                  }`
                }
                title="Groups (Alt+3)"
                aria-current={location.pathname.startsWith('/groups') ? 'page' : undefined}
                onClick={() => engine.haptic.trigger('buttonPress')}
              >
                <Users size={18} /> Groups
              </NavLink>

              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  `flex items-center gap-2 font-bold px-3 py-2 rounded-md transition-all ${
                    isActive
                      ? 'text-accent-primary border-b-2 border-accent-primary'
                      : 'text-text-secondary hover:text-white'
                  }`
                }
                title="Settings (Alt+4)"
                aria-current={location.pathname.startsWith('/settings') ? 'page' : undefined}
                onClick={() => engine.haptic.trigger('buttonPress')}
              >
                <SettingsIcon size={18} /> Settings
              </NavLink>
            </nav>

            <div className="flex items-center gap-3">
              {/* Accessibility Quick Panel Toggle */}
              <button
                onClick={() => {
                  engine.haptic.trigger('buttonPress');
                  setPanelOpen(true);
                }}
                className="p-2 bg-neutral-850 hover:bg-neutral-800 border border-neutral-750 text-accent-primary rounded-full touch-target transition-all"
                title="Accessibility Panel (Alt+A)"
                aria-label="Open Accessibility Panel Settings"
              >
                <Accessibility size={20} />
              </button>

              <div className="flex items-center gap-2 pl-2 border-l border-neutral-800">
                <span className="hidden sm:inline text-sm font-semibold text-text-secondary">
                  {user.name}
                </span>
                <button
                  onClick={handleLogout}
                  className="p-2 text-text-secondary hover:text-red-400 rounded-full touch-target transition-all"
                  aria-label="Logout"
                >
                  <LogOut size={20} />
                </button>
              </div>
            </div>
          </>
        )}
      </header>

      {/* Main Content Area */}
      <main
        id="main-content"
        role="main"
        className="flex-1 flex flex-col p-6 max-w-7xl w-full mx-auto outline-none"
      >
        {children}
      </main>

      {/* Footer */}
      <footer className="hidden md:block bg-bg-primary border-t border-neutral-900 py-6 text-center text-xs text-text-secondary">
        <p>
          &copy; {new Date().getFullYear()} AccessAI. Built accessibility-first for empowering every
          ability.
        </p>
      </footer>

      {/* Mobile Bottom Navigation */}
      {user && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 bg-black/40 backdrop-blur-xl border-t border-white/5 flex items-center justify-around z-40 pb-safe shadow-[0_-8px_32px_rgba(0,0,0,0.5)]"
          aria-label="Mobile navigation"
        >
          <NavLink
            to="/chat"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 p-3 transition-all ${
                isActive ? 'text-accent-primary' : 'text-text-secondary hover:text-white'
              }`
            }
            onClick={() => engine.haptic.trigger('buttonPress')}
          >
            <MessageSquare size={20} />
            <span className="text-[10px] font-medium">Chat</span>
          </NavLink>

          <NavLink
            to="/events"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 p-3 transition-all ${
                isActive ? 'text-accent-primary' : 'text-text-secondary hover:text-white'
              }`
            }
            onClick={() => engine.haptic.trigger('buttonPress')}
          >
            <Calendar size={20} />
            <span className="text-[10px] font-medium">Events</span>
          </NavLink>

          <NavLink
            to="/groups"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 p-3 transition-all ${
                isActive ? 'text-accent-primary' : 'text-text-secondary hover:text-white'
              }`
            }
            onClick={() => engine.haptic.trigger('buttonPress')}
          >
            <Users size={20} />
            <span className="text-[10px] font-medium">Groups</span>
          </NavLink>

          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 p-3 transition-all ${
                isActive ? 'text-accent-primary' : 'text-text-secondary hover:text-white'
              }`
            }
            onClick={() => engine.haptic.trigger('buttonPress')}
          >
            <SettingsIcon size={20} />
            <span className="text-[10px] font-medium">Settings</span>
          </NavLink>
        </nav>
      )}

      {/* Side Settings Drawer */}
      <AccessibilityPanel isOpen={panelOpen} onClose={() => setPanelOpen(false)} />
    </div>
  );
};

export default Layout;
