// ── OTP Sensory Adapters ──
// Standalone input/output adapters for the accessible OTP flow.
// These are independent from the main AccessibilityEngine to keep the
// auth system self-contained.

// ── VoiceAdapter ────────────────────────────────────────────────────

export const VoiceAdapter = {
  isSupported(): boolean {
    return !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  },

  /**
   * Listen for phone number or OTP digits via speech recognition.
   * Converts spoken digit words ("one two three") to numeric strings ("123").
   * Returns a cleanup function to abort listening.
   */
  listenForDigits(
    onResult: (digits: string) => void,
    onError: (err: string) => void,
    timeoutMs: number = 10000
  ): () => void {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      onError('Speech recognition is not supported in this browser.');
      return () => {};
    }

    const recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-IN';

    const digitWords: Record<string, string> = {
      zero: '0',
      one: '1',
      two: '2',
      three: '3',
      four: '4',
      five: '5',
      six: '6',
      seven: '7',
      eight: '8',
      nine: '9',
    };

    recognition.onresult = (e: any) => {
      const transcript: string = e.results[0][0].transcript.toLowerCase();
      // Replace word numbers with digits
      let processed = transcript;
      Object.entries(digitWords).forEach(([word, digit]) => {
        processed = processed.replace(new RegExp(word, 'g'), digit);
      });
      // Extract only digits
      const digits = processed.replace(/\D/g, '');
      if (digits) {
        onResult(digits);
      } else {
        onError('Could not detect digits. Please try again.');
      }
    };

    recognition.onerror = (e: any) => {
      onError(`Voice error: ${e.error}. Please try again.`);
    };

    // Auto-timeout fallback
    const timer = setTimeout(() => {
      recognition.abort();
      onError('Listening timed out. Please try again.');
    }, timeoutMs);

    recognition.onend = () => clearTimeout(timer);
    recognition.start();

    // Return cleanup function
    return () => {
      clearTimeout(timer);
      try {
        recognition.abort();
      } catch (_) {
        /* ignore */
      }
    };
  },

  /** Speak text aloud using the Web Speech API */
  speak(text: string, rate: number = 1.0): void {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.lang = 'en-IN';
    window.speechSynthesis.speak(utterance);
  },

  /** Stop any ongoing speech */
  stopSpeaking(): void {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  },

  /**
   * SECURITY: Check if speaker is safe before speaking OTP aloud.
   * On web we cannot programmatically detect headphones,
   * so we always return false — the UI must ask the user to confirm.
   */
  isSpeakerSafe(): boolean {
    return false;
  },
};

// ── HapticAdapter ───────────────────────────────────────────────────

export const HapticAdapter = {
  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    );
  },

  /** Morse code vibration patterns for digits 0-9 (dot=100ms, dash=300ms, gap=100ms) */
  MORSE_DIGITS: {
    '0': [300, 100, 300, 100, 300, 100, 300, 100, 300], // -----
    '1': [100, 100, 300, 100, 300, 100, 300, 100, 300], // .----
    '2': [100, 100, 100, 100, 300, 100, 300, 100, 300], // ..---
    '3': [100, 100, 100, 100, 100, 100, 300, 100, 300], // ...--
    '4': [100, 100, 100, 100, 100, 100, 100, 100, 300], // ....-
    '5': [100, 100, 100, 100, 100, 100, 100, 100, 100], // .....
    '6': [300, 100, 100, 100, 100, 100, 100, 100, 100], // -....
    '7': [300, 100, 300, 100, 100, 100, 100, 100, 100], // --...
    '8': [300, 100, 300, 100, 300, 100, 100, 100, 100], // ---..
    '9': [300, 100, 300, 100, 300, 100, 300, 100, 100], // ----.
  } as Record<string, number[]>,

  /** Vibrate a single digit in Morse code */
  vibrateDigit(digit: string): void {
    const pattern = this.MORSE_DIGITS[digit];
    if (pattern && this.isSupported()) {
      try {
        navigator.vibrate(pattern);
      } catch (e) {
        // Ignore gracefully if browser blocks it
      }
    }
  },

  /** Vibrate entire OTP string digit by digit with 1.5s gap between digits */
  async vibrateOTP(otp: string): Promise<void> {
    for (const digit of otp.split('')) {
      this.vibrateDigit(digit);
      // Wait for pattern duration + pause before next digit
      await new Promise((r) => setTimeout(r, 1500));
    }
  },

  /** Standard notification vibration patterns */
  patterns: {
    success: [100, 50, 200] as number[],
    error: [200, 100, 50] as number[],
    otpReceived: [100, 50, 100, 50, 100] as number[],
    confirm: [50, 100, 50] as number[],
    digitInput: [30] as number[],
  },

  /** Trigger a named vibration pattern */
  trigger(name: 'success' | 'error' | 'otpReceived' | 'confirm' | 'digitInput'): void {
    if (this.isSupported()) {
      try {
        navigator.vibrate(this.patterns[name]);
      } catch (err: unknown) {
        console.debug('Vibration failed', err);
      }
    }
  },
};

// ── MorseInputAdapter ───────────────────────────────────────────────

export const MorseInputAdapter = {
  /**
   * Decode touch taps into Morse then into digits.
   * Short tap (<300ms) = dot (.)
   * Long tap  (≥300ms) = dash (-)
   * Gap >1000ms between taps = submit current digit
   */

  MORSE_TO_DIGIT: {
    '-----': '0',
    '.----': '1',
    '..---': '2',
    '...--': '3',
    '....-': '4',
    '.....': '5',
    '-....': '6',
    '--...': '7',
    '---..': '8',
    '----.': '9',
  } as Record<string, string>,

  pressStart: 0,
  currentSymbols: [] as string[],
  decodedDigits: [] as string[],
  gapTimer: null as ReturnType<typeof setTimeout> | null,

  onTouchStart(): void {
    this.pressStart = Date.now();
  },

  onTouchEnd(onDigitDecoded: (digit?: string) => void): void {
    if (!this.pressStart) return;

    const duration = Date.now() - this.pressStart;
    this.pressStart = 0; // Prevent ghost triggers

    // Ignore extremely short accidental taps (<40ms)
    if (duration < 40) return;

    // Adjust threshold for dot vs dash to be more forgiving (250ms)
    const symbol = duration < 250 ? '.' : '-';
    this.currentSymbols.push(symbol);

    // Reset gap timer — if no tap for 1200ms, decode current symbols as digit
    if (this.gapTimer) clearTimeout(this.gapTimer);
    this.gapTimer = setTimeout(() => {
      const morseStr = this.currentSymbols.join('');
      const digit = this.MORSE_TO_DIGIT[morseStr];
      if (digit) {
        this.decodedDigits.push(digit);
        onDigitDecoded(digit);
        // Confirm each decoded digit with short vibration
        if (HapticAdapter.isSupported()) {
          try {
            navigator.vibrate(50);
          } catch (err: unknown) {
            console.debug('Vibration failed', err);
          }
        }
      } else {
        onDigitDecoded(undefined);
        // Sensory feedback for failed decode
        if (HapticAdapter.isSupported()) HapticAdapter.trigger('error');
      }
      this.currentSymbols = [];
    }, 1200); // Give users a bit more time between taps
  },

  reset(): void {
    if (this.gapTimer) clearTimeout(this.gapTimer);
    this.currentSymbols = [];
    this.decodedDigits = [];
  },
};
