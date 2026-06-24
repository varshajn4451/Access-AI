export const AccessibilityEngine = {

  haptic: {
    patterns: {
      newMessage:    [100, 50, 100],
      eventReminder: [300],
      urgent:        [100, 50, 100, 50, 100],
      success:       [50, 100, 200],
      error:         [200, 100, 50],
      buttonPress:   [50],
      longConfirm:   [100, 100, 100],
    },
    trigger(patternName: 'newMessage' | 'eventReminder' | 'urgent' | 'success' | 'error' | 'buttonPress' | 'longConfirm'): void {
      if (!this.isSupported()) return;
      navigator.vibrate(this.patterns[patternName]);
    },
    triggerCustom(pattern: number[]): void {
      if (this.isSupported()) navigator.vibrate(pattern);
    },
    isSupported(): boolean {
      return typeof navigator !== 'undefined' && 'vibrate' in navigator;
    },
  },

  voice: {
    recognition: null as any,
    synthesis: typeof window !== 'undefined' ? window.speechSynthesis : null,
    isListening: false,
    commands: new Map<string, () => void>(),

    speak(text: string, opts?: { rate?: number; pitch?: number }): void {
      if (!this.synthesis) return;
      this.synthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate  = opts?.rate  ?? 1.0;
      utterance.pitch = opts?.pitch ?? 1.0;
      utterance.lang  = 'en-IN';
      this.synthesis.speak(utterance);
    },

    stopSpeaking(): void {
      if (this.synthesis) {
        this.synthesis.cancel();
      }
    },

    listen(
      onResult: (transcript: string) => void,
      onEnd?: () => void
    ): void {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        console.warn('SpeechRecognition not supported');
        return;
      }
      this.recognition = new SpeechRecognition();
      this.recognition.continuous      = true;
      this.recognition.interimResults  = true;
      this.recognition.lang            = 'en-IN';
      this.recognition.onresult = (e: any) => {
        const transcript = Array.from(e.results)
          .map((r: any) => r[0].transcript).join('');
        if (e.results[e.results.length - 1].isFinal) {
          onResult(transcript.trim());
          this.processCommand(transcript.trim());
        }
      };
      this.recognition.onend = () => {
        this.isListening = false;
        onEnd?.();
      };
      this.recognition.start();
      this.isListening = true;
    },

    stopListening(): void {
      this.recognition?.abort();
      this.isListening = false;
    },

    registerCommand(phrase: string, handler: () => void): void {
      this.commands.set(phrase.toLowerCase().trim(), handler);
    },

    processCommand(transcript: string): boolean {
      const lower = transcript.toLowerCase().trim();
      for (const [phrase, handler] of this.commands) {
        if (lower.includes(phrase)) {
          (handler as any)(transcript);
          return true;
        }
      }
      return false;
    },

    isSupported(): boolean {
      return typeof window !== 'undefined' && 
        !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    },
  },

  screenReader: {
    politeRegion:   null as HTMLElement | null,
    assertiveRegion: null as HTMLElement | null,

    init(): void {
      this.politeRegion    = document.getElementById('sr-polite');
      this.assertiveRegion = document.getElementById('sr-assertive');
    },

    announce(
      message: string,
      priority: 'polite' | 'assertive' = 'polite'
    ): void {
      const region = priority === 'assertive'
        ? this.assertiveRegion
        : this.politeRegion;
      if (!region) return;
      region.textContent = '';
      requestAnimationFrame(() => { region.textContent = message; });
    },

    setFocus(element: HTMLElement): void {
      if (!element) return;
      element.focus();
      element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
  },
};
