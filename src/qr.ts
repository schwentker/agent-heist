import QRCode from 'qrcode';

// A hacker-friendly, slightly evil QR code that still scans: dark modules on paper, error correction H
// (30% of the code can be covered), finder eyes drawn as laser-red vault doors, and a grinning skull in a
// keyhole badge over the centre (about 6% of the area, well inside what H can lose).
export function styledQr(text: string): string {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'H' });
  const n = qr.modules.size, d = qr.modules.data;
  const q = 2, S = n + q * 2;
  const finder = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const c0 = n / 2, hole = n * 0.13;
  const inBadge = (r: number, c: number) => Math.hypot(r + 0.5 - c0, c + 0.5 - c0) < hole + 0.6;
  let dots = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!d[r * n + c] || finder(r, c) || inBadge(r, c)) continue;
    dots += `<rect x="${c + q + 0.06}" y="${r + q + 0.06}" width=".88" height=".88" rx=".22"/>`;
  }
  const eye = (r: number, c: number) => {
    const x = c + q, y = r + q;
    return `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.1" fill="none" stroke="#a3001f" stroke-width="1"/>` +
      `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".7" fill="#050807"/>`;
  };
  const cx = c0 + q, cy = c0 + q, R = hole;
  // skull: cranium, jaw, eye sockets with a red glint, nose, teeth
  const k = R / 3.2;
  const skull = `<g transform="translate(${cx} ${cy - k * 0.3}) scale(${k})">
    <path d="M-2.1 .9C-2.9-.2-2.6-2.6 0-2.7 2.6-2.6 2.9-.2 2.1.9V1.8H-2.1Z" fill="#19e68c"/>
    <rect x="-1.5" y="1.6" width="3" height="1.1" rx=".25" fill="#19e68c"/>
    <path d="M-.75 1.7v1M0 1.7v1M.75 1.7v1" stroke="#050807" stroke-width=".22"/>
    <ellipse cx="-.95" cy="-.25" rx=".62" ry=".7" fill="#050807"/><ellipse cx=".95" cy="-.25" rx=".62" ry=".7" fill="#050807"/>
    <circle cx="-.8" cy="-.35" r=".18" fill="#ff2a4f"/><circle cx="1.1" cy="-.35" r=".18" fill="#ff2a4f"/>
    <path d="M0 .45-.3 1.05H.3Z" fill="#050807"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" shape-rendering="geometricPrecision">
<rect width="${S}" height="${S}" fill="#f2f5ef"/>
<g fill="#050807">${dots}</g>
${eye(0, 0)}${eye(0, n - 7)}${eye(n - 7, 0)}
<circle cx="${cx}" cy="${cy}" r="${R}" fill="#050807"/><circle cx="${cx}" cy="${cy}" r="${R - 0.35}" fill="none" stroke="#ff2a4f" stroke-width=".25" stroke-dasharray=".6 .35"/>
${skull}
</svg>`;
}
