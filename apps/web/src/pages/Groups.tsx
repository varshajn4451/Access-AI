import React, { useState } from 'react';
import { useGroupStore } from '../stores/groupStore';
import { useSocket } from '../hooks/useSocket';
import { useAccessibility } from '../hooks/useAccessibility';
import GroupList from '../components/groups/GroupList';
import MessageThread from '../components/groups/MessageThread';
import MessageComposer from '../components/groups/MessageComposer';
import GroupSettings from '../components/groups/GroupSettings';
import { Settings } from 'lucide-react';

export const Groups: React.FC = () => {
  const { activeGroupId, groups } = useGroupStore();
  const { engine } = useAccessibility();
  
  // Initialize WebSocket connections
  const { sendMessage: emitSocketMessage, sendTyping: emitSocketTyping } = useSocket();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const activeGroup = groups.find((g) => g.id === activeGroupId);

  const handleSendMessage = (content: string) => {
    if (!activeGroupId) return;
    // Emit through live websocket connection
    emitSocketMessage(activeGroupId, content);
  };

  const handleTypingStatus = (isTyping: boolean) => {
    if (!activeGroupId) return;
    emitSocketTyping(activeGroupId, isTyping);
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 h-[calc(100vh-140px)] w-full">
      {/* Channels Sidebar List */}
      <GroupList />

      {/* Main chat window */}
      <div className="flex-1 flex flex-col justify-between bg-bg-secondary border border-neutral-850 p-4 rounded-xl h-full overflow-hidden">
        {activeGroupId && activeGroup ? (
          <>
            {/* Header info */}
            <div className="flex justify-between items-center pb-3 border-b border-neutral-850 mb-4">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  #{activeGroup.name}
                </h2>
                {activeGroup.description && (
                  <p className="text-xs text-text-secondary leading-relaxed mt-0.5">
                    {activeGroup.description}
                  </p>
                )}
              </div>
              <button
                onClick={() => {
                  engine.haptic.trigger('buttonPress');
                  setSettingsOpen((prev) => !prev);
                }}
                aria-label={`Toggle channel settings for ${activeGroup.name}`}
                className={`p-2 rounded-full border touch-target transition-all ${
                  settingsOpen
                    ? 'bg-accent-secondary border-accent-secondary text-black'
                    : 'bg-neutral-900 border-neutral-800 text-text-secondary hover:text-white'
                }`}
              >
                <Settings size={18} />
              </button>
            </div>

            {/* Message Thread */}
            <div className="flex-1 overflow-hidden">
              <MessageThread />
            </div>

            {/* Composer */}
            <MessageComposer
              onSend={handleSendMessage}
              onTyping={handleTypingStatus}
              groupName={activeGroup.name}
            />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-text-secondary text-sm">
            Select a channel from the left sidebar to start chatting.
          </div>
        )}
      </div>

      {/* Side Settings Drawer (Split Pane) */}
      {activeGroupId && settingsOpen && (
        <div className="w-full md:w-80 flex-shrink-0 animate-fade-in">
          <GroupSettings />
        </div>
      )}
    </div>
  );
};

export default Groups;
