"use client";
import { useEffect, useRef, useState } from "react";
import Avatar from "./Avatar";

const CREATOR = {
  label: "MIKE",
  name: "Chidiebere Michael",
  handle: "@ChidiebereMichael18",
  bio: "Software engineer crafting applications, tools, and interactive experiences.",
  avatar: "crown",
  github: "https://github.com/ChidiebereMichael18",
  portfolio: "https://mikebytes.vercel.app",
  x: "",
  linkedin: "",
};

export default function BuiltByBadge() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open]);

  return (
    <div className="built-by-wrap" ref={wrapRef}>
      {open && (
        <div className="built-by-card" role="dialog" aria-label="About the creator">
          <div className="built-by-head">
            <Avatar avatar={CREATOR.avatar} name={CREATOR.name} size={42} />
            <div>
              <strong>{CREATOR.name}</strong>
              <small>{CREATOR.handle}</small>
            </div>
          </div>

          <p className="built-by-bio">{CREATOR.bio}</p>

          <div className="built-by-links">
            <a href={CREATOR.github} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 .5a12 12 0 0 0-3.79 23.4c.6.1.82-.26.82-.58v-2.02c-3.34.72-4.04-1.6-4.04-1.6-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.3.76-1.6-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.66 1.66.25 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.69.82.58A12 12 0 0 0 12 .5Z" />
              </svg>
            </a>
            {CREATOR.x && (
              <a href={CREATOR.x} target="_blank" rel="noreferrer" aria-label="X" title="X">
                𝕏
              </a>
            )}
            {CREATOR.linkedin && (
              <a href={CREATOR.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn">
                in
              </a>
            )}
            <a href={CREATOR.portfolio} target="_blank" rel="noreferrer" aria-label="Portfolio" title="mikebytes.vercel.app">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
            </a>
          </div>

          <div className="built-by-divider" />
          <div className="built-by-support">
            <span>Myhappr support widget slot</span>
            <small>Drop your embed here anytime</small>
          </div>

          <div className="built-by-foot">
            <a href={CREATOR.portfolio} target="_blank" rel="noreferrer">
              mikebytes.vercel.app →
            </a>
          </div>
        </div>
      )}

      <button
        type="button"
        className="built-by-pill"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Built by ${CREATOR.label}`}
      >
        <Avatar avatar={CREATOR.avatar} name={CREATOR.name} size={22} />
        <span>
          Built by <strong>{CREATOR.label}</strong>
        </span>
      </button>
    </div>
  );
}
