import { useId } from "react";

export const fuentesEscena = [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" as const },
  { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Bricolage+Grotesque:opsz,wdth,wght@12..96,80,700..800&family=IBM+Plex+Mono:wght@400;500;600&display=swap" },
];

export function EscenaLogo() {
  const id = useId().replace(/:/g, "");
  return <span className="escena-logo" role="img" aria-label="Ración">
    <span aria-hidden>RACI</span>
    <svg viewBox="0 -20 100 120" className="escena-logo-plato" aria-hidden>
      <defs>
        <linearGradient id={`plato-${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--escena-bebida)" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="45" fill="var(--card)" stroke="var(--primary)" strokeWidth="6.5" />
      <circle cx="50" cy="50" r="35" fill="var(--accent)" />
      <path d="M15 50 H85 A35 35 0 0 1 15 50Z" fill={`url(#plato-${id})`} />
      <path d="M43 -7 L61 -15" stroke="var(--escena-bebida)" strokeWidth="7" strokeLinecap="round" />
    </svg>
    <span aria-hidden>N</span>
  </span>;
}