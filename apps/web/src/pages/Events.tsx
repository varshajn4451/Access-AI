import React from 'react';
import EventDiscovery from '../components/events/EventDiscovery';
import NotificationCenter from '../components/events/NotificationCenter';

export const Events: React.FC = () => {
  return (
    <div className="flex flex-col lg:flex-row gap-6 w-full items-start">
      {/* Search Grid */}
      <div className="flex-1 space-y-4 w-full">
        <h1 className="text-3xl font-extrabold tracking-tight text-white">Event Manager</h1>
        <p className="text-sm text-text-secondary">Search, book and manage accessibility-friendly tech summits and hackathons.</p>
        <EventDiscovery />
      </div>

      {/* Notifications Sidebar */}
      <div className="w-full lg:w-80 flex-shrink-0">
        <NotificationCenter />
      </div>
    </div>
  );
};

export default Events;
