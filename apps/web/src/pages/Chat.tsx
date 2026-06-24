import React, { useEffect } from 'react';
import ChatWindow from '../components/chat/ChatWindow';
import { useChatStore } from '../stores/chatStore';
import { useAccessibility } from '../hooks/useAccessibility';

export const Chat: React.FC = () => {
  const { createConversation, activeConversationId, messages } = useChatStore();
  const { engine } = useAccessibility();

  useEffect(() => {
    // Command: "new conversation"
    engine.voice.registerCommand('new conversation', () => {
      createConversation();
    });

    // Command: "clear"
    engine.voice.registerCommand('clear', () => {
      window.dispatchEvent(new CustomEvent('clear-chat-input'));
    });

    // Command: "read last message"
    engine.voice.registerCommand('read last message', () => {
      if (activeConversationId) {
        const list = messages[activeConversationId] || [];
        const lastAI = [...list].reverse().find(m => m.role === 'assistant');
        if (lastAI) {
          engine.voice.speak(lastAI.content);
        } else {
          engine.voice.speak("No messages from AccessAI yet.");
        }
      }
    });

    return () => {
      // Clean up by clearing from commands map
      engine.voice.commands.delete('new conversation');
      engine.voice.commands.delete('clear');
      engine.voice.commands.delete('read last message');
    };
  }, [activeConversationId, messages, createConversation, engine]);

  return (
    <div className="flex flex-col gap-4 w-full h-full">
      <h1 className="text-3xl font-extrabold tracking-tight text-white sr-only">AI Chat Assistant</h1>
      <ChatWindow />
    </div>
  );
};

export default Chat;
