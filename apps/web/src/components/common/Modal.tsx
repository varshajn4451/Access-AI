import React, { useEffect, useRef } from 'react';
import { FocusTrap } from '../accessibility/FocusTrap';
import { X } from 'lucide-react';
import { useAccessibility } from '../../hooks/useAccessibility';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, ariaLabel, children }) => {
  const previousActiveElement = useRef<HTMLElement | null>(null);
  const { engine } = useAccessibility();

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        engine.haptic.trigger('buttonPress');
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, engine]);

  // Track and restore focus element & announce
  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement;
      engine.screenReader.announce(`Dialog opened: ${title}`, 'assertive');
    } else {
      if (previousActiveElement.current) {
        previousActiveElement.current.focus();
      }
    }
  }, [isOpen, title, engine]);

  // Restore focus if unmounted abruptly
  useEffect(() => {
    return () => {
      if (previousActiveElement.current && typeof previousActiveElement.current.focus === 'function') {
        previousActiveElement.current.focus();
      }
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in"
      role="none"
      onClick={() => {
        engine.haptic.trigger('buttonPress');
        onClose();
      }}
    >
      <FocusTrap>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          aria-label={ariaLabel || title}
          className="w-full max-w-lg bg-bg-secondary border border-neutral-800 rounded-xl p-6 flex flex-col gap-4 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex justify-between items-center pb-3 border-b border-neutral-800">
            <h2 id="modal-title" className="text-xl font-bold text-white">
              {title}
            </h2>
            <button
              onClick={() => {
                engine.haptic.trigger('buttonPress');
                onClose();
              }}
              className="p-2 rounded-full hover:bg-neutral-850 text-text-secondary hover:text-white transition-all min-h-[48px] min-w-[48px] flex items-center justify-center"
              aria-label="Close Dialog"
            >
              <X size={20} />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1">{children}</div>
        </div>
      </FocusTrap>
    </div>
  );
};

export default Modal;
