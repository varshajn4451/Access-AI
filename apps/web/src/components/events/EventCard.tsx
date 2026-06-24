import React from 'react';
import { Event } from '@accessai/shared';
import { Button } from '../common/Button';
import { Calendar, MapPin, CheckCircle } from 'lucide-react';

interface EventCardProps {
  event: Event;
  isBooked: boolean;
  onBook: () => void;
  onCancel?: () => void;
}

export const EventCard: React.FC<EventCardProps> = ({ event, isBooked, onBook, onCancel }) => {
  const eventDate = new Date(event.datetime);
  const formattedDate = eventDate.toLocaleDateString([], {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Dynamic Accessible labels
  const articleLabel = `${event.title}, scheduled for ${formattedDate} at ${event.location || 'Online'}.`;
  const buttonLabel = isBooked
    ? `Cancel booking for ${event.title}`
    : `Book ${event.title} on ${eventDate.toLocaleDateString()}`;

  return (
    <article
      role="article"
      aria-label={articleLabel}
      className="bg-bg-secondary border border-neutral-850 p-6 rounded-xl flex flex-col justify-between gap-4 hover:border-accent-secondary transition-all"
    >
      <div className="space-y-2">
        <div className="flex justify-between items-start gap-2">
          <h3 className="text-xl font-bold text-white leading-tight">{event.title}</h3>
          {isBooked && (
            <span className="flex items-center gap-1 text-xs font-bold text-accent-primary bg-accent-primary/10 px-2.5 py-1 rounded-full border border-accent-primary/20">
              <CheckCircle size={12} /> Booked
            </span>
          )}
        </div>
        <p className="text-sm text-text-secondary line-clamp-3">{event.description}</p>
      </div>

      <div className="space-y-3">
        {/* Date and Location info */}
        <div className="space-y-1.5 text-xs text-text-secondary">
          <div className="flex items-center gap-2">
            <Calendar size={14} className="text-accent-secondary" />
            <time dateTime={eventDate.toISOString()}>{formattedDate}</time>
          </div>
          <div className="flex items-center gap-2">
            <MapPin size={14} className="text-accent-secondary" />
            <span>{event.location || 'Online / Virtual'}</span>
          </div>
        </div>

        {/* Accessibility Badges */}
        <div className="flex flex-wrap gap-1.5" aria-label="Accessibility Features Offered">
          {event.accessibilityFeatures.map((feat: string) => (
            <span
              key={feat}
              className="text-[10px] font-bold text-accent-secondary bg-accent-secondary/15 border border-accent-secondary/20 px-2 py-0.5 rounded"
            >
              {feat}
            </span>
          ))}
        </div>

        {/* Booking CTA Button */}
        {isBooked ? (
          onCancel && (
            <Button
              variant="danger"
              onClick={onCancel}
              aria-label={buttonLabel}
              className="w-full mt-2"
            >
              Cancel Booking
            </Button>
          )
        ) : (
          <Button
            variant="primary"
            onClick={onBook}
            aria-label={buttonLabel}
            className="w-full mt-2"
          >
            Book this event
          </Button>
        )}
      </div>
    </article>
  );
};

export default EventCard;
