import React from 'react';
import { Group } from '@accessai/shared';

interface GroupCardProps {
  group: Group;
  isActive: boolean;
  unreadCount?: number;
  onClick: () => void;
}

export const GroupCard = ({
  group,
  isActive,
  unreadCount = 0,
  onClick,
}: GroupCardProps) => {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`${group.name}, ${unreadCount > 0 ? `${unreadCount} unread messages` : 'no unread messages'}`}
      aria-pressed={isActive}
      className={`p-4 rounded-xl border cursor-pointer transition-all flex items-center justify-between touch-target ${
        isActive
          ? 'border-accent-primary bg-bg-secondary text-white'
          : 'border-neutral-800 hover:border-neutral-700 bg-black text-text-secondary'
      }`}
    >
      <div className="min-w-0 flex-1 pr-3">
        <h4 className="font-bold text-white text-base truncate">{group.name}</h4>
        {group.description && (
          <p className="text-xs text-text-secondary mt-1 truncate">{group.description}</p>
        )}
      </div>
      {unreadCount > 0 && (
        <span className="bg-accent-primary text-black font-extrabold text-xs px-2.5 py-0.5 rounded-full animate-pulse flex-shrink-0">
          {unreadCount}
        </span>
      )}
    </div>
  );
};

export default GroupCard;
