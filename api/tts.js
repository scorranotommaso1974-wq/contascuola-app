// ============================================================================
// ContaScuola App v10 — Vercel Serverless Function: /api/tts
// Voce Neurale Naturale Italiana via Gemini 3.8 Flash-Lite TTS
// Usa LA STESSA GEMINI_API_KEY già configurata su Vercel (zero chiavi extra!)
// ============================================================================

const ALLOWED_VOICES = new Set(['Orus', 'Puck', 'Kore', 'Aoede', 'Charon', 'Fenrir', 'Leda', 'Zephyr']);
const ALLOWED_LANGS = new Set(['it-IT', 'en-GB', 'en-US', 'es-ES', 'fr-FR', 'de-DE']);
const LANG_STYLES = {
  'it-IT': 'caldo, naturale, chiaro, scandito e incoraggiante come un tutor scolastico italiano',
  'en-GB': 'warm, natural, clear, well-paced and encouraging like a British hospitality and business tutor',
  'en-US': 'warm, natural, clear, well-paced and encouraging like a friendly business tutor',
  'es-ES': 'cálido, natural, claro, pausado y motivador como un tutor escolar español',
  'fr-FR': 'chaleureux, naturel, clair, posé et encourageant comme un tuteur scolaire français',
  'de-DE': 'warm, natürlich, klar, ruhig und ermutigend wie ein deutscher Schultutor'
};

// Rate limit leggero + cache audio in memoria per singola istanza warm
// Evita di consumare quota Gemini quando 25 studenti aprono le stesse stanze VR!
const ttsBuckets = new Map();
const audioCache = new Map();
const MAX_TTS_PER_HOUR = 160;
const MAX_CACHED_CLIPS = 120;

function checkTtsLimit(key) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const rec = ttsBuckets.get(key);
  if (!rec || now - rec.start > windowMs) {
    ttsBuckets.set(key, { start: now, count: 1 });
    return true;
  }
  if (rec.count >= MAX_TTS_PER_HOUR) return false;
  rec.count += 1;
  return true;
}

// Avvolge PCM 16-bit mono 24kHz in un WAV valido SOLO se non ha già header RIFF
function ensureWavBuffer(rawBuf, sampleRate = 24000) {
  if (rawBuf.length >= 12 && rawBuf.toString('ascii', 0, 4) === 'RIFF' && rawBuf.toString('ascii', 8, 12) === 'WAVE') {
    return rawBuf;
  }
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = rawBuf.length;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, rawBuf]);
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const apiKey = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts';

  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, model, configured: Boolean(apiKey), langs: Array.from(ALLOWED_LANGS), cachedClips: audioCache.size });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metodo non consentito' });
  }
  if (!apiKey) {
    return res.status(503).json({ error: 'GEMINI_API_KEY non configurata' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const text = String(body.text || '').trim().slice(0, 1000);
    const voice = ALLOWED_VOICES.has(body.voice) ? body.voice : 'Aoede';
    const reqLang = String(body.lang || body.languageCode || 'it-IT').trim();
    const languageCode = ALLOWED_LANGS.has(reqLang) ? reqLang : 'it-IT';
    const customStyle = String(body.style || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 220);
    const speechStyle = customStyle || LANG_STYLES[languageCode] || LANG_STYLES['it-IT'];

    if (!text) return res.status(400).json({ error: 'Testo vuoto' });

    const cacheKey = `${languageCode}|${voice}|${speechStyle.slice(0, 40)}|${text}`;
    if (audioCache.has(cacheKey)) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('X-TTS-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.status(200).send(audioCache.get(cacheKey));
    }

    const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').toString().split(',')[0].trim();
    if (!checkTtsLimit(ip)) {
      return res.status(429).json({ error: 'Limite orario sintesi vocale raggiunto' });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: speechStyle
                }
              }
            ]
          }
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice }
            },
            languageCode
          }
        }
      })
    });

    const data = await geminiRes.json();
    if (!geminiRes.ok) {
      return res.status(502).json({ error: data?.error?.message || ('Gemini TTS HTTP ' + geminiRes.status) });
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const audioPart = parts.find((p) => p.inlineData && p.inlineData.data);
    if (!audioPart) {
      return res.status(502).json({ error: 'Nessun flusso audio restituito dal modello TTS' });
    }

    const rawBuf = Buffer.from(audioPart.inlineData.data, 'base64');
    const mime = String(audioPart.inlineData.mimeType || '');
    const rateMatch = mime.match(/rate=(\d+)/i);
    const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
    const wavBuf = ensureWavBuffer(rawBuf, sampleRate);

    if (audioCache.size >= MAX_CACHED_CLIPS) {
      const oldestKey = audioCache.keys().next().value;
      if (oldestKey) audioCache.delete(oldestKey);
    }
    audioCache.set(cacheKey, wavBuf);

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('X-TTS-Cache', 'MISS');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(wavBuf);
  } catch (err) {
    return res.status(500).json({ error: 'Errore /api/tts: ' + (err?.message || String(err)) });
  }
};
