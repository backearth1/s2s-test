const BYTES_PER_MS = 48;
const CHUNK_BYTES = 4800;

function concatBytes(left: Uint8Array, right: Uint8Array): Uint8Array {
  const merged = new Uint8Array(left.length + right.length);
  merged.set(left, 0);
  merged.set(right, left.length);
  return merged;
}

export interface PcmFeederStats {
  fedSeconds: number;
  underruns: number;
}

export class PcmFeeder {
  private pending: Uint8Array = new Uint8Array(0);
  private timer: number | null = null;
  private startedAt = 0;
  private delivered = 0;
  private running = false;
  private fedBytes = 0;
  private underruns = 0;
  private lastPushAt = 0;

  constructor(
    private readonly send: (chunk: Uint8Array) => void,
    private readonly jitterMs: number,
  ) {}

  start(): void {
    if (this.timer !== null) {
      return;
    }
    this.timer = window.setInterval(() => this.tick(), 40);
  }

  push(pcm: Int16Array): void {
    if (pcm.length === 0) {
      return;
    }
    const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    this.pending = concatBytes(this.pending, bytes);
    this.lastPushAt = performance.now();
    if (!this.running) {
      this.running = true;
      const prebuffer = Math.min(this.pending.length, this.jitterMs * BYTES_PER_MS);
      this.startedAt = performance.now() - prebuffer / BYTES_PER_MS;
      this.delivered = 0;
    }
  }

  clear(): void {
    this.pending = new Uint8Array(0);
    this.running = false;
    this.startedAt = 0;
    this.delivered = 0;
  }

  restartPacing(): void {
    if (this.pending.length === 0) {
      return;
    }
    this.running = true;
    const prebuffer = Math.min(
      this.pending.length,
      this.jitterMs * BYTES_PER_MS,
    );
    this.startedAt = performance.now() - prebuffer / BYTES_PER_MS;
    this.delivered = 0;
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.clear();
  }

  stats(): PcmFeederStats {
    return {
      fedSeconds: this.fedBytes / 48000,
      underruns: this.underruns,
    };
  }

  private tick(): void {
    if (!this.running) {
      return;
    }
    const now = performance.now();
    const allowed = Math.floor((now - this.startedAt) * BYTES_PER_MS);
    let budget = allowed - this.delivered;
    let consumed = 0;

    while (
      budget >= CHUNK_BYTES &&
      this.pending.length - consumed >= CHUNK_BYTES
    ) {
      const chunk = this.pending.slice(consumed, consumed + CHUNK_BYTES);
      try {
        this.send(chunk);
      } catch {
        break;
      }
      consumed += CHUNK_BYTES;
      this.delivered += CHUNK_BYTES;
      budget -= CHUNK_BYTES;
      this.fedBytes += CHUNK_BYTES;
    }

    if (consumed > 0) {
      this.pending = this.pending.slice(consumed);
    }

    if (this.pending.length === 0 && now - this.lastPushAt > 1500) {
      this.underruns += 1;
      this.running = false;
      this.startedAt = 0;
      this.delivered = 0;
    }
  }
}
