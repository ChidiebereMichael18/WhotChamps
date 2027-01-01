import { useId } from "react";
import { resolveAvatar } from "../lib/avatars";

function PortraitArt({ id }: { id: string }) {
  switch (id) {
    case "crown": // Royal Ace
      return (
        <>
          <path d="M14 64c2-12 10-16 18-16s16 4 18 16" fill="#4c1d95" />
          <path d="M24 49l8 7 8-7" fill="none" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />
          <rect x="27" y="40" width="10" height="9" rx="3" fill="#8d5524" />
          <circle cx="32" cy="31" r="13" fill="#a56431" />
          <path d="M19 29c0-8 5-13 13-13s13 5 13 13c-3-4-8-6-13-6s-10 2-13 6z" fill="#1f1412" />
          <path d="M21 19l3-8 8 5 8-5 3 8z" fill="#facc15" stroke="#92400e" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="32" cy="14" r="1.8" fill="#ef4444" />
          <circle cx="27" cy="31" r="2" fill="#1f1412" />
          <circle cx="37" cy="31" r="2" fill="#1f1412" />
          <path d="M27 36.5c2.2 2.4 7.8 2.4 10 0" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" />
        </>
      );
    case "lion": // Goldie
      return (
        <>
          <path d="M14 64c2-12 10-16 18-16s16 4 18 16" fill="#fff7ed" />
          <circle cx="21" cy="24" r="8" fill="#1f1412" />
          <circle cx="43" cy="24" r="8" fill="#1f1412" />
          <circle cx="32" cy="19" r="9" fill="#1f1412" />
          <rect x="27" y="40" width="10" height="9" rx="3" fill="#6b3e1b" />
          <circle cx="32" cy="31" r="13" fill="#824c23" />
          <circle cx="26.5" cy="30" r="4.6" fill="#111827" stroke="#facc15" strokeWidth="1.6" />
          <circle cx="37.5" cy="30" r="4.6" fill="#111827" stroke="#facc15" strokeWidth="1.6" />
          <line x1="31.1" y1="30" x2="32.9" y2="30" stroke="#facc15" strokeWidth="1.6" />
          <path d="M27.5 37.2c2.2 2.2 6.8 2.2 9 0" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case "fire": // Blaze
      return (
        <>
          <path d="M13 64c2-12 10-16 19-16s17 4 19 16" fill="#111827" />
          <path d="M25 49l7 10 7-10" fill="#fb923c" />
          <rect x="27" y="40" width="10" height="9" rx="3" fill="#c68642" />
          <circle cx="32" cy="31" r="13" fill="#d99a59" />
          <path d="M19 28l2-10 6 4 5-9 5 9 6-4 2 10c-4-4-8-5-13-5s-9 1-13 5z" fill="#1c1917" />
          <rect x="20" y="27" width="24" height="7" rx="3.5" fill="#18181b" />
          <path d="M22 29h8v3h-8z" fill="#38bdf8" opacity="0.85" />
          <path d="M34 29h8v3h-8z" fill="#38bdf8" opacity="0.85" />
          <path d="M28 38c2.2 1.6 5.8 1.6 8 0" fill="none" stroke="#451a03" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case "bolt": // Spark
      return (
        <>
          <path d="M14 64c2-12 10-16 18-16s16 4 18 16" fill="#06b6d4" />
          <path d="M27 48l5 9 5-9" fill="#0e7490" />
          <rect x="27" y="40" width="10" height="9" rx="3" fill="#e0ac69" />
          <circle cx="32" cy="31" r="13" fill="#f1c27d" />
          <path d="M19 28c0-9 5-13 13-13s13 4 13 13c-3-4-8-5-13-5s-10 1-13 5z" fill="#1e293b" />
          <path d="M17 30c0-10 6-17 15-17s15 7 15 17" fill="none" stroke="#facc15" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="14" y="26" width="6" height="11" rx="3" fill="#0f172a" stroke="#facc15" strokeWidth="1.4" />
          <rect x="44" y="26" width="6" height="11" rx="3" fill="#0f172a" stroke="#facc15" strokeWidth="1.4" />
          <circle cx="27" cy="31" r="2" fill="#1e293b" />
          <circle cx="37" cy="31" r="2" fill="#1e293b" />
          <path d="M27 36.5c2 2.4 8 2.4 10 0" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    case "star": // Nova
      return (
        <>
          <path d="M14 64c2-12 10-16 18-16s16 4 18 16" fill="#c084fc" />
          <circle cx="19" cy="18" r="7" fill="#1f1412" />
          <circle cx="45" cy="18" r="7" fill="#1f1412" />
          <rect x="27" y="40" width="10" height="9" rx="3" fill="#6b3e1b" />
          <circle cx="32" cy="31" r="13" fill="#7c4a21" />
          <path d="M19 28c1-8 6-12 13-12s12 4 13 12c-4-3-8-4-13-4s-9 1-13 4z" fill="#1f1412" />
          <circle cx="19" cy="35" r="2.6" fill="#facc15" />
          <circle cx="45" cy="35" r="2.6" fill="#facc15" />
          <circle cx="27" cy="31" r="2.1" fill="#1f1412" />
          <circle cx="37" cy="31" r="2.1" fill="#1f1412" />
          <circle cx="27.7" cy="30.2" r="0.7" fill="#fff" />
          <circle cx="37.7" cy="30.2" r="0.7" fill="#fff" />
          <path d="M27 36.6c2.5 2.5 7.5 2.5 10 0" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case "tiger": // Koda
      return (
        <>
          <path d="M14 64c2-12 10-16 18-16s16 4 18 16" fill="#facc15" />
          <path d="M27 48v10M37 48v10" stroke="#713f12" strokeWidth="2" strokeLinecap="round" />
          <rect x="27" y="40" width="10" height="9" rx="3" fill="#9c6234" />
          <circle cx="32" cy="31" r="13" fill="#b47542" />
          <path d="M18 26c0-8 6-13 14-13s14 5 14 13z" fill="#0f172a" />
          <path d="M18 26h29c1.5 0 2 2.5-1 3H18z" fill="#1e293b" />
          <circle cx="32" cy="19" r="3" fill="#facc15" />
          <circle cx="27" cy="33" r="2" fill="#1f1412" />
          <circle cx="37" cy="33" r="2" fill="#1f1412" />
          <path d="M28 38c2 1.6 6 1.6 8 0" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
        </>
      );
    case "eagle": // Shade
      return (
        <>
          <path d="M14 64c2-12 10-16 18-16s16 4 18 16" fill="#f8fafc" />
          <path d="M24 49l8 6 8-6" fill="#0f172a" />
          <rect x="27" y="40" width="10" height="9" rx="3" fill="#5c3317" />
          <circle cx="32" cy="31" r="13" fill="#6f401f" />
          <path d="M20 26c0-7 5-12 12-12s12 5 12 12c-4-3-8-4-12-4s-8 1-12 4z" fill="#09090b" />
          <path d="M21 29h10l-1 5c-1 2-6 2-8 0z" fill="#09090b" stroke="#cbd5e1" strokeWidth="1.1" />
          <path d="M33 29h10l-1 5c-1 2-6 2-8 0z" fill="#09090b" stroke="#cbd5e1" strokeWidth="1.1" />
          <line x1="31" y1="30" x2="33" y2="30" stroke="#cbd5e1" strokeWidth="1.3" />
          <path d="M28 38c2 1.5 6 1 8-0.5" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
        </>
      );
    case "gem": // Luna
      return (
        <>
          <path d="M14 64c2-12 10-16 18-16s16 4 18 16" fill="#fb7185" />
          <path d="M17 33c0-13 6-19 15-19s15 6 15 19v13H17z" fill="#1e1b4b" />
          <rect x="27" y="40" width="10" height="9" rx="3" fill="#e6b18a" />
          <circle cx="32" cy="31" r="12.5" fill="#f3c6a5" />
          <path d="M19 29c2-7 8-10 15-10 5 0 9 2 11 6-4-1-9-2-14-1-5 1-9 3-12 5z" fill="#1e1b4b" />
          <path d="M39 20l2-2 2 2-2 2z" fill="#38bdf8" />
          <circle cx="27" cy="32" r="2" fill="#1e1b4b" />
          <circle cx="37" cy="32" r="2" fill="#1e1b4b" />
          <circle cx="24" cy="35" r="2" fill="#fb7185" opacity="0.45" />
          <circle cx="40" cy="35" r="2" fill="#fb7185" opacity="0.45" />
          <path d="M28 37c2 2 6 2 8 0" fill="none" stroke="#881337" strokeWidth="1.9" strokeLinecap="round" />
        </>
      );
    case "sprout": // Easy Bot
      return (
        <>
          <line x1="32" y1="16" x2="32" y2="9" stroke="#14532d" strokeWidth="3" strokeLinecap="round" />
          <path d="M32 10c4-4 9-3 9 2-4 3-8 1-9-2z" fill="#86efac" stroke="#14532d" strokeWidth="1.2" />
          <rect x="15" y="18" width="34" height="29" rx="10" fill="#f0fdf4" stroke="#14532d" strokeWidth="2.4" />
          <rect x="20" y="24" width="24" height="14" rx="5" fill="#14532d" />
          <path d="M25 32c1-2.5 3.5-2.5 4.5 0" fill="none" stroke="#86efac" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M34.5 32c1-2.5 3.5-2.5 4.5 0" fill="none" stroke="#86efac" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M27 42h10" stroke="#15803d" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="21" y="49" width="22" height="15" rx="6" fill="#22c55e" stroke="#14532d" strokeWidth="2" />
        </>
      );
    case "robot": // Hard Bot
      return (
        <>
          <line x1="23" y1="17" x2="19" y2="9" stroke="#431407" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="41" y1="17" x2="45" y2="9" stroke="#431407" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="19" cy="9" r="3" fill="#facc15" stroke="#431407" strokeWidth="1.5" />
          <circle cx="45" cy="9" r="3" fill="#facc15" stroke="#431407" strokeWidth="1.5" />
          <rect x="15" y="18" width="34" height="29" rx="8" fill="#e2e8f0" stroke="#431407" strokeWidth="2.4" />
          <rect x="19" y="25" width="26" height="11" rx="4" fill="#18181b" />
          <rect x="22" y="28" width="8" height="5" rx="1.5" fill="#fb923c" />
          <rect x="34" y="28" width="8" height="5" rx="1.5" fill="#fb923c" />
          <rect x="24" y="40" width="16" height="3.5" rx="1.5" fill="#431407" />
          <rect x="20" y="49" width="24" height="15" rx="6" fill="#9a3412" stroke="#431407" strokeWidth="2" />
        </>
      );
    case "skull": // Impossible Boss Bot
    default:
      return (
        <>
          <path d="M16 20l-5-10 11 5z" fill="#ef4444" stroke="#09090b" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M48 20l5-10-11 5z" fill="#ef4444" stroke="#09090b" strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="15" y="17" width="34" height="30" rx="9" fill="#18181b" stroke="#ef4444" strokeWidth="2.4" />
          <path d="M21 28l9 3-8 4z" fill="#ff3b3b" />
          <path d="M43 28l-9 3 8 4z" fill="#ff3b3b" />
          <circle cx="25.5" cy="31" r="1.4" fill="#fff" />
          <circle cx="38.5" cy="31" r="1.4" fill="#fff" />
          <path d="M24 41l4-2 4 2 4-2 4 2" fill="none" stroke="#fca5a5" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="19" y="49" width="26" height="15" rx="6" fill="#7f1d1d" stroke="#09090b" strokeWidth="2" />
        </>
      );
  }
}

export function AvatarArtwork({ id, size = 40 }: { id: string; size?: number }) {
  const uid = useId().replace(/:/g, "");
  const preset = resolveAvatar(id);
  const gradId = `av-grad-${uid}`;
  const clipId = `av-clip-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ display: "block", borderRadius: "999px" }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={preset.bgFrom} />
          <stop offset="100%" stopColor={preset.bgTo} />
        </linearGradient>
        <clipPath id={clipId}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="64" height="64" fill={`url(#${gradId})`} />
        <circle cx="14" cy="12" r="18" fill="#ffffff" opacity="0.09" />
        <PortraitArt id={preset.id} />
      </g>
    </svg>
  );
}

export default function Avatar({
  avatar,
  name,
  size = 40,
  className = "",
}: {
  avatar?: string;
  name: string;
  size?: number;
  className?: string;
}) {
  const preset = resolveAvatar(avatar, name);
  return (
    <span
      className={`avatar ${className}`}
      style={{ width: size, height: size }}
      title={preset.label}
      aria-hidden="true"
    >
      <AvatarArtwork id={preset.id} size={size - 4} />
    </span>
  );
}
