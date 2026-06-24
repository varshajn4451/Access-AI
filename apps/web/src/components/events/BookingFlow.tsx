import React, { useState, useEffect } from 'react';
import { Event } from '@accessai/shared';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { useAccessibility } from '../../hooks/useAccessibility';
import { Calendar, CheckCircle } from 'lucide-react';

interface BookingFlowProps {
  isOpen: boolean;
  onClose: () => void;
  event: Event;
  onConfirmBooking: (reminderSettings: any) => Promise<void>;
}

export const BookingFlow: React.FC<BookingFlowProps> = ({
  isOpen,
  onClose,
  event,
  onConfirmBooking,
}) => {
  const [step, setStep] = useState(1);
  const [reminderEmail, setReminderEmail] = useState(true);
  const [reminderPush, setReminderPush] = useState(true);
  const { engine, isBlind, settings } = useAccessibility();

  // 1. Announce steps via LiveAnnouncer on change
  useEffect(() => {
    if (!isOpen) return;

    if (step === 1) {
      engine.screenReader.announce('Step 1 of 3: Confirm booking details', 'assertive');
    } else if (step === 2) {
      engine.screenReader.announce('Step 2 of 3: Set reminder settings', 'assertive');
    } else if (step === 3) {
      engine.screenReader.announce('Step 3 of 3: Booking confirmed', 'assertive');
      
      // Success haptic pulse
      engine.haptic.trigger('success');

      // Voice read-out for blind users
      const timeStr = new Date(event.datetime).toLocaleDateString();
      const readText = `Booking confirmed! You have successfully booked ${event.title} scheduled for ${timeStr}. We have scheduled your reminder.`;
      if (isBlind || settings.screenReaderMode) {
        engine.voice.speak(readText);
      }
    }
  }, [step, isOpen]);

  // 2. Bind voice command "cancel booking" during the booking flow
  useEffect(() => {
    if (!isOpen) return;

    engine.voice.registerCommand('cancel booking', () => {
      engine.screenReader.announce('Booking flow cancelled.', 'assertive');
      onClose();
    });

    return () => {
      engine.voice.commands.delete('cancel booking');
    };
  }, [isOpen, onClose]);

  const handleNext = () => {
    setStep(2);
  };

  const handleConfirm = async () => {
    try {
      await onConfirmBooking({
        email: reminderEmail,
        push: reminderPush,
      });
      setStep(3);
    } catch {
      engine.haptic.trigger('error');
      engine.screenReader.announce('Booking failed. Please try again.', 'assertive');
    }
  };

  const handleClose = () => {
    setStep(1); // Reset
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={`Booking Flow: ${event.title}`}>
      <div className="space-y-6 py-2" role="none">
        
        {/* Step 1: Confirm Details */}
        {step === 1 && (
          <div className="space-y-4">
            <p className="text-text-secondary text-sm">
              Please review the event details below to confirm your booking.
            </p>
            <div className="p-4 bg-neutral-950 rounded-lg border border-neutral-900 flex items-start gap-3">
              <Calendar className="text-accent-primary mt-1" size={20} />
              <div>
                <h4 className="font-bold text-white text-base">{event.title}</h4>
                <time className="text-xs text-text-secondary">
                  {new Date(event.datetime).toLocaleString()}
                </time>
                <p className="text-xs text-neutral-500 mt-1">{event.location || 'Online'}</p>
              </div>
            </div>
            <div className="flex gap-3 justify-end pt-4">
              <Button variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button variant="primary" size="lg" onClick={handleNext}>
                Confirm Details
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Reminder Settings */}
        {step === 2 && (
          <div className="space-y-4">
            <p className="text-text-secondary text-sm">
              Choose how you would like to be reminded 30 minutes before the event starts.
            </p>
            <div className="space-y-3" role="group" aria-label="Reminder Delivery Prefs">
              <label className="flex items-center justify-between p-3 rounded-lg border border-neutral-850 bg-black hover:border-accent-secondary cursor-pointer transition-all">
                <span className="text-sm font-semibold text-text-primary">Email Notifications</span>
                <input
                  type="checkbox"
                  checked={reminderEmail}
                  onChange={(e) => setReminderEmail(e.target.checked)}
                  className="w-5 h-5 rounded border-neutral-800 text-accent-secondary focus:ring-accent-secondary"
                  aria-label="Receive email reminder"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-lg border border-neutral-850 bg-black hover:border-accent-secondary cursor-pointer transition-all">
                <span className="text-sm font-semibold text-text-primary">Push Alerts (FCM)</span>
                <input
                  type="checkbox"
                  checked={reminderPush}
                  onChange={(e) => setReminderPush(e.target.checked)}
                  className="w-5 h-5 rounded border-neutral-800 text-accent-secondary focus:ring-accent-secondary"
                  aria-label="Receive push notification reminder"
                />
              </label>
            </div>
            <div className="flex gap-3 justify-end pt-4">
              <Button variant="secondary" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button variant="primary" size="lg" onClick={handleConfirm}>
                Complete Booking
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Confirmation Summary */}
        {step === 3 && (
          <div className="text-center space-y-4 py-4">
            <div className="flex justify-center">
              <CheckCircle size={48} className="text-accent-primary animate-bounce" />
            </div>
            <div>
              <h4 className="text-xl font-bold text-white">Booking Confirmed!</h4>
              <p className="text-sm text-text-secondary mt-1">
                You are registered for "{event.title}". Reminders are set.
              </p>
            </div>
            <div className="pt-4">
              <Button variant="primary" className="w-full" onClick={handleClose}>
                Done
              </Button>
            </div>
          </div>
        )}

      </div>
    </Modal>
  );
};

export default BookingFlow;
