import React, { useState, useEffect } from 'react';
import { useEventStore } from '../../stores/eventStore';
import { useAccessibility } from '../../hooks/useAccessibility';
import { EventCard } from './EventCard';
import { BookingFlow } from './BookingFlow';
import { Search } from 'lucide-react';
import { Event } from '@accessai/shared';

export const EventDiscovery: React.FC = () => {
  const { events, bookings, searchQuery, setSearchQuery, fetchEvents, bookEvent, fetchBookings, cancelBooking } = useEventStore();
  const { engine } = useAccessibility();
  
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'booked'>('all');

  // Load initial events and bookings list on mount
  useEffect(() => {
    fetchEvents('');
    fetchBookings();
  }, []);

  // Sync searches on query input changes
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchQuery(val);
    fetchEvents(val);
  };

  // Register Event voice commands
  useEffect(() => {
    // 1. "what events are happening today"
    engine.voice.registerCommand('what events are happening today', () => {
      const today = new Date().toISOString().split('T')[0];
      setSearchQuery('');
      fetchEvents(today);
      engine.screenReader.announce('Showing events for today.');
    });

    // 2. "what events are happening tomorrow"
    engine.voice.registerCommand('what events are happening tomorrow', () => {
      const tomorrowDate = new Date();
      tomorrowDate.setDate(tomorrowDate.getDate() + 1);
      const tomorrow = tomorrowDate.toISOString().split('T')[0];
      setSearchQuery('');
      fetchEvents(tomorrow);
      engine.screenReader.announce('Showing events for tomorrow.');
    });

    // 3. "show my bookings"
    engine.voice.registerCommand('show my bookings', () => {
      setActiveTab('booked');
      engine.screenReader.announce('Showing your booked events.');
    });

    // 4. "search for [query]"
    engine.voice.registerCommand('search for ', (spokenText?: string) => {
      if (spokenText) {
        const idx = spokenText.toLowerCase().indexOf('search for ');
        if (idx !== -1) {
          const query = spokenText.substring(idx + 11).trim();
          setSearchQuery(query);
          fetchEvents(query);
          engine.screenReader.announce(`Searching events for: ${query}`);
        }
      }
    });
    
    return () => {
      engine.voice.commands.delete('what events are happening today');
      engine.voice.commands.delete('what events are happening tomorrow');
      engine.voice.commands.delete('show my bookings');
      engine.voice.commands.delete('search for ');
    };
  }, []);

  // Extra voice commands for matching dynamic event names
  useEffect(() => {
    if (events.length === 0) return;

    events.forEach((ev) => {
      const commandKey = `book ${ev.title.toLowerCase()}`;
      engine.voice.registerCommand(commandKey, () => {
        setSelectedEvent(ev);
        engine.screenReader.announce(`Opening booking flow for ${ev.title}`);
      });
    });

    return () => {
      events.forEach((ev) => {
        engine.voice.commands.delete(`book ${ev.title.toLowerCase()}`);
      });
    };
  }, [events]);

  const handleBookingConfirm = async (reminderSettings: any) => {
    if (!selectedEvent) return;
    await bookEvent(selectedEvent.id, reminderSettings);
    // Reload bookings list
    fetchBookings();
  };

  const handleCancelBooking = async (event: Event) => {
    const booking = bookings.find((b) => b.eventId === event.id);
    if (!booking) return;

    engine.haptic.trigger('buttonPress');
    try {
      await cancelBooking(booking.id);
      engine.screenReader.announce(`Cancelled booking for ${event.title}`);
    } catch {
      engine.haptic.trigger('error');
    }
  };

  const getIsBooked = (eventId: string) => {
    return bookings.some((b) => b.eventId === eventId);
  };

  const renderedEvents = activeTab === 'all'
    ? events
    : events.filter(e => getIsBooked(e.id));

  return (
    <div className="space-y-6 w-full">
      {/* Search and Tabs */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-bg-secondary p-4 rounded-xl border border-neutral-850">
        
        {/* Search Field */}
        <div className="relative w-full sm:max-w-md">
          <label htmlFor="event-search-input" className="sr-only">
            Search events by name or date
          </label>
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-secondary">
            <Search size={18} />
          </div>
          <input
            id="event-search-input"
            type="text"
            placeholder="Search events by name or date..."
            value={searchQuery}
            onChange={handleSearchChange}
            className="w-full min-h-[48px] pl-10 pr-4 rounded-lg bg-black border border-neutral-800 text-white placeholder-neutral-500 focus:outline-none focus:border-accent-secondary text-sm"
          />
        </div>

        {/* Filters Segment Tab */}
        <div className="flex bg-black p-1 border border-neutral-850 rounded-lg w-full sm:w-auto" role="tablist" aria-label="Event filtering tabs">
          <button
            role="tab"
            aria-selected={activeTab === 'all'}
            aria-controls="event-results-panel"
            onClick={() => {
              engine.haptic.trigger('buttonPress');
              setActiveTab('all');
            }}
            className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-bold uppercase rounded-md transition-all touch-target ${
              activeTab === 'all' ? 'bg-accent-secondary text-black' : 'text-text-secondary hover:text-white'
            }`}
          >
            All Events
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'booked'}
            aria-controls="event-results-panel"
            onClick={() => {
              engine.haptic.trigger('buttonPress');
              setActiveTab('booked');
            }}
            className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-bold uppercase rounded-md transition-all touch-target ${
              activeTab === 'booked' ? 'bg-accent-secondary text-black' : 'text-text-secondary hover:text-white'
            }`}
          >
            My Bookings ({bookings.length})
          </button>
        </div>

      </div>

      {/* Grid Results */}
      <div
        id="event-results-panel"
        role="region"
        aria-live="polite"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        {renderedEvents.length === 0 ? (
          <div className="col-span-full text-center py-12 text-text-secondary text-sm bg-bg-secondary rounded-xl border border-neutral-850">
            No events found matching your search. Try adjusting criteria or check by voice command!
          </div>
        ) : (
          renderedEvents.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              isBooked={getIsBooked(ev.id)}
              onBook={() => setSelectedEvent(ev)}
              onCancel={() => handleCancelBooking(ev)}
            />
          ))
        )}
      </div>

      {/* Booking flow overlay modal */}
      {selectedEvent && (
        <BookingFlow
          isOpen={!!selectedEvent}
          onClose={() => setSelectedEvent(null)}
          event={selectedEvent}
          onConfirmBooking={handleBookingConfirm}
        />
      )}
    </div>
  );
};

export default EventDiscovery;
