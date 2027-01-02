export type ActiveSession = { code: string; sessionId: string };

const SESSION_KEY = "whot_active_session";

export function saveActiveSession(session: ActiveSession) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function getActiveSession(): ActiveSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveSession>;
    if (typeof parsed.code === "string" && typeof parsed.sessionId === "string") {
      return { code: parsed.code, sessionId: parsed.sessionId };
    }
  } catch {
    // ignore parse errors
  }
  return null;
}

export function clearActiveSession() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}
