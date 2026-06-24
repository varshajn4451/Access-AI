import React, { useState, useEffect } from 'react';
import { useGroupStore } from '../../stores/groupStore';
import { useAccessibility } from '../../hooks/useAccessibility';
import { Plus, Users, MessageSquare } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';

export const GroupList: React.FC = () => {
  const { groups, activeGroupId, unreadCounts, fetchGroups, createGroup, switchGroup } = useGroupStore();
  const { engine } = useAccessibility();

  const [createOpen, setCreateOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');

  // Load groups on mount
  useEffect(() => {
    fetchGroups();
  }, []);

  // Dynamic voice commands for group switches and creation
  useEffect(() => {
    if (groups.length === 0) return;

    groups.forEach((g) => {
      const switchKey = `switch to ${g.name.toLowerCase()}`;
      const openKey = `open ${g.name.toLowerCase()}`;

      engine.voice.registerCommand(switchKey, () => {
        switchGroup(g.id);
        engine.screenReader.announce(`Switched to group ${g.name}`);
      });

      engine.voice.registerCommand(openKey, () => {
        switchGroup(g.id);
        engine.screenReader.announce(`Opened group ${g.name}`);
      });
    });

    // Register: "create group named [name]" command
    engine.voice.registerCommand('create group named ', (spokenText?: string) => {
      if (spokenText) {
        const idx = spokenText.toLowerCase().indexOf('create group named ');
        if (idx !== -1) {
          const name = spokenText.substring(idx + 19).trim();
          setNewGroupName(name);
          setCreateOpen(true);
          engine.screenReader.announce(`Opening group creation dialog for channel name: ${name}`);
        }
      }
    });

    return () => {
      groups.forEach((g) => {
        engine.voice.commands.delete(`switch to ${g.name.toLowerCase()}`);
        engine.voice.commands.delete(`open ${g.name.toLowerCase()}`);
      });
      engine.voice.commands.delete('create group named ');
    };
  }, [groups]);

  const handleSelectGroup = (id: string) => {
    engine.haptic.trigger('buttonPress');
    switchGroup(id);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    try {
      await createGroup(newGroupName, newGroupDesc);
      engine.haptic.trigger('success');
      engine.screenReader.announce(`Group ${newGroupName} successfully created.`);
      setCreateOpen(false);
      setNewGroupName('');
      setNewGroupDesc('');
      fetchGroups(); // reload
    } catch {
      engine.haptic.trigger('error');
      engine.screenReader.announce('Failed to create group. Please try again.', 'assertive');
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full md:w-64 bg-bg-secondary border border-neutral-850 p-4 rounded-xl h-[calc(100vh-140px)] overflow-y-auto">
      <div className="flex justify-between items-center pb-2 border-b border-neutral-850">
        <h2 className="font-bold text-white text-lg flex items-center gap-2">
          <Users size={18} className="text-accent-secondary" /> Channels
        </h2>
        <button
          onClick={() => {
            engine.haptic.trigger('buttonPress');
            setCreateOpen(true);
          }}
          aria-label="Create a new messaging group"
          className="p-2 bg-accent-secondary text-black hover:bg-sky-400 rounded-lg flex items-center justify-center transition-all touch-target"
        >
          <Plus size={18} />
        </button>
      </div>

      <nav
        role="navigation"
        aria-label="Your groups"
        className="flex-1 space-y-2 py-1"
      >
        {groups.length === 0 ? (
          <p className="text-sm text-text-secondary text-center py-8">No channels joined.</p>
        ) : (
          groups.map((g) => {
            const isActive = g.id === activeGroupId;
            const unreads = unreadCounts[g.id] || 0;
            
            const label = `${g.name}, ${unreads > 0 ? `${unreads} unread messages` : 'no unread messages'}. Button.`;

            return (
              <button
                key={g.id}
                role="button"
                onClick={() => handleSelectGroup(g.id)}
                aria-label={label}
                aria-pressed={isActive}
                className={`w-full text-left p-3 rounded-lg border transition-all flex items-start justify-between gap-2.5 touch-target ${
                  isActive
                    ? 'border-accent-secondary bg-black'
                    : 'border-neutral-900 bg-neutral-950 text-text-secondary hover:border-neutral-850'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MessageSquare size={16} className="text-accent-primary flex-shrink-0 mt-0.5" />
                  <div className="font-bold text-sm text-white truncate">{g.name}</div>
                </div>

                {unreads > 0 && (
                  <span className="bg-accent-primary text-black font-extrabold text-xs px-2 py-0.5 rounded-full flex-shrink-0 animate-pulse">
                    {unreads}
                  </span>
                )}
              </button>
            );
          })
        )}
      </nav>

      {/* Creation Modal Dialogue */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create New Group Channel">
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <Input
            label="Channel Name"
            placeholder="e.g. Accessibility Hackathon"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            required
          />
          <Input
            label="Channel Description (Optional)"
            placeholder="e.g. Collaborating on switch interfaces"
            value={newGroupDesc}
            onChange={(e) => setNewGroupDesc(e.target.value)}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" size="lg">
              Create Channel
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default GroupList;
