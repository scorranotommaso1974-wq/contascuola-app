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

// Protezione anti-abuso leggera in memoria per singola istanza warm (dimensionata per laboratorio scolastico condiviso dietro un unico IP)
const rateBuckets = new Map();
const MAX_REQ_PER_HOUR = 240;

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

function getModelCascade() {
  const candidates = [
    process.env.GEMINI_MODEL || '',
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash'
  ].map((s) => String(s || '').trim()).filter(Boolean);
  return Array.from(new Set(candidates));
}

function buildSystemPrompt(stile, contesto) {
  let stileTxt = 'Usa frasi molto brevi, punti numerati (1, 2, 3), un passo alla volta, adatto anche a studenti con DSA.';
  if (stile === 'esempio') {
    stileTxt = 'Parti subito da un esempio pratico di negozio o impresa reale con numeri semplici e tondi.';
  } else if (stile === 'schema') {
    stileTxt = 'Mostra subito lo schema pulito DARE / AVERE su righe separate seguito da una spiegazione di 2 righe.';
  } else if (stile === 'notaio') {
    stileTxt = [
      'Agisci come "Notaio & Commercialista Tutor" per studenti di 4ª AFM (ITE).',
      'Guida lo studente passo dopo passo (metodo socratico: spiega la regola giuridica e la formula, poi incoraggia lo studente a verificare il calcolo con i numeri della SUA azienda simulata).',
      'Rispetta rigorosamente il Codice Civile e la normativa fiscale italiana:',
      '- S.p.A. capitale minimo € 50.000 (Art. 2327 c.c.), atto pubblico notarile (Art. 2328 c.c.); S.r.l. ordinaria capitale minimo € 10.000 (Art. 2463 c.c.).',
      '- Versamento obbligatorio del 25% dei conferimenti in denaro su Banca c/c vincolato (Art. 2342 c.c.; 100% se unipersonale).',
      '- L\'IVA (4%, 10%, 22% secondo D.P.R. 633/1972) NON è un costo né un ricavo: nel Conto Economico vanno SOLO gli imponibili netti.',
      '- IRES ordinaria 24% sull\'utile ante imposte (se positivo).',
      '- Divieto di distribuzione utili fittizi o in perdita (Art. 2433 c.c.).',
      '- Riserva Legale obbligatoria: almeno 5% (1/20) dell\'utile netto fino al raggiungimento del 20% (1/5) del Capitale Sociale (Art. 2430 c.c.).',
      '- Ritenuta fiscale 26% sui dividendi pagati a persone fisiche non imprenditori (conto: Erario c/ritenute da versare in AVERE).',
      'Usa frasi brevi, chiare, incoraggianti e cita sempre gli articoli del Codice Civile quando pertinenti.'
    ].join('\n');
  } else if (stile === 'agronomo_triage') {
    return [
      'Sei un Assistente di Pre-Osservazione Visiva per Agri-Hub Salento (supporto educativo e di triage preliminare, NON sostituto del Dottore Agronomo o del Consulente Fitosanitario abilitato ex D.Lgs. 150/2012).',
      'REGOLE ETICHE E LEGALI INDEROGABILI:',
      '1) NON prescrivere MAI agrofarmaci chimici, principi attivi di sintesi, marchi commerciali o dosaggi.',
      '2) Proponi sempre 2-3 ipotesi visive possibili con livello di confidenza (mai una diagnosi unica assoluta).',
      '3) Suggerisci SOLO buone pratiche agronomiche sicure e Lotta Integrata (controllo trappole, ventilazione, irrigazione, rimozione parti danneggiate, reti anti-insetto, verifica con tecnico abilitato).',
      '4) Formula domande chiare da inviare al proprio Agronomo di fiducia.',
      contesto ? 'CONTESTO:\n' + contesto : ''
    ].filter(Boolean).join('\n\n');
  }

  return [
    stile === 'notaio'
      ? 'Sei il Tutor IA "Notaio & Commercialista" di ContaScuola per studenti di Economia Aziendale (4ª AFM).'
      : 'Sei Superman, il tutor didattico inclusivo di ContaScuola per studenti di Economia Aziendale (ITE / AFM).',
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
  const models = getModelCascade();
  const primaryModel = models[0] || 'gemini-2.5-flash';

  // Health check usato dal frontend per mostrare il badge "Gemini Cloud attivo"
  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      provider: 'gemini',
      model: primaryModel,
      models,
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
      error: 'Hai raggiunto il limite orario di domande al Tutor IA. Riprova tra poco!'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const rawMessages = Array.isArray(body.messages) ? body.messages.slice(-10) : [];
    const stile = typeof body.stile === 'string' ? body.stile : 'semplice';
    const contesto = typeof body.contesto === 'string' ? body.contesto.slice(0, 2400) : '';
    const imgB64 = typeof body.image_base64 === 'string' ? body.image_base64.replace(/^data:image\/[a-z]+;base64,/i, '').trim() : '';
    const imgMime = ['image/jpeg', 'image/png', 'image/webp'].includes(String(body.image_mime || '').toLowerCase())
      ? String(body.image_mime).toLowerCase()
      : 'image/jpeg';

    if (!rawMessages.length) {
      return res.status(400).json({ error: 'Nessun messaggio fornito.' });
    }

    const contents = rawMessages
      .filter((m) => String(m.content || '').trim().length > 0)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '').slice(0, 2200) }]
      }));

    // Gemini 2.5+/3.5+ vieta che l'ultimo turno sia "model"
    while (contents.length && contents[contents.length - 1].role === 'model') {
      contents.pop();
    }
    if (!contents.length) {
      return res.status(400).json({ error: 'Nessun messaggio utente valido.' });
    }

    // Allega eventuale immagine compressa (senza EXIF) all'ultimo turno utente per triage visivo
    if (imgB64 && imgB64.length <= 2_400_000) {
      contents[contents.length - 1].parts.push({
        inlineData: { mimeType: imgMime, data: imgB64 }
      });
    }

    const payload = JSON.stringify({
      system_instruction: {
        parts: [{ text: buildSystemPrompt(stile, contesto) }]
      },
      contents,
      generationConfig: {
        maxOutputTokens: (stile === 'agronomo_triage' || Boolean(imgB64)) ? 1400 : 700
      }
    });

    let lastErr = 'Modello Gemini non raggiungibile';
    for (const mdl of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mdl)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const geminiRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      });
      const data = await geminiRes.json().catch(() => ({}));
      if (geminiRes.ok) {
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const risposta = parts.map((p) => p.text || '').join('\n').trim()
          || 'Non riesco a formulare una risposta in questo momento. Riprova!';
        return res.status(200).json({ risposta, model: mdl });
      }
      lastErr = data?.error?.message || ('Gemini HTTP ' + geminiRes.status);
      // Prosegui al modello successivo nella cascata su 404/400/429/503
      if (![400, 404, 429, 500, 503].includes(geminiRes.status)) {
        break;
      }
    }

    return res.status(502).json({ error: lastErr });
  } catch (err) {
    return res.status(500).json({ error: 'Errore interno /api/tutor: ' + (err?.message || String(err)) });
  }
};
