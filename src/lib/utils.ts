export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function getGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Late night vibes';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Good night';
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function shuffleArray<T>(items: T[], keepFirst?: T): T[] {
  const list = keepFirst ? items.filter((item) => item !== keepFirst) : [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return keepFirst ? [keepFirst, ...list] : list;
}

export function generateGradientArtwork(seed: string, primary: string, secondary: string): string {
  const safeSeed = seed.replace(/[<>&'"]/g, '').slice(0, 2).toUpperCase() || 'VB';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${primary}" />
          <stop offset="55%" stop-color="#0b0614" />
          <stop offset="100%" stop-color="${secondary}" />
        </linearGradient>
        <radialGradient id="r" cx="0.28" cy="0.22" r="0.72">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.24" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="512" height="512" fill="url(#g)" />
      <rect width="512" height="512" fill="url(#r)" />
      <circle cx="380" cy="140" r="110" fill="${secondary}" fill-opacity="0.24" />
      <circle cx="136" cy="392" r="145" fill="${primary}" fill-opacity="0.22" />
      <circle cx="256" cy="256" r="132" fill="none" stroke="#ffffff" stroke-opacity="0.14" stroke-width="2" />
      <circle cx="256" cy="256" r="96" fill="none" stroke="#ffffff" stroke-opacity="0.1" stroke-width="1.5" />
      <text x="256" y="284" text-anchor="middle" fill="#ffffff" fill-opacity="0.92" font-family="Space Grotesk, Inter, sans-serif" font-size="88" font-weight="700" letter-spacing="-3">${safeSeed}</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
