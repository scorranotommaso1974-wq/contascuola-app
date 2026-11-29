// ============================================================================
// ContaScuola App v3 — Vercel Serverless Proxy: /api/db
// Architettura "Zero Chiavi nel Browser":
// Tutte le credenziali (SUPABASE_URL, SUPABASE_KEY) vivono SOLO su Vercel
// come Environment Variables (Secret) gestite dall'amministratore dell'Istituto.
// ============================================================================

const SCHEMA = 'contascuola_app';

function getSbConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  return { url, key, configured: Boolean(url && key) };
}

function buildHeaders(key) {
  const headers = {
    'Content-Type': 'application/json',
    'apikey': key,
    'Accept-Profile': SCHEMA,
    'Content-Profile': SCHEMA,
    'Prefer': 'return=representation'
  };
  // Le nuove chiavi sb_publishable_ / sb_secret_ non sono JWT:
  // invia Authorization Bearer solo per chiavi JWT (eyJ...)
  if (key.startsWith('eyJ')) {
    headers['Authorization'] = 'Bearer ' + key;
  }
  return headers;
}

async function sbFetch(cfg, table, method = 'GET', query = '', body = null) {
  const endpoint = `${cfg.url}/rest/v1/${table}${query ? '?' + query : ''}`;
  const res = await fetch(endpoint, {
    method,
    headers: buildHeaders(cfg.key),
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase ${res.status}: ${text.slice(0, 220)}`);
  }
  return text ? JSON.parse(text) : [];
}

function cleanCode(v, fallback = '') {
  return String(v || fallback).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const cfg = getSbConfig();

  // Health check usato dall'app per sapere se il Cloud Istituto è attivo
  if (req.method === 'GET') {
    if (!cfg.configured) {
      return res.status(200).json({ ok: true, configured: false, schema: SCHEMA });
    }
    try {
      await sbFetch(cfg, 'operazioni', 'GET', 'select=id&limit=1');
      return res.status(200).json({ ok: true, configured: true, connected: true, schema: SCHEMA });
    } catch (err) {
      return res.status(200).json({
        ok: true,
        configured: true,
        connected: false,
        schema: SCHEMA,
        error: err.message
      });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metodo non consentito' });
  }

  if (!cfg.configured) {
    return res.status(503).json({ error: 'Database Istituto non configurato su Vercel.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const action = String(body.action || '');
    const codiceClasse = cleanCode(body.codice_classe);
    const codiceStudente = cleanCode(body.codice_studente);

    if (action === 'sync') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'codice_classe e codice_studente obbligatori' });
      }
      const qOps = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}&order=data_operazione.asc,id.asc`;
      const qF24 = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}&order=id.desc`;
      const qConti = `or=(codice_classe.eq.STANDARD,codice_classe.eq.${encodeURIComponent(codiceClasse)})`;

      const [operazioni, scadenze, conti] = await Promise.all([
        sbFetch(cfg, 'operazioni', 'GET', qOps),
        sbFetch(cfg, 'scadenze_fiscali', 'GET', qF24),
        sbFetch(cfg, 'conti', 'GET', qConti)
      ]);

      return res.status(200).json({ ok: true, operazioni, scadenze, conti });
    }

    if (action === 'add_operazione') {
      const op = body.op || {};
      if (!codiceClasse || !codiceStudente || !op.descrizione || !Array.isArray(op.righe)) {
        return res.status(400).json({ error: 'Dati operazione incompleti' });
      }
      const saved = await sbFetch(cfg, 'operazioni', 'POST', '', {
        id: Number(op.id) || Date.now(),
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        data_operazione: String(op.data_operazione || '2026-03-18').slice(0, 10),
        descrizione: String(op.descrizione).slice(0, 300),
        documento: op.documento ? String(op.documento).slice(0, 80) : null,
        righe: op.righe
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'add_scadenza') {
      const s = body.scadenza || {};
      if (!codiceClasse || !codiceStudente || !s.codice_tributo) {
        return res.status(400).json({ error: 'Dati scadenza F24 incompleti' });
      }
      const saved = await sbFetch(cfg, 'scadenze_fiscali', 'POST', '', {
        id: Number(s.id) || Date.now(),
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        codice_tributo: String(s.codice_tributo).slice(0, 16),
        descrizione: String(s.descrizione || 'Versamento IVA').slice(0, 200),
        scadenza: String(s.scadenza || '').slice(0, 32),
        regime: String(s.regime || 'mensile').slice(0, 20),
        importo: Number(s.importo) || 0,
        versato: Boolean(s.versato)
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'mark_scadenza_versata') {
      const id = Number(body.id);
      if (!codiceClasse || !codiceStudente || !id) {
        return res.status(400).json({ error: 'Parametri mancanti' });
      }
      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const saved = await sbFetch(cfg, 'scadenze_fiscali', 'PATCH', q, { versato: true });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'add_conto') {
      const c = body.conto || {};
      if (!codiceClasse || !c.nome) {
        return res.status(400).json({ error: 'Dati conto incompleti' });
      }
      const saved = await sbFetch(cfg, 'conti', 'POST', '', {
        codice_classe: codiceClasse,
        codice: String(c.codice || '99.01').slice(0, 16),
        nome: String(c.nome).slice(0, 120),
        nat: ['ATTIVO', 'PASSIVO', 'COSTO', 'RICAVO', 'IVA'].includes(c.nat) ? c.nat : 'COSTO',
        sez: c.sez === 'A' ? 'A' : 'D',
        gruppo: String(c.gruppo || 'Personalizzato').slice(0, 60)
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'list_class_progress') {
      if (!codiceClasse) return res.status(400).json({ error: 'codice_classe obbligatorio' });
      const [ops, f24s] = await Promise.all([
        sbFetch(cfg, 'operazioni', 'GET', `select=codice_studente&codice_classe=eq.${encodeURIComponent(codiceClasse)}`),
        sbFetch(cfg, 'scadenze_fiscali', 'GET', `select=codice_studente,versato&codice_classe=eq.${encodeURIComponent(codiceClasse)}`)
      ]);
      const summary = {};
      (ops || []).forEach((r) => {
        const k = r.codice_studente;
        if (!summary[k]) summary[k] = { codice: k, scritture: 0, f24_totali: 0, f24_versati: 0 };
        summary[k].scritture += 1;
      });
      (f24s || []).forEach((r) => {
        const k = r.codice_studente;
        if (!summary[k]) summary[k] = { codice: k, scritture: 0, f24_totali: 0, f24_versati: 0 };
        summary[k].f24_totali += 1;
        if (r.versato) summary[k].f24_versati += 1;
      });
      return res.status(200).json({ ok: true, studenti: Object.values(summary) });
    }

    return res.status(400).json({ error: 'Azione non supportata: ' + action });
  } catch (err) {
    return res.status(500).json({ error: err.message || String(err) });
  }
};
