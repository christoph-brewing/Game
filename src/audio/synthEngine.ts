/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ThemeMode } from '../types/game';

class SynthEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private currentTheme: ThemeMode = 'neon';

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public setTheme(theme: ThemeMode): void {
    this.currentTheme = theme;
  }

  public toggleMusic(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (enabled) {
      this.ensureContext();
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Smooth 140 BPM eighth-note synth pulse
    const neonNotes = [110, 110, 164.81, 130.81, 146.83, 110, 196, 164.81];
    const colorfulNotes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0];

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const scale = this.currentTheme === 'neon' ? neonNotes : colorfulNotes;
      const freq = scale[this.musicStep % scale.length];
      this.musicStep++;

      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = this.currentTheme === 'neon' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(this.currentTheme === 'neon' ? 520 : 900, ctx.currentTime);

        gain.gain.setValueAtTime(0.035, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.19);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 0.2);
      } catch {
        // Ignore transient audio failure
      }
    }, 210);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private tone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.1
  ): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, startFreq), ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), ctx.currentTime + duration);

      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Ignore
    }
  }

  public playJump(): void {
    this.tone(240, 560, 0.13, 'sine', 0.09);
  }

  public playBounce(): void {
    this.tone(200, 920, 0.2, 'triangle', 0.12);
  }

  public playLand(): void {
    this.tone(110, 55, 0.07, 'triangle', 0.06);
  }

  public playCrateImpact(): void {
    this.tone(140, 48, 0.11, 'square', 0.07);
  }

  public playPlateToggle(): void {
    this.tone(520, 780, 0.12, 'sine', 0.09);
  }

  public playEmpShot(): void {
    this.tone(860, 290, 0.1, 'sawtooth', 0.08);
  }

  public playEmpBounce(): void {
    this.tone(620, 420, 0.06, 'sine', 0.06);
  }

  public playExplosion(): void {
    this.tone(190, 32, 0.34, 'sawtooth', 0.14);
    setTimeout(() => this.tone(120, 28, 0.25, 'triangle', 0.1), 40);
  }

  public playGravityFlip(): void {
    this.tone(260, 820, 0.24, 'sine', 0.1);
    setTimeout(() => this.tone(820, 340, 0.18, 'triangle', 0.07), 90);
  }

  public playCollect(): void {
    this.tone(660, 990, 0.11, 'sine', 0.09);
    setTimeout(() => this.tone(990, 1320, 0.14, 'triangle', 0.08), 70);
  }

  public playDamage(): void {
    this.tone(170, 55, 0.24, 'sawtooth', 0.13);
  }

  public playPortalWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, n * 1.02, 0.22, 'triangle', 0.11), idx * 95);
    });
  }

  public playRewardClaim(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, n * 1.05, 0.18, 'sine', 0.11), idx * 80);
    });
  }

  public playSteal(): void {
    this.tone(420, 840, 0.14, 'triangle', 0.09);
  }

  public playMagic(): void {
    this.tone(320, 1280, 0.28, 'sine', 0.12);
    setTimeout(() => this.tone(640, 960, 0.2, 'triangle', 0.08), 80);
  }

  public playGem(): void {
    this.tone(880, 1760, 0.18, 'sine', 0.1);
  }

  public playClick(): void {
    this.tone(540, 620, 0.05, 'sine', 0.05);
  }

  public playBossRoar(): void {
    this.tone(140, 42, 0.42, 'sawtooth', 0.14);
    setTimeout(() => this.tone(95, 36, 0.36, 'square', 0.11), 90);
  }

  public playGateUnlock(): void {
    this.tone(360, 720, 0.2, 'triangle', 0.1);
    setTimeout(() => this.tone(720, 1080, 0.18, 'sine', 0.09), 110);
  }

  /**
   * Physical loudspeaker acoustic playback: volume & tone attenuate by distance.
   */
  public speakWithAcoustics(
    text: string,
    distanceNorm: number,
    loudspeakerEnabled: boolean
  ): void {
    if (!loudspeakerEnabled || !text.trim()) return;
    const clampedDist = Math.max(0, Math.min(1, distanceNorm));
    const attenuation = Math.max(0.06, Math.pow(1 - clampedDist, 1.45));

    // Acoustic radio/loudspeaker squelch pulse
    if (this.sfxEnabled) {
      const baseVol = 0.08 * attenuation;
      this.tone(520 + (1 - clampedDist) * 280, 440, 0.07, 'triangle', baseVol);
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
        }
        const utter = new SpeechSynthesisUtterance(text.slice(0, 140));
        utter.lang = 'de-DE';
        utter.volume = Math.max(0.08, Math.min(1, attenuation));
        utter.rate = 1.04;
        utter.pitch = 0.96 + (1 - clampedDist) * 0.08;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore speech synthesis restriction
      }
    }
  }
}

export const synth = new SynthEngine();
