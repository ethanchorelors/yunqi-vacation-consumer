export type HapticKind = 'save' | 'verify' | 'tap';

const SOUND_MUTED_STORAGE_KEY = 'yunqi_sound_muted_v1';

let audioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;
let soundMutedCache: boolean | null = null;

export function getSoundMuted(): boolean {
  if (soundMutedCache !== null) return soundMutedCache;
  if (typeof window === 'undefined') return false;
  try {
    soundMutedCache =
      window.localStorage.getItem(SOUND_MUTED_STORAGE_KEY) === '1';
    return soundMutedCache;
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  soundMutedCache = muted;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_MUTED_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioContextCtor =
      window.AudioContext ||
      (
        window as unknown as {
          webkitAudioContext?: typeof AudioContext;
        }
      ).webkitAudioContext;
    if (!AudioContextCtor) return null;
    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playMicroClick(kind: HapticKind) {
  if (typeof window === 'undefined' || getSoundMuted()) return;
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'verify' ? 'triangle' : 'sine';
    const startFreq = kind === 'verify' ? 680 : kind === 'save' ? 540 : 420;
    const endFreq = kind === 'verify' ? 920 : kind === 'save' ? 660 : 320;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.045);

    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  } catch {
    // Ignore audio context restrictions cleanly
  }
}

/**
 * 极简火箭点火升空音效：轻柔的过滤空气喷射气流声 + 低频点火推力余韵
 * 仅在非静音模式下由用户点击触发
 */
export function playRocketLaunchSound(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.48;

    // 1. 轻柔平滑气流噪声（空气喷射质感，避免刺耳白噪）
    const bufferLen = Math.floor(ctx.sampleRate * duration);
    if (!cachedNoiseBuffer || cachedNoiseBuffer.length !== bufferLen) {
      const buffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufferLen; i += 1) {
        const white = Math.random() * 2 - 1;
        last = last * 0.48 + white * 0.52;
        data[i] = last;
      }
      cachedNoiseBuffer = buffer;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = cachedNoiseBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.Q.setValueAtTime(1.75, now);
    bandpass.frequency.setValueAtTime(260, now);
    bandpass.frequency.exponentialRampToValueAtTime(1320, now + 0.24);
    bandpass.frequency.exponentialRampToValueAtTime(580, now + duration);

    const jetGain = ctx.createGain();
    jetGain.gain.setValueAtTime(0.0001, now);
    jetGain.gain.exponentialRampToValueAtTime(0.072, now + 0.05);
    jetGain.gain.setValueAtTime(0.065, now + 0.16);
    jetGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noiseSource.connect(bandpass);
    bandpass.connect(jetGain);
    jetGain.connect(ctx.destination);
    noiseSource.start(now);
    noiseSource.stop(now + duration);

    // 2. 极轻的低频推进质感，衬托升空初段起势
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(96, now);
    subOsc.frequency.exponentialRampToValueAtTime(215, now + 0.25);

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.exponentialRampToValueAtTime(0.022, now + 0.035);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.27);
  } catch {
    // Ignore audio context restrictions cleanly
  }
}

export function playRocketIgnitionChargeSound(options?: {
  muted?: boolean;
}): () => void {
  if (typeof window === 'undefined') return () => {};
  if (options?.muted || getSoundMuted()) return () => {};

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return () => {};

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.58);

    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(220, now);
    harmonic.frequency.exponentialRampToValueAtTime(680, now + 0.58);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.036, now + 0.12);
    gain.gain.setValueAtTime(0.044, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    osc.connect(gain);
    harmonic.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 0.66);
    harmonic.stop(now + 0.66);

    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      try {
        const stopAt = ctx.currentTime;
        gain.gain.cancelScheduledValues(stopAt);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), stopAt);
        gain.gain.exponentialRampToValueAtTime(0.0001, stopAt + 0.05);
        osc.stop(stopAt + 0.06);
        harmonic.stop(stopAt + 0.06);
      } catch {
        // Ignore already-stopped nodes
      }
    };
  } catch {
    return () => {};
  }
}

/**
 * 智能管家长按彩蛋：轻快四音符五声音阶哼唱旋律
 */
export function playButlerSingingMelody(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.115;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.04, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.17);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * 智能管家长按彩蛋：小脾气气鼓鼓搞怪音效（萌系卡通挤压回弹音）
 */
export function playButlerPoutySound(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const vibrato = ctx.createOscillator();
    const vibratoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.32);

    vibrato.frequency.setValueAtTime(16, now);
    vibratoGain.gain.setValueAtTime(14, now);
    vibrato.connect(vibratoGain);
    vibratoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.044, now + 0.03);
    gain.gain.setValueAtTime(0.04, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    osc.connect(gain);
    gain.connect(ctx.destination);

    vibrato.start(now);
    osc.start(now);
    vibrato.stop(now + 0.38);
    osc.stop(now + 0.38);
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * 智能管家长按彩蛋：晕头转向回旋星光音效
 */
export function playButlerDizzySound(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freqs = [1046.5, 880, 698.46, 783.99, 1174.66];
    freqs.forEach((freq, idx) => {
      const start = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.032, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * 智能管家长按彩蛋：超怕痒咯咯笑三连音
 */
export function playButlerTickleSound(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const giggles = [784, 988, 1175];
    giggles.forEach((freq, idx) => {
      const start = now + idx * 0.068;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.08, start + 0.04);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.038, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.075);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.08);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * 智能管家长按彩蛋：100% 满电充能超能跃升音效
 */
export function playButlerSuperchargeSound(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.32);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(440, now);
    overtone.frequency.exponentialRampToValueAtTime(1760, now + 0.32);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.04, now + 0.08);
    gain.gain.setValueAtTime(0.036, now + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc.connect(gain);
    overtone.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.44);
    overtone.stop(now + 0.44);
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * 智能管家高阶情绪动效：惊喜发现（璀璨上行五声音阶晶莹和弦）
 */
export function playButlerSurpriseSound(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const sparkleNotes = [587.33, 783.99, 987.77, 1318.51]; // D5 - G5 - B5 - E6
    sparkleNotes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === sparkleNotes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.036, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * 智能管家高阶情绪动效：调皮眨眼（俏皮滑音双连跳）
 */
export function playButlerPlayfulSound(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const hops = [
      { from: 659.25, to: 523.25, offset: 0, dur: 0.08 },
      { from: 783.99, to: 1046.5, offset: 0.095, dur: 0.12 },
    ];
    hops.forEach((hop) => {
      const start = now + hop.offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hop.from, start);
      osc.frequency.exponentialRampToValueAtTime(hop.to, start + hop.dur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.038, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + hop.dur + 0.03);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + hop.dur + 0.04);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * 收藏长按心愿绽放轻柔双音和弦
 */
export function playHeartBloomChime(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.036, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * 智能管家 AR 视界启动音效：未来感全息全景 HUD 展开三频微扫音
 */
export function playArHudActivateSound(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(440, now);
    osc1.frequency.exponentialRampToValueAtTime(1174.66, now + 0.28);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, now);
    osc2.frequency.exponentialRampToValueAtTime(1760, now + 0.28);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.05);
    gain.gain.setValueAtTime(0.038, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.4);
    osc2.stop(now + 0.4);
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * AR 视界空间快照快门音
 */
export function playArShutterSound(options?: { muted?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [1200, 800].forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.035, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.05);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * 全部子券核销完成 · 订单圆满达成庆贺烟花音效（清脆上升和弦 + 柔光微芒）
 */
export function playOrderCompletionFireworksSound(options?: {
  muted?: boolean;
}): void {
  if (typeof window === 'undefined') return;
  if (options?.muted || getSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // C5 E5 G5 C6 E6
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.068;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx >= 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.038, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

export function triggerHapticFeedback(
  kind: HapticKind = 'tap',
  enabled = true,
  options?: { silentAudio?: boolean }
) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      if (kind === 'verify') {
        navigator.vibrate([12, 24, 18]);
      } else if (kind === 'save') {
        navigator.vibrate(16);
      } else {
        navigator.vibrate(10);
      }
    }
  } catch {
    // Vibration API optional
  }
  if (!options?.silentAudio) {
    playMicroClick(kind);
  }
}

export const TAP_SPRING_PROPS = {
  whileTap: { scale: 0.96 },
  transition: { type: 'spring', stiffness: 520, damping: 34, mass: 0.72 },
} as const;
