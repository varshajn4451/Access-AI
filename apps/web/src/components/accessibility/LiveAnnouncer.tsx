import React, { useEffect } from 'react';
import { AccessibilityEngine } from '../../services/accessibility';

export const LiveAnnouncer: React.FC = () => {
  useEffect(() => {
    // Initialize the screenReader regions after mounting
    AccessibilityEngine.screenReader.init();
  }, []);

  return (
    <>
      <div
        id="sr-polite"
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
      />
      <div
        id="sr-assertive"
        className="sr-only"
        aria-live="assertive"
        aria-atomic="true"
      />
    </>
  );
};

export default LiveAnnouncer;
