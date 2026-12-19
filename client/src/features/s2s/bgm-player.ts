const CHORD_DURATION_SEC = 9;
const PLUCK_STEP_SEC = 0.75;
const LOOKAHEAD_SEC = 2;
const SCHEDULE_INTERVAL_MS = 500;
const FADE_IN_SEC = 1.2;
const FADE_OUT_SEC = 0.5;
const NORMAL_GAIN = 0.68;
const DUCKED_GAIN = 0.22;

const CHORDS: number[][] = [
  [130.81, 196.0, 246.94, 329.63],
  [110.0, 164.81, 196.0, 261.63],
  [87.31, 130.81, 164.81, 220.0],
  [98.0, 146.83, 196.0, 246.94],
];

const PLUCK_PATTERN: number[] = [0, 1, 2, 1, 3, 2, 1, 0];

interface BgmSession {
  context: AudioContext;
  master: GainNode;
  filter: BiquadFilterNode;
  timer: number;
  startTime: number;
  nextChordTime: number;
  nextPluckTime: number;
  chordIndex: number;
  pluckIndex: number;
  ducked: boolean;
  closed: boolean;
}

export class BgmPlayer {
  private session: BgmSession | null = null;

  async start(): Promise<void> {
    if (this.session) {
      return;
    }
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.connect(context.destination);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1200;
    filter.Q.value = 0.4;
    filter.connect(master);

    const session: BgmSession = {
      context,
      master,
      filter,
      timer: 0,
      startTime: 0,
      nextChordTime: 0,
      nextPluckTime: 0,
      chordIndex: 0,
      pluckIndex: 0,
      ducked: false,
      closed: false,
    };
    this.session = session;

    try {
      await context.resume();
    } catch (error) {
      session.closed = true;
      if (this.session === session) {
        this.session = null;
      }
      void context.close().catch(() => undefined);
      throw error;
    }
    if (this.session !== session || session.closed) {
      void context.close().catch(() => undefined);
      return;
    }

    const now = context.currentTime;
    session.startTime = now;
    session.nextChordTime = now + 0.05;
    session.nextPluckTime = now + 0.9;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(
      session.ducked ? DUCKED_GAIN : NORMAL_GAIN,
      now + FADE_IN_SEC,
    );
    this.schedule(session);
    session.timer = window.setInterval(
      () => this.schedule(session),
      SCHEDULE_INTERVAL_MS,
    );
  }

  setDucked(ducked: boolean): void {
    const session = this.session;
    if (!session || session.ducked === ducked) {
      return;
    }
    session.ducked = ducked;
    const now = session.context.currentTime;
    const current = session.master.gain.value;
    const target = ducked ? DUCKED_GAIN : NORMAL_GAIN;
    session.master.gain.cancelScheduledValues(now);
    session.master.gain.setValueAtTime(current, now);
    session.master.gain.linearRampToValueAtTime(target, now + 0.25);
  }

  stop(): void {
    const session = this.session;
    if (!session) {
      return;
    }
    this.session = null;
    session.closed = true;
    window.clearInterval(session.timer);
    const now = session.context.currentTime;
    const current = session.master.gain.value;
    session.master.gain.cancelScheduledValues(now);
    session.master.gain.setValueAtTime(current, now);
    session.master.gain.linearRampToValueAtTime(0.0001, now + FADE_OUT_SEC);
    window.setTimeout(() => {
      void session.context.close().catch(() => undefined);
    }, (FADE_OUT_SEC + 0.1) * 1000);
  }

  private schedule(session: BgmSession): void {
    if (session.closed) {
      return;
    }
    const now = session.context.currentTime;
    const horizon = now + LOOKAHEAD_SEC;

    while (session.nextChordTime < horizon) {
      const chord = CHORDS[session.chordIndex % CHORDS.length];
      this.scheduleChord(session, chord, session.nextChordTime);
      session.nextChordTime += CHORD_DURATION_SEC;
      session.chordIndex += 1;
    }

    while (session.nextPluckTime < horizon) {
      const elapsed = Math.max(0, session.nextPluckTime - session.startTime);
      const chordIndex =
        Math.floor(elapsed / CHORD_DURATION_SEC) % CHORDS.length;
      const chord = CHORDS[chordIndex];
      this.schedulePluck(
        session,
        chord,
        session.nextPluckTime,
        session.pluckIndex,
      );
      session.nextPluckTime += PLUCK_STEP_SEC;
      session.pluckIndex += 1;
    }
  }

  private scheduleChord(
    session: BgmSession,
    chord: number[],
    at: number,
  ): void {
    const endAt = at + CHORD_DURATION_SEC;
    chord.forEach((frequency, index) => {
      const oscillator = session.context.createOscillator();
      oscillator.type = index === 0 ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(frequency, at);
      const gain = session.context.createGain();
      const peak = index === 0 ? 0.052 : 0.038;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(peak, at + 1.4);
      gain.gain.setValueAtTime(peak, endAt - 1.8);
      gain.gain.linearRampToValueAtTime(0.0001, endAt);
      oscillator.connect(gain);
      gain.connect(session.filter);
      oscillator.start(at);
      oscillator.stop(endAt + 0.05);
    });
  }

  private schedulePluck(
    session: BgmSession,
    chord: number[],
    at: number,
    index: number,
  ): void {
    const patternIndex = index % PLUCK_PATTERN.length;
    if (patternIndex === 3 || patternIndex === 7) {
      return;
    }
    const noteIndex = PLUCK_PATTERN[patternIndex] % chord.length;
    const frequency = chord[noteIndex] * 2;
    const oscillator = session.context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, at);
    const gain = session.context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.05, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
    oscillator.connect(gain);
    gain.connect(session.master);
    oscillator.start(at);
    oscillator.stop(at + 1.45);
  }
}
