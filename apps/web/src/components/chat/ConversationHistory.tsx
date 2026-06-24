import React from 'react';
import { useChatStore } from '../../stores/chatStore';
import { useAccessibility } from '../../hooks/useAccessibility';
import { Plus, MessageSquare } from 'lucide-react';

export const ConversationHistory: React.FC = () => {
  const { conversations, activeConversationId, createConversation, loadConversation, isLoading } = useChatStore();
  const { engine } = useAccessibility();

  const handleCreate = async () => {
    engine.haptic.trigger('buttonPress');
    try {
      await createConversation();
      engine.screenReader.announce('New conversation created.');
    } catch {
      engine.haptic.trigger('error');
    }
  };

  const handleSelect = (id: string) => {
    engine.haptic.trigger('buttonPress');
    loadConversation(id);
    engine.screenReader.announce('Conversation loaded.');
  };

  return (
    <div className="flex flex-col gap-4 w-full md:w-64 bg-bg-secondary border border-neutral-850 p-4 rounded-xl h-[calc(100vh-140px)] overflow-y-auto">
      <div className="flex justify-between items-center pb-2 border-b border-neutral-850">
        <h2 className="font-bold text-white text-lg">Conversations</h2>
        <button
          onClick={handleCreate}
          disabled={isLoading}
          aria-label="New conversation"
          className="p-2 bg-accent-primary text-black hover:bg-[#00e077] disabled:opacity-40 rounded-lg flex items-center justify-center transition-all touch-target"
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="flex-1 space-y-2 py-2" role="navigation" aria-label="Conversation history">
        {conversations.length === 0 ? (
          <p className="text-sm text-text-secondary text-center py-8">No chats started yet.</p>
        ) : (
          conversations.map((conv, idx) => {
            const isActive = conv.id === activeConversationId;
            const messagesList = conv.messages || [];
            const lastMsg = messagesList[messagesList.length - 1];
            const summary = lastMsg ? lastMsg.content.substring(0, 30) : 'Empty conversation';
            const displayTitle = conv.title || `Chat ${conversations.length - idx}`;
            const label = `Conversation: ${displayTitle}`;

            return (
              <button
                key={conv.id}
                onClick={() => handleSelect(conv.id)}
                aria-label={label}
                aria-current={isActive ? 'true' : undefined}
                className={`w-full text-left p-3 rounded-lg border transition-all flex items-start gap-2.5 touch-target ${
                  isActive
                    ? 'border-accent-primary bg-black'
                    : 'border-neutral-900 bg-neutral-950 text-text-secondary hover:border-neutral-800'
                }`}
              >
                <MessageSquare size={16} className="mt-0.5 text-accent-secondary" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white truncate">{displayTitle}</div>
                  <div className="text-xs text-text-secondary truncate">{summary}</div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ConversationHistory;
