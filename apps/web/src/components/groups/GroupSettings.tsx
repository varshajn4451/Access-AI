import React, { useState, useEffect } from 'react';
import { useGroupStore } from '../../stores/groupStore';
import { useAuthStore } from '../../stores/authStore';
import { useAccessibility } from '../../hooks/useAccessibility';
import { api } from '../../services/api';
import { Button } from '../common/Button';
import { Settings, UserPlus, Vibrate, LogOut } from 'lucide-react';

export const GroupSettings = () => {
  const { activeGroupId, groups, fetchGroups } = useGroupStore();
  const { user } = useAuthStore();
  const { engine } = useAccessibility();

  const [addEmail, setAddEmail] = useState('');
  const [vibrationText, setVibrationText] = useState('100,50,100');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const group = groups.find((g) => g.id === activeGroupId);

  useEffect(() => {
    if (group && group.vibrationPattern) {
      // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/rules-of-hooks
      setTimeout(() => setVibrationText(group.vibrationPattern.join(',')), 0);
    }
  }, [group?.id]);

  if (!group || !user) return null;

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    engine.haptic.trigger('buttonPress');

    if (!addEmail.trim()) return;

    try {
      await api.post(`/api/groups/${activeGroupId}/members`, {
        email: addEmail.trim().toLowerCase(),
      });
      setSuccessMsg(`User added successfully to ${group.name}.`);
      engine.screenReader.announce('User added to group.');
      setAddEmail('');
      fetchGroups();
    } catch (err: any) {
      engine.haptic.trigger('error');
      setErrorMsg(err.error || 'Failed to add user to group.');
    }
  };

  const handleUpdateVibration = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    engine.haptic.trigger('buttonPress');

    const pattern = vibrationText
      .split(',')
      .map((x) => parseInt(x.trim()))
      .filter((x) => !isNaN(x));

    if (pattern.length === 0) {
      setErrorMsg('Vibration pattern must be numbers separated by commas.');
      return;
    }

    try {
      await api.patch(`/api/groups/${activeGroupId}`, { vibrationPattern: pattern });
      setSuccessMsg('Vibration pattern updated.');
      engine.screenReader.announce('Group vibration pattern updated.');
      engine.haptic.triggerCustom(pattern);
      fetchGroups();
    } catch (err: any) {
      engine.haptic.trigger('error');
      setErrorMsg(err.error || 'Failed to update vibration pattern.');
    }
  };

  const handleLeaveGroup = async () => {
    engine.haptic.trigger('buttonPress');
    try {
      await api.delete(`/api/groups/${activeGroupId}/members/${user.id}`);
      engine.screenReader.announce(`You left the group ${group.name}.`);
      useGroupStore.getState().switchGroup(null);
      fetchGroups();
    } catch (err: any) {
      engine.haptic.trigger('error');
      setErrorMsg(err.error || 'Failed to leave group.');
    }
  };

  const handlePreviewVibration = () => {
    const pattern = vibrationText
      .split(',')
      .map((x) => parseInt(x.trim()))
      .filter((x) => !isNaN(x));
    engine.haptic.triggerCustom(pattern);
  };

  return (
    <div className="bg-bg-secondary border border-neutral-850 p-6 rounded-xl space-y-6">
      <div className="flex items-center gap-2 pb-2 border-b border-neutral-850">
        <Settings size={20} className="text-accent-secondary" />
        <h3 className="text-lg font-bold text-white">Channel Settings</h3>
      </div>

      {/* Leave group button */}
      <div className="flex justify-between items-center bg-black/40 border border-neutral-900 p-4 rounded-lg">
        <div>
          <span className="text-sm font-semibold text-white block">Leave Channel</span>
          <span className="text-xs text-text-secondary">
            You will stop receiving chats and vibrations.
          </span>
        </div>
        <Button variant="danger" onClick={handleLeaveGroup} className="flex items-center gap-2">
          <LogOut size={16} /> Leave
        </Button>
      </div>

      {/* Add member form */}
      <form onSubmit={handleAddMember} className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <UserPlus size={16} className="text-accent-primary" />
          <span>Add Member by Email</span>
        </div>
        <div className="flex gap-2">
          <input
            type="email"
            placeholder="Enter user's email..."
            value={addEmail}
            onChange={(e) => setAddEmail(e.target.value)}
            className="flex-1 min-h-[48px] px-4 rounded-lg bg-black border border-neutral-800 text-white placeholder-neutral-500 focus:outline-none focus:border-accent-primary text-sm"
            aria-label="Add user email input"
            required
          />
          <Button variant="secondary" type="submit">
            Add
          </Button>
        </div>
      </form>

      {/* Custom Vibration pattern configuration */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Vibrate size={16} className="text-accent-secondary" />
          <span>Custom Haptic Alert Pattern</span>
        </div>
        <p className="text-xs text-text-secondary">
          Define vibration bursts in milliseconds (e.g. 100, 50, 100). Commas separate delay and
          vibration timings.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="100,50,100"
            value={vibrationText}
            onChange={(e) => setVibrationText(e.target.value)}
            className="flex-1 min-h-[48px] px-4 rounded-lg bg-black border border-neutral-800 text-white placeholder-neutral-500 focus:outline-none focus:border-accent-secondary text-sm"
            aria-label="Custom Vibration pattern"
          />
          <Button variant="secondary" onClick={handlePreviewVibration}>
            Preview
          </Button>
          <Button variant="primary" onClick={handleUpdateVibration}>
            Save
          </Button>
        </div>
      </div>

      {/* Error/Success Feedbacks */}
      {successMsg && (
        <div className="p-3 bg-accent-primary/10 border border-accent-primary/20 rounded text-xs text-accent-primary font-bold">
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 bg-red-950/20 border border-red-900/30 rounded text-xs text-red-400 font-bold">
          {errorMsg}
        </div>
      )}

      {/* Member list */}
      <div className="space-y-3 pt-2">
        <span className="text-sm font-semibold text-white block">
          Members List ({group.members?.length})
        </span>
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {group.members?.map((m) => (
            <div
              key={m.userId}
              className="flex justify-between items-center py-2 px-3 bg-neutral-950 border border-neutral-900 rounded-lg text-xs"
            >
              <div>
                <span className="font-bold text-white block">
                  {(m as any).user?.name || m.name || 'Someone'}
                </span>
                <span className="text-text-secondary">{(m as any).user?.email || 'No email'}</span>
              </div>
              <span className="uppercase text-[9px] font-extrabold text-accent-secondary bg-accent-secondary/15 border border-accent-secondary/25 px-2 py-0.5 rounded">
                {m.role}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default GroupSettings;
