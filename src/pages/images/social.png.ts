import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { profile } from '@/data/profile';

// 与页面主题相同的程序化点阵。在构建时写成 PNG，分享链接无需依赖 JS 或第三方服务。
const escapeXml = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const GET: APIRoute = async () => {
  const rows = Array.from({ length: 50 }, (_, row) => {
    const z = row / 49;
    const dots = Array.from({ length: 160 }, (_, i) => {
      const u = i / 159;
      const x = 405 + 850 * u + 60 * z;
      const peak = Math.exp(-(((u - 0.66 + 0.1 * z) / 0.2) ** 2 + ((z - 0.36) / 0.35) ** 2));
      const y = 359 + z * 272 - 226 * peak + 41 * Math.cos(11 * u + 6 * z) - 35 * Math.sin(12 * u - 4 * z);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1 + z).toFixed(2)}"/>`;
    }).join('');
    return `<g fill="${z < 0.33 ? '#70efff' : z < 0.6 ? '#3ad3ff' : '#4377ff'}" opacity="${(0.9 - z ** 3 * 0.8).toFixed(2)}">${dots}</g>`;
  }).join('');
  const title = escapeXml(profile.name);
  const topics = profile.interests
    .slice(0, 3)
    .map((i) => escapeXml(i.en))
    .join('   /   ');
  const size = Math.min(89, Math.floor(1120 / Math.max(profile.name.length, 1)));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
    <defs><linearGradient id="fade"><stop offset=".48" stop-color="#06080c"/><stop offset=".79" stop-color="#06080c" stop-opacity="0"/></linearGradient></defs>
    <rect width="1200" height="630" fill="#06080c"/>
    ${rows}
    <rect width="1200" height="630" fill="url(#fade)"/>
    <g transform="translate(80 72) scale(1.4)">
      <path d="M6 0h23l-2 5-16 16h10l-2 5H0l2-5L18 5H4z" fill="#fff"/>
      <path fill="#47ddfa" d="M31 0h6l-4 10h7l4-10h6L40 26h-6l4-11h-7l-4 11h-6z"/>
    </g>
    <text x="80" y="255" font-family="monospace" font-size="26" fill="#47ddfa">&gt;_ ${escapeXml(profile.greeting)}</text>
    <text x="74" y="365" font-family="sans-serif" font-size="${size}" font-weight="bold" letter-spacing="-4" fill="#f3f6fa">${title}<tspan fill="#47ddfa">.</tspan></text>
    <text x="80" y="440" font-family="sans-serif" font-size="23" fill="#c1c8d2">${topics}</text>
  </svg>`;
  const data = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(data), { headers: { 'Content-Type': 'image/png' } });
};
