/* Creates REAL AI-generated profile photos (not illustrations) with the OpenAI image API and
   saves them into public/avatars/<male|female>/<online|offline>/NN.jpg  -> the server uses them automatically
   (photos win over the .svg illustrations; delete the .svg files if you like).

   Usage:   set OPENAI_API_KEY=sk-...         (Windows)   |   export OPENAI_API_KEY=sk-...
            npm i -D sharp                    (optional: resizes to 400px so pages stay fast)
            node tools/generate-ai-photos.js            -> 253 per group = 1012 photos (one per tutor)
            node tools/generate-ai-photos.js 3          -> quick test: 3 per group (12 photos)
   Cost: about 1012 images (check OpenAI pricing first); use IMAGE_QUALITY=low (default) to keep it cheap. Env: IMAGE_MODEL (default gpt-image-1).
   NOTE: not run here (the build sandbox cannot reach the OpenAI API) - try with 2-3 images first. */
const fs = require('fs');
const path = require('path');

const KEY = process.env.OPENAI_API_KEY;
if (!KEY) { console.error('Set OPENAI_API_KEY first.'); process.exit(1); }
const PER = Number(process.argv[2]) || 253;     // 253 x 4 groups = 1012 photos, one per tutor
const MODEL = process.env.IMAGE_MODEL || 'gpt-image-1';
const QUALITY = process.env.IMAGE_QUALITY || 'low';
let sharp = null; try { sharp = require('sharp'); } catch (e) { /* optional */ }

const AGES = { male: ['in his mid 20s', 'in his late 20s', 'in his 30s', 'in his 40s'], female: ['in her mid 20s', 'in her late 20s', 'in her 30s', 'in her 40s'] };
const LOOKS = {
  male: ['short black hair', 'neat side-parted hair', 'short beard', 'glasses and short hair', 'clean-shaven with wavy hair', 'light stubble'],
  female: ['long black hair', 'shoulder-length hair', 'glasses and a ponytail', 'a colourful hijab', 'hair in a neat bun', 'a dupatta over her shoulders']
};
const CLOTHES = ['a light-blue formal shirt', 'a white shirt', 'a smart casual blazer', 'a simple kurta', 'a plain polo shirt', 'a pastel top'];
const SCENE = {
  online: 'sitting at a desk with a laptop and wearing a headset, friendly expression as if on a video call, softly blurred bright home-office background',
  offline: 'standing in a bright classroom holding a notebook, friendly confident expression, softly blurred whiteboard and bookshelf background'
};
const TONES = ['fair', 'light brown', 'medium brown', 'warm brown', 'olive'];
const MOODS = ['a warm smile', 'a calm friendly smile', 'a confident look', 'a gentle smile', 'a cheerful expression'];
const LIGHT = ['soft window light', 'warm afternoon light', 'bright neutral daylight', 'soft studio light'];
const FACES = ['round', 'oval', 'slim', 'square-jawed', 'heart-shaped'];
const pick = (a, i) => a[i % a.length];
// strides differ per list, so the combination (age / look / clothes / skin / mood / light) rarely repeats across 253 photos
const prompt = (g, mode, i) =>
  `Realistic professional head-and-shoulders portrait photo of a Bangladeshi ${g === 'male' ? 'man' : 'woman'} aged ${23 + (i * 7) % 26}, ${pick(FACES, i * 17 + 5)} face, ${pick(TONES, i * 3 + 1)} skin, ${pick(LOOKS[g], i * 5 + 1)}, wearing ${pick(CLOTHES, i * 7 + 2)}, ${pick(MOODS, i * 11 + 3)}, ${SCENE[mode]}. ` +
  `${pick(LIGHT, i * 13 + 4)}, natural skin texture, shallow depth of field, looking at the camera, centered face, square framing. A private tutor profile picture. No text, no watermark.`;

async function one(g, mode, i) {
  const file = path.join(__dirname, '..', '..', 'frontend', 'avatars', g, mode, String(i).padStart(2, '0') + '.jpg');
  if (fs.existsSync(file)) return;                       // resume-friendly
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY },
    body: JSON.stringify({ model: MODEL, prompt: prompt(g, mode, i), size: '1024x1024', quality: QUALITY, n: 1 })
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data.error && data.error.message) || res.statusText);
  let buf = Buffer.from(data.data[0].b64_json, 'base64');
  if (sharp) buf = await sharp(buf).resize(400, 400).jpeg({ quality: 82 }).toBuffer();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);                           // (without sharp this is the original PNG data saved as .jpg - install sharp)
  console.log('saved', path.relative(process.cwd(), file));
}

(async () => {
  for (const g of ['male', 'female']) for (const mode of ['online', 'offline']) for (let i = 0; i < PER; i++) {
    try { await one(g, mode, i); } catch (e) { console.error(`✗ ${g}/${mode}/${i}: ${e.message}`); }
  }
  console.log('Done. Restart the server to use the new photos.');
})();
