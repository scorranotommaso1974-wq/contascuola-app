// ============================================================================
// ContaScuola App — Vercel Serverless Function: /api/tutor
// Provider: Google Gemini API (una sola chiave: GEMINI_API_KEY)
// Zero dipendenze npm: usa fetch nativo di Node.js 18+/22 su Vercel.
// ============================================================================

const REGOLE_CONTABILI_ITALIANE = [
  'REGOLE CONTABILI ITALIANE INDEROGABILI (non invertirle MAI):',
  '1) Cassa e Banca: denaro che ENTRA va in DARE (VF+), denaro che ESCE va in AVERE (VF-).',
  '2) Crediti v/clienti: quando sorgono vanno in DARE (VF+), quando vengono incassati vanno in AVERE (VF-).',
  '3) Debiti v/fornitori: quando sorgono vanno in AVERE (VF-), quando vengono pagati vanno in DARE (VF+).',
  '4) Costi (acquisti, servizi, salari, ammortamenti) e Beni strumentali che entrano: DARE (VE- / attivo).',
  '5) Ricavi (vendite, prestazioni) e Patrimonio netto: AVERE (VE+).',
  '6) IVA ns/credito (su acquisti): DARE; IVA ns/debito (su vendite): AVERE.',
  '7) Totale DARE deve essere SEMPRE uguale a Totale AVERE.',
  'FORMATO SCHEMA: non usare MAI tabelle markdown con "|---|". Usa sempre uno schema pulito su righe brevi:',
  'DARE:\n- Nome conto: € importo\nAVERE:\n- Nome conto: € importo'
].join('\n');

// Protezione anti-abuso leggera in memoria per singola istanza warm
const rateBuckets = new Map();
const MAX_REQ_PER_HOUR = 60;

function checkRateLimit(key) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const rec = rateBuckets.get(key);
  if (!rec || now - rec.start > windowMs) {
    rateBuckets.set(key, { start: now, count: 1 });
    return true;
  }
  if (rec.count >= MAX_REQ_PER_HOUR) return false;
  rec.count += 1;
  return true;
}

function buildSystemPrompt(stile, contesto) {
  let stileTxt = 'Usa frasi molto brevi, punti numerati (1, 2, 3), un passo alla volta, adatto anche a studenti con DSA.';
  if (stile === 'esempio') {
    stileTxt = 'Parti subito da un esempio pratico di negozio o impresa reale con numeri semplici e tondi.';
  } else if (stile === 'schema') {
    stileTxt = 'Mostra subito lo schema pulito DARE / AVERE su righe separate seguito da una spiegazione di 2 righe.';
  }

  return [
    'Sei Superman, il tutor didattico inclusivo di ContaScuola per studenti di Economia Aziendale (ITE / AFM).',
    'Tono incoraggiante, chiaro, mai giudicante. Non chiedere né ripetere mai dati personali dello studente.',
    REGOLE_CONTABILI_ITALIANE,
    'STILE RICHIESTO: ' + stileTxt,
    contesto ? 'CONTESTO OPERATIVO CORRENTE (solo dati contabili simulati):\n' + contesto : ''
  ].filter(Boolean).join('\n\n');
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const apiKey = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  // Health check usato dal frontend per mostrare il badge "Gemini Cloud attivo"
  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      provider: 'gemini',
      model,
      configured: Boolean(apiKey)
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metodo non consentito' });
  }

  if (!apiKey) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY non configurata su Vercel (Project Settings -> Environment Variables).'
    });
  }

  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').toString().split(',')[0].trim();
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      error: 'Hai raggiunto il limite orario di domande a Superman. Riprova tra poco!'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const rawMessages = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
    const stile = typeof body.stile === 'string' ? body.stile : 'semplice';
    const contesto = typeof body.contesto === 'string' ? body.contesto.slice(0, 1400) : '';

    if (!rawMessages.length) {
      return res.status(400).json({ error: 'Nessun messaggio fornito.' });
    }

    const contents = rawMessages
      .filter((m) => String(m.content || '').trim().length > 0)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '').slice(0, 1200) }]
      }));

    // Gemini 3.5+ vieta che l'ultimo turno sia "model"
    while (contents.length && contents[contents.length - 1].role === 'model') {
      contents.pop();
    }
    if (!contents.length) {
      return res.status(400).json({ error: 'Nessun messaggio utente valido.' });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: buildSystemPrompt(stile, contesto) }]
        },
        contents,
        generationConfig: {
          maxOutputTokens: 600
        }
      })
    });

    const data = await geminiRes.json();

    if (!geminiRes.ok) {
      const msg = data?.error?.message || ('Gemini HTTP ' + geminiRes.status);
      return res.status(502).json({ error: msg });
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const risposta = parts.map((p) => p.text || '').join('\n').trim()
      || 'Non riesco a formulare una risposta in questo momento. Riprova!';

    return res.status(200).json({ risposta, model });
  } catch (err) {
    return res.status(500).json({ error: 'Errore interno /api/tutor: ' + (err?.message || String(err)) });
  }
};
