// Pure Web Audio API celebratory sound synthesizer (zero external audio files)

const MUTE_KEY = 'sudan_math_academy_sound_muted';
const STRICT_TEACHER_VOICE_KEY = 'sudan_math_academy_strict_teacher_voice';

const MALE_ARABIC_VOICE_HINTS = [
  'maged',
  'majed',
  'tarik',
  'tariq',
  'hamed',
  'hamdan',
  'naayf',
  'shakir',
  'bassel',
  'omar',
  'fahed',
  'laith',
  'taha',
  'jamal',
  'ramy',
  'male',
  'ماجد',
  'طارق',
  'حامد',
  'نايف',
  'شاكر',
];

const FEMALE_ARABIC_VOICE_HINTS = [
  'salma',
  'zariyah',
  'laila',
  'layla',
  'mariam',
  'maryam',
  'amira',
  'fatima',
  'hana',
  'noura',
  'rana',
  'sana',
  'amina',
  'female',
  'سلمى',
  'ليلى',
  'مريم',
  'فاطمة',
];

function pickMaleArabicVoice(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | undefined {
  const arabicVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith('ar')
  );
  if (arabicVoices.length === 0) return undefined;

  const isMaleHint = (v: SpeechSynthesisVoice) => {
    const name = v.name.toLowerCase();
    return MALE_ARABIC_VOICE_HINTS.some((hint) => name.includes(hint));
  };
  const isFemaleHint = (v: SpeechSynthesisVoice) => {
    const name = v.name.toLowerCase();
    return FEMALE_ARABIC_VOICE_HINTS.some((hint) => name.includes(hint));
  };

  return (
    arabicVoices.find((v) => isMaleHint(v)) ||
    arabicVoices.find(
      (v) => v.lang.toLowerCase().startsWith('ar-sd') && !isFemaleHint(v)
    ) ||
    arabicVoices.find(
      (v) => v.lang.toLowerCase().startsWith('ar-sa') && !isFemaleHint(v)
    ) ||
    arabicVoices.find(
      (v) => v.lang.toLowerCase().startsWith('ar-eg') && !isFemaleHint(v)
    ) ||
    arabicVoices.find((v) => !isFemaleHint(v)) ||
    arabicVoices[0]
  );
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private activePlaybackId = 0;
  private activeFallbackTimer: number | null = null;
  private muted = false;
  private strictTeacherOnly = true;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
      const savedStrict = localStorage.getItem(STRICT_TEACHER_VOICE_KEY);
      // Default to Teacher Mujtaba's voice only (strict = true) unless explicitly disabled
      this.strictTeacherOnly = savedStrict !== '0';
    } catch {
      this.muted = false;
      this.strictTeacherOnly = true;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    if (val) {
      this.stopSpeaking();
    }
    try {
      localStorage.setItem(MUTE_KEY, val ? '1' : '0');
    } catch {
      // ignore
    }
  }

  public isStrictTeacherVoiceOnly(): boolean {
    return this.strictTeacherOnly;
  }

  public setStrictTeacherVoiceOnly(val: boolean): void {
    this.strictTeacherOnly = val;
    if (val && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    try {
      localStorage.setItem(STRICT_TEACHER_VOICE_KEY, val ? '1' : '0');
    } catch {
      // ignore
    }
  }

  private clearFallbackTimer(): void {
    if (this.activeFallbackTimer !== null) {
      window.clearTimeout(this.activeFallbackTimer);
      this.activeFallbackTimer = null;
    }
  }

  public stopSpeaking(): void {
    this.activePlaybackId += 1;
    this.clearFallbackTimer();
    if (this.activeAudio) {
      try {
        this.activeAudio.onended = null;
        this.activeAudio.onerror = null;
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speech synthesis cancellation errors
      }
    }
  }

  public playAudioDataUrl(
    audioDataUrl: string,
    onComplete?: () => void
  ): boolean {
    if (typeof window === 'undefined') {
      onComplete?.();
      return false;
    }
    if (this.muted) {
      if (onComplete) {
        const playbackId = ++this.activePlaybackId;
        this.clearFallbackTimer();
        this.activeFallbackTimer = window.setTimeout(() => {
          if (this.activePlaybackId === playbackId) {
            onComplete();
          }
        }, 950);
      }
      return false;
    }

    try {
      this.stopSpeaking();
      const playbackId = this.activePlaybackId;
      let finished = false;
      const finishOnce = () => {
        if (finished || this.activePlaybackId !== playbackId) return;
        finished = true;
        this.clearFallbackTimer();
        if (this.activeAudio === audio) {
          this.activeAudio = null;
        }
        onComplete?.();
      };

      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = audioDataUrl;
      this.activeAudio = audio;

      audio.onended = () => {
        finishOnce();
      };

      audio.onerror = () => {
        finishOnce();
      };

      // Update safety timeout once real audio duration metadata loads (supports up to 60s teacher clips)
      audio.onloadedmetadata = () => {
        if (finished || this.activePlaybackId !== playbackId) return;
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          this.clearFallbackTimer();
          this.activeFallbackTimer = window.setTimeout(
            finishOnce,
            Math.ceil(audio.duration * 1000) + 2500
          );
        }
      };

      // Initial safety ceiling (65s max) in case metadata/onended never fire
      this.activeFallbackTimer = window.setTimeout(finishOnce, 65000);

      void audio.play().catch(() => {
        // Autoplay restriction fallback: complete cleanly after brief pause
        if (finished || this.activePlaybackId !== playbackId) return;
        this.clearFallbackTimer();
        this.activeFallbackTimer = window.setTimeout(finishOnce, 1400);
      });
      return true;
    } catch {
      onComplete?.();
      return false;
    }
  }

  public playTeacherVoiceOrSpeak(
    customAudioDataUrl: string | undefined,
    fallbackText: string,
    onComplete?: () => void
  ): boolean {
    if (this.muted) {
      if (onComplete) {
        const playbackId = ++this.activePlaybackId;
        this.clearFallbackTimer();
        this.activeFallbackTimer = window.setTimeout(() => {
          if (this.activePlaybackId === playbackId) {
            onComplete();
          }
        }, 900);
      }
      return false;
    }
    if (customAudioDataUrl && customAudioDataUrl.startsWith('data:audio/')) {
      const ok = this.playAudioDataUrl(customAudioDataUrl, onComplete);
      if (ok) return true;
    }
    if (this.strictTeacherOnly) {
      // Never play synthetic robotic voice when strict teacher-voice mode is enabled
      if (onComplete) {
        const playbackId = ++this.activePlaybackId;
        this.clearFallbackTimer();
        this.activeFallbackTimer = window.setTimeout(() => {
          if (this.activePlaybackId === playbackId) {
            onComplete();
          }
        }, 900);
      }
      return false;
    }
    this.speakArabic(fallbackText, onComplete);
    return false;
  }

  public speakArabic(text: string, onComplete?: () => void): void {
    if (typeof window === 'undefined') {
      onComplete?.();
      return;
    }
    if (this.muted || this.strictTeacherOnly || !('speechSynthesis' in window)) {
      if (onComplete) {
        const playbackId = ++this.activePlaybackId;
        this.clearFallbackTimer();
        this.activeFallbackTimer = window.setTimeout(() => {
          if (this.activePlaybackId === playbackId) {
            onComplete();
          }
        }, 2200);
      }
      return;
    }
    try {
      this.stopSpeaking();
      const playbackId = this.activePlaybackId;
      let finished = false;
      const finishOnce = () => {
        if (finished || this.activePlaybackId !== playbackId) return;
        finished = true;
        this.clearFallbackTimer();
        onComplete?.();
      };

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ar-SA';
      utterance.rate = 0.92;
      utterance.pitch = 0.86;

      const voices = window.speechSynthesis.getVoices();
      const preferredMaleVoice = pickMaleArabicVoice(voices);
      if (preferredMaleVoice) {
        utterance.voice = preferredMaleVoice;
      }

      utterance.onend = () => {
        finishOnce();
      };
      utterance.onerror = () => {
        finishOnce();
      };

      // Generous safety fallback based on Arabic text length (so speech never gets cut off early)
      const estimatedSafetyMs = Math.max(
        5500,
        Math.min(30000, text.length * 145 + 2500)
      );
      this.activeFallbackTimer = window.setTimeout(
        finishOnce,
        estimatedSafetyMs
      );

      window.speechSynthesis.speak(utterance);
    } catch {
      onComplete?.();
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    peakGain = 0.16
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick() {
    this.playTone(620, 0, 0.06, 'triangle', 0.08);
  }

  public playCorrect() {
    // Cheerful ascending major triad (C5 -> E5 -> G5)
    this.playTone(523.25, 0, 0.14, 'triangle', 0.15);
    this.playTone(659.25, 0.09, 0.14, 'triangle', 0.16);
    this.playTone(783.99, 0.18, 0.24, 'sine', 0.18);
  }

  public playWrong() {
    // Gentle soft descending double tone
    this.playTone(310, 0, 0.16, 'sine', 0.14);
    this.playTone(235, 0.14, 0.24, 'sine', 0.14);
  }

  public playAlarmWarning() {
    // Distinct attention-grabbing warning alarm (3 quick alert pulses)
    this.playTone(520, 0.0, 0.12, 'sawtooth', 0.13);
    this.playTone(360, 0.14, 0.14, 'sawtooth', 0.13);
    this.playTone(520, 0.30, 0.12, 'sawtooth', 0.13);
    this.playTone(320, 0.44, 0.22, 'sawtooth', 0.14);
  }

  public playDetectorPrime() {
    // Sparkling crystalline climb for a Prime Number
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, idx * 0.075, 0.22, 'triangle', 0.15);
    });
  }

  public playDetectorCaught() {
    // Playful guard whistle catch
    this.playTone(440, 0, 0.12, 'triangle', 0.14);
    this.playTone(349.23, 0.11, 0.18, 'triangle', 0.14);
  }

  public playExamPass() {
    // Celebratory victory melody
    const melody: [number, number, number][] = [
      [523.25, 0.0, 0.14],
      [659.25, 0.12, 0.14],
      [783.99, 0.24, 0.14],
      [1046.5, 0.36, 0.36],
      [783.99, 0.56, 0.14],
      [1046.5, 0.70, 0.45],
    ];
    melody.forEach(([freq, offset, dur]) => {
      this.playTone(freq, offset, dur, 'triangle', 0.17);
    });
  }

  public playRoyalVictory() {
    // Majestic royal crowning fanfare
    const fanfare: [number, number, number, OscillatorType][] = [
      [392.0, 0.0, 0.16, 'triangle'],
      [523.25, 0.16, 0.16, 'triangle'],
      [659.25, 0.32, 0.16, 'triangle'],
      [783.99, 0.48, 0.32, 'triangle'],
      [659.25, 0.78, 0.14, 'triangle'],
      [783.99, 0.92, 0.16, 'triangle'],
      [1046.5, 1.08, 0.65, 'triangle'],
      [523.25, 1.08, 0.65, 'sine'],
      [783.99, 1.08, 0.65, 'sine'],
    ];
    fanfare.forEach(([freq, offset, dur, wave]) => {
      this.playTone(freq, offset, dur, wave, 0.16);
    });
  }

  public playStarCollect() {
    this.playTone(880, 0, 0.09, 'sine', 0.13);
    this.playTone(1318.5, 0.07, 0.18, 'triangle', 0.14);
  }

  public playComboUp() {
    this.playTone(587.33, 0, 0.09, 'triangle', 0.13);
    this.playTone(783.99, 0.08, 0.09, 'triangle', 0.14);
    this.playTone(1174.66, 0.16, 0.22, 'sine', 0.15);
  }

  public playGateUnlock() {
    this.playTone(659.25, 0, 0.08, 'triangle', 0.12);
    this.playTone(987.77, 0.07, 0.18, 'sine', 0.14);
  }

  public playMissionWin() {
    const notes: [number, number, number][] = [
      [523.25, 0.0, 0.11],
      [659.25, 0.1, 0.11],
      [783.99, 0.2, 0.11],
      [1046.5, 0.3, 0.18],
      [1318.5, 0.45, 0.36],
    ];
    notes.forEach(([f, off, dur]) => {
      this.playTone(f, off, dur, 'triangle', 0.16);
    });
  }
}

export const soundEngine = new SoundEngine();
