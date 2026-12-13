import { isAppHidden, registerManagedAudioContext } from '../gameMusic';

class TerraCraftAudio {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined' || isAppHidden()) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        registerManagedAudioContext(this.ctx);
      }
    }
    if (this.ctx && !isAppHidden() && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    peak: number,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  public playChop(): void {
    this.playTone(170, 0.09, 'triangle', 0.11, 0, 82);
    this.playTone(320, 0.05, 'square', 0.03, 0.01, 140);
  }

  public playMine(): void {
    this.playTone(540, 0.08, 'triangle', 0.09, 0, 290);
    this.playTone(980, 0.06, 'sine', 0.05, 0.01, 640);
  }

  public playCrystal(): void {
    this.playTone(1046, 0.16, 'sine', 0.08, 0, 1318);
    this.playTone(1568, 0.18, 'triangle', 0.06, 0.04);
  }

  public playPickup(): void {
    this.playTone(660, 0.08, 'sine', 0.07, 0, 990);
  }

  public playLocked(): void {
    this.playTone(180, 0.14, 'sawtooth', 0.07, 0, 120);
  }

  public playCraft(): void {
    [440, 554, 659, 880].forEach((f, idx) => {
      this.playTone(f, 0.14, 'triangle', 0.09, idx * 0.06);
    });
  }

  public playDiscovery(): void {
    [523, 659, 784, 1046, 1318].forEach((f, idx) => {
      this.playTone(f, 0.2, 'sine', 0.09, idx * 0.07);
    });
  }

  public playSlash(): void {
    this.playTone(580, 0.09, 'sawtooth', 0.06, 0, 170);
    this.playTone(320, 0.07, 'triangle', 0.07, 0.02, 120);
  }

  public playMonsterDefeat(): void {
    this.playTone(330, 0.12, 'triangle', 0.09, 0, 520);
    this.playTone(660, 0.16, 'sine', 0.08, 0.08, 880);
  }

  public playHurt(): void {
    this.playTone(190, 0.15, 'sawtooth', 0.09, 0, 85);
  }

  public playDuskWarning(): void {
    this.playTone(260, 0.26, 'triangle', 0.08, 0, 210);
    this.playTone(195, 0.32, 'sine', 0.08, 0.22, 165);
  }

  public playSleepMorning(): void {
    [392, 494, 587, 784].forEach((f, idx) => {
      this.playTone(f, 0.24, 'sine', 0.07, idx * 0.11);
    });
  }

  public playTrade(): void {
    this.playTone(740, 0.1, 'triangle', 0.08, 0, 987);
    this.playTone(1175, 0.14, 'sine', 0.08, 0.08);
  }

  public playEat(): void {
    this.playTone(420, 0.08, 'triangle', 0.07, 0, 560);
    this.playTone(620, 0.1, 'sine', 0.07, 0.07, 820);
  }

  public playPortal(): void {
    this.playTone(340, 0.28, 'sine', 0.09, 0, 880);
    this.playTone(520, 0.26, 'triangle', 0.06, 0.08, 1046);
  }
}

export const terraAudio = new TerraCraftAudio();
