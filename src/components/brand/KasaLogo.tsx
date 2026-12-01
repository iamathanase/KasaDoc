export function KasaLogo({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="KasaDoc logo" xmlns="http://www.w3.org/2000/svg">
      <defs><clipPath id="kasa-logo-clip"><circle cx="32" cy="32" r="30" /></clipPath></defs>
      <circle cx="32" cy="32" r="30" fill="#2280CC" />
      <path d="M43 15 L70 58 L40 80 L18 41 Z" fill="#1F67A3" clipPath="url(#kasa-logo-clip)" />
      <g transform="rotate(40 32 32)">
        <rect x="29.6" y="22" width="4.8" height="26" rx="2.4" fill="#fff" />
        <rect x="27" y="10" width="10" height="20" rx="5" fill="#fff" />
        <rect x="29.5" y="16" width="5" height="8" rx="1.5" fill="#2280CC" />
        <rect x="27" y="13" width="10" height="1.2" fill="#2280CC" />
      </g>
    </svg>
  );
}
