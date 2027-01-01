export default function Logo({ size = 50 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="brand-logo"
      aria-hidden="true"
    >
      {/* Badge base */}
      <circle cx="40" cy="40" r="37" fill="#5e0d1a" stroke="#22110f" strokeWidth="4" />
      <circle cx="40" cy="40" r="31.5" fill="#8c1d2c" stroke="#ffc61a" strokeWidth="2.2" />

      {/* Back left card (Star card) */}
      <g transform="rotate(-14 31 44)">
        <rect x="17" y="25" width="27" height="39" rx="5" fill="#fff4cf" stroke="#22110f" strokeWidth="2.6" />
        <text x="22" y="34" fill="#8c1d2c" fontSize="8" fontWeight="900" fontFamily="system-ui, sans-serif">5</text>
        <path
          d="M30.5 39l2 4.3 4.7.5-3.5 3.2 1 4.6-4.2-2.4-4.2 2.4 1-4.6-3.5-3.2 4.7-.5z"
          fill="#8c1d2c"
        />
      </g>

      {/* Front right card (Whot 20 card) */}
      <g transform="rotate(10 47 45)">
        <rect x="33" y="24" width="29" height="41" rx="5" fill="#fffef9" stroke="#22110f" strokeWidth="2.8" />
        <text x="38" y="33.5" fill="#8c1d2c" fontSize="8" fontWeight="900" fontFamily="system-ui, sans-serif">20</text>
        <text
          x="47.5"
          y="53"
          textAnchor="middle"
          fill="#8c1d2c"
          fontSize="22"
          fontWeight="900"
          fontFamily="Impact, Arial Narrow, sans-serif"
        >
          W
        </text>
      </g>

      {/* Champion Golden Crown */}
      <path
        d="M25 22l4-10 11 7 11-7 4 10z"
        fill="#ffc61a"
        stroke="#22110f"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="14" r="2.2" fill="#fff9e8" />
      <circle cx="29" cy="12" r="2" fill="#fff9e8" />
      <circle cx="51" cy="12" r="2" fill="#fff9e8" />
    </svg>
  );
}
