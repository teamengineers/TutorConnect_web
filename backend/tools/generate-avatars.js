/* Generates the tutor avatar illustrations (no network / AI service needed).
   Output: public/avatars/{male,female}/{online,offline}/NN.svg  (COUNT variants each)
   Online tutors  -> headset + laptop (video-call look), green status dot
   Offline tutors -> book + chalkboard (home-visit look), orange status dot
   Run:  npm run avatars        (safe to re-run; deterministic)                         */
const fs = require('fs');
const path = require('path');

const COUNT = 24;
const OUT = path.join(__dirname, '..', '..', 'frontend', 'avatars');

const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SKIN = ['#F5CBA7', '#EBB48A', '#DDA070', '#CF9363', '#B97A4E', '#9A6240'];
const HAIR = ['#1C1A1A', '#2A1A12', '#3B2314', '#4A3426', '#1B2430', '#5A3A22'];
const COOL = [['#DBEAFE', '#BFDBFE'], ['#E0F2FE', '#BAE6FD'], ['#EDE9FE', '#DDD6FE'], ['#DCFCE7', '#BBF7D0'], ['#CFFAFE', '#A5F3FC']];
const WARM = [['#FEF3C7', '#FDE68A'], ['#FFE4E6', '#FECDD3'], ['#FFEDD5', '#FED7AA'], ['#FCE7F3', '#FBCFE8'], ['#ECFCCB', '#D9F99D']];
const CLOTH_M = ['#2563EB', '#0F766E', '#7C3AED', '#334155', '#B45309', '#0369A1', '#BE123C', '#15803D'];
const CLOTH_F = ['#DB2777', '#7C3AED', '#0D9488', '#EA580C', '#2563EB', '#9333EA', '#E11D48', '#059669'];
const SCARF = ['#7C3AED', '#0F766E', '#BE185D', '#1D4ED8', '#B45309', '#334155', '#047857'];

function avatar(gender, mode, i) {
  const r = mulberry32((gender === 'female' ? 9001 : 1001) * 131 + (mode === 'online' ? 17 : 71) * 977 + i * 7919);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const skin = pick(SKIN), hair = pick(HAIR), [b1, b2] = pick(mode === 'online' ? COOL : WARM);
  const cloth = pick(gender === 'female' ? CLOTH_F : CLOTH_M);
  const darkSkin = '#00000022';
  const glasses = r() < 0.38;
  const style = Math.floor(r() * 4);
  const beard = gender === 'male' && r() < 0.4;
  const id = `${gender[0]}${mode[1]}${i}`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></linearGradient></defs>`;
  s += `<rect width="200" height="200" fill="url(#g${id})"/>`;

  /* ---- background props ---- */
  if (mode === 'online') {
    s += `<rect x="12" y="16" width="54" height="38" rx="6" fill="#fff" opacity=".85"/><circle cx="39" cy="31" r="7" fill="${b2}"/><path d="M27 48c2-8 22-8 24 0z" fill="${b2}"/><rect x="12" y="16" width="54" height="38" rx="6" fill="none" stroke="#93C5FD" stroke-width="2"/>`;
  } else {
    s += `<rect x="10" y="14" width="62" height="42" rx="4" fill="#14532D"/><rect x="10" y="14" width="62" height="42" rx="4" fill="none" stroke="#A16207" stroke-width="3"/><path d="M18 26h28M18 35h38M18 44h20" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/>`;
  }

  /* ---- hair / scarf behind the head ---- */
  if (gender === 'female') {
    if (style === 3) { const sc = pick(SCARF); s += `<path d="M58 96C54 48 146 48 142 96C142 128 132 150 100 152C68 150 58 128 58 96Z" fill="${sc}"/>`; }
    else if (style === 0) s += `<path d="M62 92C58 44 142 44 138 92L146 160H54Z" fill="${hair}"/>`;
    else if (style === 1) s += `<path d="M64 96C58 46 142 46 136 96C138 112 134 120 128 124H72C66 120 62 112 64 96Z" fill="${hair}"/>`;
    else s += `<circle cx="100" cy="46" r="15" fill="${hair}"/>`;
  }

  /* ---- body ---- */
  s += `<path d="M18 200C18 156 56 142 100 142C144 142 182 156 182 200Z" fill="${cloth}"/>`;
  if (gender === 'male') {
    const outfit = Math.floor(r() * 3);
    if (outfit === 0) s += `<path d="M78 144L100 176L122 144L112 140H88Z" fill="#fff"/><path d="M96 146l4 5 4-5-4 22z" fill="#1E293B"/>`;       // shirt + tie
    else if (outfit === 1) s += `<path d="M82 142L100 168L118 142Z" fill="#F1F5F9"/><path d="M58 150L82 142 100 200 40 200Z M142 150L118 142 100 200 160 200Z" fill="#00000022"/>`; // blazer
    else s += `<path d="M84 142Q100 158 116 142" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>`;                                      // kurta
  } else {
    s += style === 3 ? `<path d="M64 142C80 156 120 156 136 142L150 200H50Z" fill="${pick(SCARF)}" opacity=".9"/>`
                     : `<path d="M82 142Q100 160 118 142" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>`;
  }
  /* neck + ears + face */
  s += `<rect x="86" y="118" width="28" height="30" rx="10" fill="${skin}"/><rect x="86" y="130" width="28" height="12" fill="${darkSkin}"/>`;
  s += `<ellipse cx="68" cy="96" rx="6" ry="9" fill="${skin}"/><ellipse cx="132" cy="96" rx="6" ry="9" fill="${skin}"/>`;
  s += `<ellipse cx="100" cy="92" rx="31" ry="37" fill="${skin}"/>`;

  /* ---- hair on top ---- */
  if (gender === 'male') {
    if (style === 0) s += `<path d="M68 88C62 46 138 46 132 88C128 70 116 62 100 62C84 62 72 70 68 88Z" fill="${hair}"/>`;
    else if (style === 1) s += `<path d="M68 88C60 48 140 44 132 88C130 74 122 66 108 66C92 64 78 72 68 88Z" fill="${hair}"/><path d="M70 74C86 60 112 58 132 74" stroke="${hair}" stroke-width="5" fill="none"/>`;
    else if (style === 2) s += [[72, 64], [84, 55], [100, 52], [116, 55], [128, 64], [76, 76], [124, 76]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="${hair}"/>`).join('');
    else s += `<path d="M70 82C70 52 130 52 130 82C122 68 78 68 70 82Z" fill="${hair}" opacity=".9"/>`;
    if (beard) s += `<path d="M69 96C70 134 130 134 131 96C126 114 114 120 100 120C86 120 74 114 69 96Z" fill="${hair}" opacity=".92"/><path d="M88 108Q100 104 112 108" stroke="${hair}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  } else if (style === 3) {
    s += `<path d="M66 92C64 54 136 54 134 92C128 78 118 70 100 70C82 70 72 78 66 92Z" fill="${pick(SCARF)}"/>`;
  } else if (style === 2) {
    s += `<path d="M69 88C66 56 134 56 131 88C124 72 112 66 100 66C88 66 76 72 69 88Z" fill="${hair}"/>`;
  } else {
    s += `<path d="M68 92C64 52 136 52 132 92C126 76 116 66 100 64C84 66 74 76 68 92Z" fill="${hair}"/>`;
  }

  /* ---- face details ---- */
  s += `<path d="M82 85q7-5 14 0M104 85q7-5 14 0" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  s += `<circle cx="89" cy="94" r="3.4" fill="#1F2937"/><circle cx="111" cy="94" r="3.4" fill="#1F2937"/>`;
  s += `<path d="M100 98q-4 10 1 13" stroke="#00000033" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  s += beard ? `<path d="M91 116q9 7 18 0" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/>`
             : `<path d="M90 112q10 9 20 0" stroke="#B4533F" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  if (gender === 'female') s += `<circle cx="80" cy="106" r="5" fill="#F472B6" opacity=".28"/><circle cx="120" cy="106" r="5" fill="#F472B6" opacity=".28"/>`;
  if (glasses) s += `<circle cx="89" cy="94" r="10" fill="#fff" fill-opacity=".18" stroke="#1F2937" stroke-width="2.4"/><circle cx="111" cy="94" r="10" fill="#fff" fill-opacity=".18" stroke="#1F2937" stroke-width="2.4"/><path d="M99 93h2M79 92l-9-3M121 92l9-3" stroke="#1F2937" stroke-width="2.4" fill="none"/>`;

  /* ---- mode props (foreground) ---- */
  if (mode === 'online') {
    s += `<path d="M66 92C62 40 138 40 134 92" stroke="#1E293B" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="60" y="86" width="12" height="22" rx="6" fill="#1E293B"/><rect x="128" y="86" width="12" height="22" rx="6" fill="#1E293B"/><path d="M66 106C66 124 86 122 94 118" stroke="#1E293B" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="96" cy="118" r="4" fill="#EF4444"/>`;
    s += `<path d="M40 200l10-36h100l10 36z" fill="#CBD5E1"/><rect x="50" y="160" width="100" height="6" rx="3" fill="#94A3B8"/><circle cx="100" cy="184" r="5" fill="#fff" opacity=".9"/>`;
    s += `<circle cx="164" cy="158" r="12" fill="#22C55E" stroke="#fff" stroke-width="4"/>`;
  } else {
    const bc = pick(['#B91C1C', '#1D4ED8', '#047857', '#7C2D12', '#6D28D9']);
    s += `<path d="M48 200V168L100 176 152 168V200Z" fill="${bc}"/><path d="M100 176V200" stroke="#00000055" stroke-width="3"/><path d="M52 170L100 178 148 170" stroke="#fff" stroke-width="3" fill="none" opacity=".85"/><path d="M60 182L96 188M104 188L140 182" stroke="#fff" stroke-width="2" opacity=".5"/>`;
    s += `<path d="M70 144L150 200" stroke="#92400E" stroke-width="6" opacity=".55"/>`;
    s += `<circle cx="164" cy="158" r="12" fill="#F59E0B" stroke="#fff" stroke-width="4"/>`;
  }
  return s + '</svg>';
}

let n = 0;
for (const gender of ['male', 'female']) for (const mode of ['online', 'offline']) {
  const dir = path.join(OUT, gender, mode);
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; i < COUNT; i++) { fs.writeFileSync(path.join(dir, String(i).padStart(2, '0') + '.svg'), avatar(gender, mode, i)); n++; }
}
console.log(`✅ ${n} avatars written to public/avatars (male/female × online/offline × ${COUNT})`);
