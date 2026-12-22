interface BuzzBoltIconProps {
  className?: string;
}

export function BuzzBoltIcon({ className = 'w-6 h-6' }: BuzzBoltIconProps) {
  return (
    <svg
      viewBox="0 0 28 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="buzzBoltGrad" x1="14" y1="0" x2="14" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00c8ff" />
          <stop offset="52%" stopColor="#0077ff" />
          <stop offset="100%" stopColor="#0052d4" />
        </linearGradient>
      </defs>
      <path
        d="M16.8 1.2L4.2 17.6h8.7L10.4 30.8l13.4-17.2h-8.9L16.8 1.2z"
        fill="url(#buzzBoltGrad)"
        stroke="#e0f7ff"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}
