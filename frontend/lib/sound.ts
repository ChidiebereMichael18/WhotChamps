export type MusicTrackId = "tlex" | "beta" | "poko" | "ghvsng" | "custom";

export type MusicTrack = {
  id: Exclude<MusicTrackId, "custom">;
  title: string;
  artist: string;
  src: string;
};

export const MUSIC_TRACKS: MusicTrack[] = [
  { id: "tlex", title: "TLEX Afro Beat", artist: "Real Nigerian Freebeat", src: "/music/tlex-afrobeat.mp3" },
  { id: "beta", title: "Beta Afropop", artist: "Prod. by ghsBeatz", src: "/music/beta-afropop.mp3" },
  { id: "poko", title: "Poko Dance", artist: "Jaytunes Freebeat", src: "/music/poko-dance.mp3" },
  { id: "ghvsng", title: "GH vs NG Vibe", artist: "BenKraft Instrumental", src: "/music/gh-vs-ng.mp3" },
];

let ctx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

// Real HTML5 audio player for actual MP3 songs
let audioEl: HTMLAudioElement | null = null;
let customUrl: string | null = null;
let customTitle = "Your Song";
let currentTrack: MusicTrackId = "tlex";
let onTrackChangeCb: ((id: MusicTrackId) => void) | null = null;

const MUTE_KEY = "whot_muted";
const MUSIC_MUTE_KEY = "whot_music_muted";
const TRACK_KEY = "whot_music_track_v2";
const VOL_KEY = "whot_music_volume";

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) ctx = new AudioCtx();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  if (!noiseBuffer) {
    const len = Math.floor(ctx.sampleRate * 1.5);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, white * 0.62 + (b0 + b1 + b2) * 1.8));
    }
  }
  return ctx;
}

function getSfxCtx(): AudioContext | null {
  if (isMuted()) return null;
  return ensureCtx();
}

export function isMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // ignore storage failures
  }
}

export function isMusicMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUSIC_MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function getMusicVolume(): number {
  if (typeof window === "undefined") return 0.35;
  try {
    const raw = window.localStorage.getItem(VOL_KEY);
    if (raw === null || raw === "") return 0.35;
    const v = Number(raw);
    if (Number.isFinite(v) && v >= 0 && v <= 1) return v;
  } catch {
    // ignore
  }
  return 0.35;
}

export function setMusicVolume(volume: number) {
  const clamped = Math.max(0, Math.min(1, volume));
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(VOL_KEY, String(clamped));
    } catch {
      // ignore
    }
  }
  if (audioEl) audioEl.volume = clamped;
}

export function getSavedTrack(): Exclude<MusicTrackId, "custom"> {
  if (typeof window === "undefined") return "tlex";
  try {
    const saved = window.localStorage.getItem(TRACK_KEY);
    if (saved && MUSIC_TRACKS.some((t) => t.id === saved)) {
      return saved as Exclude<MusicTrackId, "custom">;
    }
  } catch {
    // ignore
  }
  return "tlex";
}

export function getCustomTrackTitle(): string {
  return customTitle;
}

export function hasCustomTrack(): boolean {
  return Boolean(customUrl);
}

export function onTrackChange(cb: ((id: MusicTrackId) => void) | null) {
  onTrackChangeCb = cb;
}

function getAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.preload = "auto";
    audioEl.volume = getMusicVolume();
    audioEl.addEventListener("ended", () => {
      // Auto-advance smoothly to the next song in the playlist
      if (currentTrack === "custom") {
        audioEl?.play().catch(() => {});
        return;
      }
      const idx = MUSIC_TRACKS.findIndex((t) => t.id === currentTrack);
      const next = MUSIC_TRACKS[(idx + 1) % MUSIC_TRACKS.length];
      setMusicTrack(next.id);
      onTrackChangeCb?.(next.id);
    });
  }
  return audioEl;
}

function resolveSrc(id: MusicTrackId): string {
  if (id === "custom" && customUrl) return customUrl;
  return (MUSIC_TRACKS.find((t) => t.id === id) ?? MUSIC_TRACKS[0]).src;
}

export function startMusic(trackId?: MusicTrackId) {
  if (typeof window === "undefined" || isMusicMuted()) return;
  const el = getAudio();
  if (!el) return;
  const target = trackId ?? getSavedTrack();
  const src = resolveSrc(target);
  currentTrack = target;
  if (!el.src.endsWith(src) && el.src !== src) {
    el.src = src;
  }
  el.volume = getMusicVolume();
  el.play().catch(() => {
    // browser autoplay policy will retry on next gesture
  });
}

export function setMusicTrack(id: MusicTrackId) {
  currentTrack = id;
  if (typeof window !== "undefined") {
    try {
      if (id !== "custom") window.localStorage.setItem(TRACK_KEY, id);
      window.localStorage.setItem(MUSIC_MUTE_KEY, "0");
    } catch {
      // ignore
    }
  }
  const el = getAudio();
  if (!el) return;
  el.src = resolveSrc(id);
  el.currentTime = 0;
  el.volume = getMusicVolume();
  el.play().catch(() => {});
}

export function loadCustomSong(file: File): string {
  if (customUrl) URL.revokeObjectURL(customUrl);
  customUrl = URL.createObjectURL(file);
  customTitle = file.name.replace(/\.[^.]+$/, "").slice(0, 28) || "Your Song";
  setMusicTrack("custom");
  return customTitle;
}

export function setMusicMuted(muted: boolean) {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(MUSIC_MUTE_KEY, muted ? "1" : "0");
    } catch {
      // ignore
    }
  }
  if (muted) {
    stopMusic();
  } else {
    startMusic(currentTrack);
  }
}

export function stopMusic() {
  if (audioEl) {
    audioEl.pause();
  }
}

// ---------------------------------------------------------------------------
// Realistic Physical Card Foley SFX (Web Audio filtered cardstock noise)
// ---------------------------------------------------------------------------

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function filteredNoise(
  ac: AudioContext,
  startOffset: number,
  duration: number,
  volume: number,
  filterType: BiquadFilterType,
  freqStart: number,
  freqEnd: number,
  q = 1.0,
  attack = 0.004,
) {
  if (!noiseBuffer) return;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  const maxStart = Math.max(0, noiseBuffer.duration - duration - 0.02);
  const bufOffset = Math.random() * maxStart;

  const filter = ac.createBiquadFilter();
  filter.type = filterType;
  const t0 = ac.currentTime + startOffset;
  filter.frequency.setValueAtTime(freqStart, t0);
  if (freqEnd !== freqStart) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
  }
  filter.Q.value = q;

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start(t0, bufOffset, duration + 0.02);
}

function tone(
  ac: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = "triangle",
  endFreq?: number,
) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  const t0 = ac.currentTime + startOffset;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.009);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.03);
}

/** Crisp physical cardstock snap + soft felt table slap */
export function playCardSound() {
  const ac = getSfxCtx();
  if (!ac) return;
  const v = rand(0.9, 1.12);
  filteredNoise(ac, 0, 0.038, 0.24 * v, "bandpass", 1900 * v, 4200 * v, 1.4, 0.006);
  filteredNoise(ac, 0.016, 0.018, 0.34 * v, "highpass", 3100 * v, 2400 * v, 0.8, 0.0015);
  filteredNoise(ac, 0.014, 0.048, 0.32 * v, "lowpass", 420 * v, 150, 0.7, 0.002);
}

/** Realistic paper-on-paper slide off the top of a card stack */
export function playDrawSound(count = 1) {
  const ac = getSfxCtx();
  if (!ac) return;
  const n = Math.min(4, Math.max(1, count));
  for (let i = 0; i < n; i++) {
    const off = i * rand(0.095, 0.118);
    const v = rand(0.9, 1.14);
    filteredNoise(ac, off, 0.085, 0.26 * v, "bandpass", 3200 * v, 1550 * v, 1.25, 0.012);
    filteredNoise(ac, off + 0.058, 0.022, 0.18 * v, "highpass", 2800 * v, 2200 * v, 0.9, 0.002);
    filteredNoise(ac, off + 0.01, 0.06, 0.12 * v, "bandpass", 950 * v, 620 * v, 0.8, 0.008);
  }
}

/** Quick crisp riffle shuffle when a new round is dealt */
export function playShuffleSound() {
  const ac = getSfxCtx();
  if (!ac) return;
  const flaps = 7;
  for (let i = 0; i < flaps; i++) {
    const off = i * rand(0.036, 0.048);
    const v = rand(0.85, 1.12);
    filteredNoise(ac, off, 0.024, 0.22 * v, "bandpass", 2100 * v, 3400 * v, 1.5, 0.002);
    filteredNoise(ac, off + 0.008, 0.022, 0.14 * v, "lowpass", 520, 220, 0.7, 0.002);
  }
  filteredNoise(ac, flaps * 0.048 + 0.05, 0.04, 0.22, "lowpass", 360, 140, 0.8, 0.002);
}

/** Subtle special-card cue layered quietly behind the card snap */
export function playSpecialSound(kind: "hold" | "attack" | "skip" | "market" | "whot") {
  const ac = getSfxCtx();
  if (!ac) return;
  if (kind === "hold") {
    tone(ac, 440, 0.035, 0.14, 0.055, "sine");
    tone(ac, 554.37, 0.1, 0.18, 0.05, "sine");
  } else if (kind === "attack") {
    filteredNoise(ac, 0.02, 0.075, 0.28, "lowpass", 650, 190, 0.9, 0.002);
    tone(ac, 196, 0.03, 0.16, 0.08, "triangle", 146.83);
  } else if (kind === "skip") {
    filteredNoise(ac, 0.02, 0.07, 0.2, "bandpass", 1500, 620, 1.6, 0.003);
    tone(ac, 392, 0.035, 0.12, 0.05, "sine", 261.63);
  } else if (kind === "market") {
    tone(ac, 392, 0.04, 0.11, 0.045, "sine");
    tone(ac, 493.88, 0.1, 0.11, 0.045, "sine");
    tone(ac, 587.33, 0.16, 0.18, 0.05, "sine");
  } else if (kind === "whot") {
    tone(ac, 523.25, 0.04, 0.16, 0.045, "sine");
    tone(ac, 659.25, 0.09, 0.18, 0.045, "sine");
    tone(ac, 783.99, 0.14, 0.24, 0.05, "sine");
  }
}

/** Soft single-finger cardstock tap when it becomes your turn */
export function playTurnSound() {
  const ac = getSfxCtx();
  if (!ac) return;
  filteredNoise(ac, 0, 0.026, 0.18, "bandpass", 1300, 900, 1.8, 0.002);
  filteredNoise(ac, 0, 0.032, 0.16, "lowpass", 360, 160, 0.8, 0.002);
}

/** Celebratory win fanfare */
export function playWinSound() {
  const ac = getSfxCtx();
  if (!ac) return;
  const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
  const times = [0, 0.09, 0.18, 0.27, 0.41, 0.5, 0.62];
  const durs = [0.16, 0.16, 0.16, 0.22, 0.12, 0.18, 0.55];
  notes.forEach((n, i) => tone(ac, n, times[i], durs[i], 0.13, "triangle"));
  tone(ac, 1046.5, 0.62, 0.6, 0.07, "sine");
  tone(ac, 1567.98, 0.66, 0.55, 0.06, "sine");
}

/** Soft descending chord when someone else wins */
export function playLoseSound() {
  const ac = getSfxCtx();
  if (!ac) return;
  tone(ac, 392, 0, 0.18, 0.09, "triangle", 349.23);
  tone(ac, 349.23, 0.16, 0.2, 0.09, "triangle", 293.66);
  tone(ac, 293.66, 0.34, 0.4, 0.1, "triangle", 220);
}

/** Quiet tactile card-tap for UI buttons */
export function playClickSound() {
  const ac = getSfxCtx();
  if (!ac) return;
  filteredNoise(ac, 0, 0.018, 0.14, "bandpass", 2400, 1400, 1.4, 0.002);
}

/** Crisp clock tick for the final 5 seconds of your turn */
export function playTickSound(urgent = false) {
  const ac = getSfxCtx();
  if (!ac) return;
  filteredNoise(ac, 0, 0.018, urgent ? 0.24 : 0.14, "bandpass", urgent ? 2600 : 1800, 1200, 2.2, 0.0015);
  tone(ac, urgent ? 920 : 660, 0, 0.045, urgent ? 0.07 : 0.04, "sine");
}
