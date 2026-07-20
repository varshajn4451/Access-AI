import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useAccessibility } from '../hooks/useAccessibility';
import {
  MessageSquare,
  Calendar,
  Users,
  Keyboard,
  Mic,
  Sparkles,
  ArrowRight,
  Volume2,
  Vibrate,
} from 'lucide-react';

export const Home: React.FC = () => {
  const { user } = useAuthStore();
  const { engine, isDeaf, isBlind, isMotorImpaired } = useAccessibility();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      engine.screenReader.announce(
        `Welcome back to Access A I, ${user.name}. You are on the main dashboard console.`,
        'polite'
      );
    }
  }, [user]);

  if (!user) return null;

  const navigateTo = (path: string) => {
    engine.haptic.trigger(engine.haptic.patterns.buttonPress);
    navigate(path);
  };

  return (
    <div className="space-y-8 w-full max-w-5xl mx-auto px-4 py-6" id="main-content">
      {/* Welcome Header */}
      <div className="bg-gradient-to-r from-neutral-950 to-neutral-900 border border-neutral-850 p-8 rounded-2xl relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="absolute top-0 right-0 w-80 h-80 bg-accent-primary/5 rounded-full blur-3xl pointer-events-none" />
        <div className="space-y-3 z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-accent-primary/10 text-accent-primary border border-accent-primary/20">
            <Sparkles size={12} /> Active Access Console
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">
            Welcome, {user.name}!
          </h1>
          <p className="text-sm text-text-secondary max-w-xl">
            AccessAI has customized your environment to provide optimal digital accessibility.
            Select a console module below to begin.
          </p>
        </div>

        {/* Active Profile Info */}
        <div className="bg-black/60 border border-neutral-800 p-4 rounded-xl space-y-3 w-full md:w-auto min-w-[240px] z-10">
          <div className="text-xs font-bold text-text-secondary uppercase tracking-widest pb-1 border-b border-neutral-900">
            Current Accessibility Profile
          </div>
          <div className="flex flex-wrap gap-2">
            {isDeaf && (
              <span className="flex items-center gap-1 text-[10px] font-extrabold text-accent-primary bg-accent-primary/15 border border-accent-primary/25 px-2 py-1 rounded-full uppercase">
                <Vibrate size={10} /> Deaf Adapted
              </span>
            )}
            {isBlind && (
              <span className="flex items-center gap-1 text-[10px] font-extrabold text-accent-secondary bg-accent-secondary/15 border border-accent-secondary/25 px-2 py-1 rounded-full uppercase">
                <Volume2 size={10} /> Blind Adapted
              </span>
            )}
            {isMotorImpaired && (
              <span className="flex items-center gap-1 text-[10px] font-extrabold text-accent-primary bg-accent-primary/15 border border-accent-primary/25 px-2 py-1 rounded-full uppercase">
                <Mic size={10} /> Hands-Free Control
              </span>
            )}
            {!isDeaf && !isBlind && !isMotorImpaired && (
              <span className="flex items-center gap-1 text-[10px] font-extrabold text-text-secondary bg-neutral-900 border border-neutral-800 px-2 py-1 rounded-full uppercase">
                Standard Profile
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Apps Navigation */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Chat Module */}
        <button
          onClick={() => navigateTo('/chat')}
          className="bg-bg-secondary border border-neutral-850 hover:border-accent-primary p-6 rounded-2xl text-left transition-all duration-300 group relative flex flex-col justify-between h-full w-full"
          aria-label="Access A I chat panel"
        >
          <div className="space-y-4">
            <div className="p-3 bg-accent-primary/15 text-accent-primary w-fit rounded-xl border border-accent-primary/25">
              <MessageSquare size={24} />
            </div>
            <h2 className="text-xl font-bold text-white group-hover:text-accent-primary transition-colors">
              Adaptive AI Assistant
            </h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              Experience conversational support automatically tuned to respond appropriately to your
              configuration.
            </p>
          </div>
          <span className="text-xs font-bold text-accent-primary flex items-center gap-1 mt-4">
            Open Chat{' '}
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </span>
        </button>

        {/* Events Module */}
        <button
          onClick={() => navigateTo('/events')}
          className="bg-bg-secondary border border-neutral-850 hover:border-accent-secondary p-6 rounded-2xl text-left transition-all duration-300 group relative flex flex-col justify-between h-full w-full"
          aria-label="Access A I events booking"
        >
          <div className="space-y-4">
            <div className="p-3 bg-accent-secondary/15 text-accent-secondary w-fit rounded-xl border border-accent-secondary/25">
              <Calendar size={24} />
            </div>
            <h2 className="text-xl font-bold text-white group-hover:text-accent-secondary transition-colors">
              Inclusive Events Hub
            </h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              Discover and book community events filtered by accessibility features. Set custom
              smart reminders.
            </p>
          </div>
          <span className="text-xs font-bold text-accent-secondary flex items-center gap-1 mt-4">
            Browse Events{' '}
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </span>
        </button>

        {/* Groups Module */}
        <button
          onClick={() => navigateTo('/groups')}
          className="bg-bg-secondary border border-neutral-850 hover:border-accent-primary p-6 rounded-2xl text-left transition-all duration-300 group relative flex flex-col justify-between h-full w-full"
          aria-label="Access A I group messaging"
        >
          <div className="space-y-4">
            <div className="p-3 bg-accent-primary/15 text-accent-primary w-fit rounded-xl border border-accent-primary/25">
              <Users size={24} />
            </div>
            <h2 className="text-xl font-bold text-white group-hover:text-accent-primary transition-colors">
              Interactive Group Channels
            </h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              Chat with friends and teammates. Support includes unique haptic pulse patterns per
              group.
            </p>
          </div>
          <span className="text-xs font-bold text-accent-primary flex items-center gap-1 mt-4">
            Open Channels{' '}
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </span>
        </button>
      </div>

      {/* Shortcuts and Speech Controls cheat sheet */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
        {/* Keyboard Hotkeys */}
        <div className="bg-bg-secondary border border-neutral-850 p-6 rounded-xl space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2 pb-2 border-b border-neutral-900">
            <Keyboard size={18} className="text-accent-primary" /> Global Keyboard Shortcuts
          </h3>
          <div className="space-y-3">
            {[
              { keys: 'Alt + 1', desc: 'Navigate to Dashboard Console' },
              { keys: 'Alt + 2', desc: 'Navigate to AI Assistant' },
              { keys: 'Alt + 3', desc: 'Navigate to Events Discovery' },
              { keys: 'Alt + 4', desc: 'Navigate to Group Channels' },
              { keys: 'Alt + S', desc: 'Open System Settings' },
              { keys: 'Alt + R', desc: 'Narrate active page text out loud' },
              { keys: 'Escape', desc: 'Stop active text narration / microphone' },
            ].map((shortcut) => (
              <div key={shortcut.keys} className="flex justify-between items-center text-xs">
                <span className="text-text-secondary font-medium">{shortcut.desc}</span>
                <kbd className="bg-black border border-neutral-800 px-2 py-1 rounded text-white font-bold text-[10px] tracking-wide">
                  {shortcut.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>

        {/* Voice Commands */}
        <div className="bg-bg-secondary border border-neutral-850 p-6 rounded-xl space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2 pb-2 border-b border-neutral-900">
            <Mic size={18} className="text-accent-secondary" /> Voice Navigation Commands
          </h3>
          <p className="text-xs text-text-secondary leading-relaxed">
            If hands-free control is active, you can trigger navigation using voice recognition
            command sequences:
          </p>
          <div className="grid grid-cols-1 gap-2.5">
            {[
              {
                phrase: '"Go to chat"',
                desc: 'Navigate immediately to chatbot conversation window.',
              },
              { phrase: '"Go to events"', desc: 'Open event listing search dashboard.' },
              { phrase: '"Go to groups"', desc: 'Switch interface over to group channels.' },
              { phrase: '"Go to settings"', desc: 'Open system settings control console.' },
              { phrase: '"Read page"', desc: 'Narration engine reads main content block content.' },
              { phrase: '"Go back"', desc: 'Returns browser to previous route location.' },
            ].map((cmd) => (
              <div key={cmd.phrase} className="flex flex-col gap-0.5 text-xs">
                <span className="font-bold text-accent-secondary">{cmd.phrase}</span>
                <span className="text-text-secondary text-[11px]">{cmd.desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
