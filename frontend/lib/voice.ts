const VOICE_MUTE_KEY = "whot_voice_muted";

let cachedVoice: SpeechSynthesisVoice | null = null;

export function isVoiceMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(VOICE_MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setVoiceMuted(muted: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VOICE_MUTE_KEY, muted ? "1" : "0");
  } catch {
    // ignore storage errors
  }
  if (muted && typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function pickBestVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  if (cachedVoice) return cachedVoice;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  // Prefer Nigerian English, then lively GB/US natural voices, then any English voice
  const preferred =
    voices.find((v) => v.lang.toLowerCase() === "en-ng") ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en-gb") && /natural|google|libby|ryan/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en-us") && /natural|google|aria|guy|samantha/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en-gb")) ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en-us")) ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ||
    voices[0];

  cachedVoice = preferred ?? null;
  return cachedVoice;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoice = null;
    pickBestVoice();
  };
}

export function speakCallout(text: string, opts?: { interrupt?: boolean; rate?: number; pitch?: number }) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (isVoiceMuted()) return;
  const synth = window.speechSynthesis;
  try {
    if (synth.paused) synth.resume();
    if (opts?.interrupt !== false) synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voice = pickBestVoice();
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang;
    } else {
      utter.lang = "en-NG";
    }
    utter.rate = opts?.rate ?? 1.06;
    utter.pitch = opts?.pitch ?? 1.02;
    utter.volume = 0.92;
    synth.speak(utter);
  } catch {
    // ignore speech synthesis restrictions gracefully
  }
}

export function announceMove(
  log: string,
  opts?: { lastCardBy?: string | null; winner?: string | null; iWon?: boolean; isMyMove?: boolean },
) {
  if (opts?.winner) {
    const cleanWinner = opts.winner.replace(/\s+AI$/, "");
    speakCallout(
      opts.iWon
        ? `Check up! ${cleanWinner} don win!`
        : `Check up! ${opts.winner} wins.`,
      {
        interrupt: true,
        rate: opts.iWon ? 1.0 : 0.96,
        pitch: opts.iWon ? 1.08 : 0.9,
      },
    );
    return;
  }

  const phrases: string[] = [];

  if (/\(time up\)/i.test(log)) {
    phrases.push("Time up!");
  } else if (!opts?.isMyMove) {
    if (/Defended!\s*Pick\s*(\d+)/i.test(log)) {
      const m = log.match(/Pick\s*(\d+)/i);
      phrases.push(`Defended! Pick ${m ? m[1] : ""}!`);
    } else if (/Blocked!/i.test(log)) {
      phrases.push("Blocked!");
    } else if (/Pick two/i.test(log)) {
      phrases.push("Pick two!");
    } else if (/Pick three/i.test(log)) {
      phrases.push("Pick three!");
    } else if (/General market/i.test(log)) {
      phrases.push("Go market!");
    } else if (/Hold on/i.test(log)) {
      phrases.push("Hold on!");
    } else if (/Suspension/i.test(log)) {
      phrases.push("Suspension!");
    } else if (/I need (\w+)/i.test(log)) {
      const m = log.match(/I need (\w+)/i);
      if (m) phrases.push(`I need ${m[1]}!`);
    }
  }

  if (opts?.lastCardBy) {
    phrases.push("Last card!");
  }

  if (phrases.length) {
    speakCallout(phrases.join(" "), { interrupt: true });
  }
}
