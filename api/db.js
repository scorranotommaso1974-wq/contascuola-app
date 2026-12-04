// ============================================================================
// ContaScuola App v4 — Vercel Serverless Proxy: /api/db
// Zero Chiavi nel Browser + Multi-Azienda + Causale Contabile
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

  if (req.method === 'GET') {
    if (!cfg.configured) {
      return res.status(200).json({ ok: true, configured: false, schema: SCHEMA });
    }
    try {
      await sbFetch(cfg, 'operazioni', 'GET', 'select=id&limit=1');
      let v4Ready = true;
      try {
        await sbFetch(cfg, 'aziende', 'GET', 'select=id&limit=1');
      } catch (_) {
        v4Ready = false;
      }
      return res.status(200).json({ ok: true, configured: true, connected: true, v4_ready: v4Ready, schema: SCHEMA });
    } catch (err) {
      return res.status(200).json({
        ok: true, configured: true, connected: false, schema: SCHEMA, error: err.message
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
      const qBase = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const qConti = `or=(codice_classe.eq.STANDARD,codice_classe.eq.${encodeURIComponent(codiceClasse)})`;

      const [operazioni, scadenze, conti, aziende, pms_documenti, anagrafiche] = await Promise.all([
        sbFetch(cfg, 'operazioni', 'GET', `${qBase}&order=data_operazione.asc,id.asc`),
        sbFetch(cfg, 'scadenze_fiscali', 'GET', `${qBase}&order=id.desc`),
        sbFetch(cfg, 'conti', 'GET', qConti),
        sbFetch(cfg, 'aziende', 'GET', `${qBase}&order=id.asc`).catch(() => []),
        sbFetch(cfg, 'pms_documenti', 'GET', `${qBase}&order=contabilizzato.asc,id.desc`).catch(() => []),
        sbFetch(cfg, 'anagrafiche', 'GET', `${qBase}&order=tipo.asc,ragione_sociale.asc`).catch(() => [])
      ]);

      return res.status(200).json({ ok: true, aziende, operazioni, scadenze, conti, pms_documenti, anagrafiche });
    }

    if (action === 'upsert_anagrafica') {
      const a = body.anagrafica || {};
      if (!codiceClasse || !codiceStudente || !a.ragione_sociale) {
        return res.status(400).json({ error: 'Dati anagrafica incompleti' });
      }
      const id = Number(a.id) || Date.now();
      const payload = {
        id,
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azienda_id: Number(a.azienda_id) || 1,
        tipo: ['cliente', 'fornitore', 'entrambi'].includes(a.tipo) ? a.tipo : 'cliente',
        codice: String(a.codice || '').trim().slice(0, 24),
        ragione_sociale: String(a.ragione_sociale).trim().slice(0, 140),
        piva_cf: String(a.piva_cf || '').trim().slice(0, 32),
        codice_sdi: String(a.codice_sdi || '0000000').trim().toUpperCase().slice(0, 16),
        regime: String(a.regime || 'Italia').trim().slice(0, 24),
        pagamento: String(a.pagamento || 'Bonifico 30 gg').trim().slice(0, 60),
        citta: String(a.citta || '').trim().slice(0, 80),
        note: String(a.note || '').trim().slice(0, 300)
      };
      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const existing = await sbFetch(cfg, 'anagrafiche', 'GET', q);
      const saved = existing.length
        ? await sbFetch(cfg, 'anagrafiche', 'PATCH', q, payload)
        : await sbFetch(cfg, 'anagrafiche', 'POST', '', payload);
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'delete_anagrafica') {
      const id = Number(body.id);
      if (!codiceClasse || !codiceStudente || !id) {
        return res.status(400).json({ error: 'ID anagrafica mancante' });
      }
      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      await sbFetch(cfg, 'anagrafiche', 'DELETE', q);
      return res.status(200).json({ ok: true });
    }

    if (action === 'upsert_azienda') {
      const a = body.azienda || {};
      if (!codiceClasse || !codiceStudente || !a.ragione_sociale) {
        return res.status(400).json({ error: 'Dati azienda incompleti' });
      }
      const id = Number(a.id) || Date.now();
      const payload = {
        id,
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        ragione_sociale: String(a.ragione_sociale).trim().slice(0, 120),
        forma_giuridica: String(a.forma_giuridica || 'S.r.l.').slice(0, 40),
        periodicita_iva: ['mensile', 'trimestrale', 'annuale'].includes(a.periodicita_iva) ? a.periodicita_iva : 'mensile',
        credito_iva_iniziale: Number(a.credito_iva_iniziale) || 0
      };
      // Prova update, se non esiste inserisce
      const existing = await sbFetch(cfg, 'aziende', 'GET', `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`);
      const saved = existing.length
        ? await sbFetch(cfg, 'aziende', 'PATCH', `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`, payload)
        : await sbFetch(cfg, 'aziende', 'POST', '', payload);
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'add_operazione') {
      const op = body.op || {};
      if (!codiceClasse || !codiceStudente || !op.descrizione || !Array.isArray(op.righe)) {
        return res.status(400).json({ error: 'Dati operazione incompleti' });
      }
      const baseRecord = {
        id: Number(op.id) || Date.now(),
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azienda_id: op.azienda_id ? Number(op.azienda_id) : null,
        causale: String(op.causale || 'VR').toUpperCase().slice(0, 10),
        data_operazione: String(op.data_operazione || '2026-03-18').slice(0, 10),
        descrizione: String(op.descrizione).slice(0, 300),
        documento: op.documento ? String(op.documento).slice(0, 80) : null,
        righe: op.righe
      };
      const fullRecord = {
        ...baseRecord,
        anagrafica_id: op.anagrafica_id ? Number(op.anagrafica_id) : null,
        anagrafica_nome: op.anagrafica_nome ? String(op.anagrafica_nome).slice(0, 140) : ''
      };
      let saved;
      try {
        saved = await sbFetch(cfg, 'operazioni', 'POST', '', fullRecord);
      } catch (_) {
        // Fallback se schema_anagrafiche.sql non è ancora stato eseguito su Supabase
        saved = await sbFetch(cfg, 'operazioni', 'POST', '', baseRecord);
      }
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
        azienda_id: s.azienda_id ? Number(s.azienda_id) : null,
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

    if (action === 'update_conto') {
      const c = body.conto || {};
      const oldNome = String(body.old_nome || c.nome || '').trim();
      if (!codiceClasse || !oldNome || !c.nome) {
        return res.status(400).json({ error: 'Parametri aggiornamento conto mancanti' });
      }
      const payload = {
        codice_classe: codiceClasse,
        codice: String(c.codice || '99.01').slice(0, 16),
        nome: String(c.nome).slice(0, 120),
        nat: ['ATTIVO', 'PASSIVO', 'COSTO', 'RICAVO', 'IVA'].includes(c.nat) ? c.nat : 'COSTO',
        sez: c.sez === 'A' ? 'A' : 'D',
        gruppo: String(c.gruppo || 'Personalizzato').slice(0, 60)
      };
      const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&nome=eq.${encodeURIComponent(oldNome)}`;
      const existing = await sbFetch(cfg, 'conti', 'GET', q);
      const saved = existing.length
        ? await sbFetch(cfg, 'conti', 'PATCH', q, payload)
        : await sbFetch(cfg, 'conti', 'POST', '', payload);
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'delete_conto') {
      const nome = String(body.nome || '').trim();
      if (!codiceClasse || !nome) {
        return res.status(400).json({ error: 'Nome conto mancante' });
      }
      const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&nome=eq.${encodeURIComponent(nome)}`;
      await sbFetch(cfg, 'conti', 'DELETE', q);
      return res.status(200).json({ ok: true });
    }

    if (action === 'list_class_progress') {
      if (!codiceClasse) return res.status(400).json({ error: 'codice_classe obbligatorio' });
      const [ops, f24s, azs] = await Promise.all([
        sbFetch(cfg, 'operazioni', 'GET', `select=codice_studente&codice_classe=eq.${encodeURIComponent(codiceClasse)}`),
        sbFetch(cfg, 'scadenze_fiscali', 'GET', `select=codice_studente,versato&codice_classe=eq.${encodeURIComponent(codiceClasse)}`),
        sbFetch(cfg, 'aziende', 'GET', `select=codice_studente,ragione_sociale&codice_classe=eq.${encodeURIComponent(codiceClasse)}`).catch(() => [])
      ]);
      const summary = {};
      const ensure = (k) => {
        if (!summary[k]) summary[k] = { codice: k, aziende: [], scritture: 0, f24_totali: 0, f24_versati: 0 };
        return summary[k];
      };
      (azs || []).forEach((r) => {
        const s = ensure(r.codice_studente);
        if (r.ragione_sociale && !s.aziende.includes(r.ragione_sociale)) s.aziende.push(r.ragione_sociale);
      });
      (ops || []).forEach((r) => { ensure(r.codice_studente).scritture += 1; });
      (f24s || []).forEach((r) => {
        const s = ensure(r.codice_studente);
        s.f24_totali += 1;
        if (r.versato) s.f24_versati += 1;
      });
      return res.status(200).json({ ok: true, studenti: Object.values(summary) });
    }

    if (action === 'pms_push_documento') {
      const d = body.documento || {};
      if (!codiceClasse || !codiceStudente || !d.numero_documento || !d.controparte) {
        return res.status(400).json({ error: 'Dati documento PMS incompleti (codice_classe, codice_studente, numero_documento, controparte obbligatori)' });
      }
      const record = {
        id: Number(d.id) || Date.now(),
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        nome_resort: d.nome_resort ? String(d.nome_resort).slice(0, 120) : null,
        direzione: d.direzione === 'PASSIVO' ? 'PASSIVO' : 'ATTIVO',
        reparto: String(d.reparto || 'Front Desk').slice(0, 60),
        tipo_documento: String(d.tipo_documento || 'Fattura').slice(0, 60),
        numero_documento: String(d.numero_documento).slice(0, 60),
        data_documento: String(d.data_documento || new Date().toISOString().slice(0, 10)).slice(0, 10),
        controparte: String(d.controparte).slice(0, 140),
        descrizione: String(d.descrizione || '').slice(0, 300),
        aliquota_iva: Number(d.aliquota_iva) || 10,
        imponibile: Number(d.imponibile) || 0,
        iva: Number(d.iva) || 0,
        escluso_art15: Number(d.escluso_art15) || 0,
        totale_documento: Number(d.totale_documento) || 0,
        contabilizzato: false
      };
      const saved = await sbFetch(cfg, 'pms_documenti', 'POST', '', record);
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'pms_mark_contabilizzato') {
      const id = Number(body.id);
      if (!codiceClasse || !codiceStudente || !id) {
        return res.status(400).json({ error: 'Parametri mancanti per marcare il documento PMS' });
      }
      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const saved = await sbFetch(cfg, 'pms_documenti', 'PATCH', q, {
        contabilizzato: true,
        operazione_id: body.operazione_id ? Number(body.operazione_id) : null
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'escape_submit') {
      const escKey = body.escape_key === 'hotel' ? 'hotel' : 'societa';
      const cls = (codiceClasse || 'CLASSE').toUpperCase();
      const stud = String(body.codice_studente || codiceStudente || 'TEAM').trim().slice(0, 40).toUpperCase();
      const rec = {
        id: Date.now() * 100 + Math.floor(Math.random() * 100),
        escape_key: escKey,
        codice_classe: cls,
        codice_studente: stud,
        tempo_reale_sec: Math.max(1, parseInt(body.tempo_reale_sec, 10) || 1),
        penalita_sec: Math.max(0, parseInt(body.penalita_sec, 10) || 0),
        tempo_effettivo_sec: Math.max(1, parseInt(body.tempo_effettivo_sec, 10) || 1),
        errori: Math.max(0, parseInt(body.errori, 10) || 0),
        indizi: Math.max(0, parseInt(body.indizi, 10) || 0),
        voto: String(body.voto || '6/10').slice(0, 12)
      };
      try {
        await sbFetch(cfg, 'escape_leaderboard', 'POST', '', rec);
        return res.status(200).json({ ok: true, saved: rec });
      } catch (err) {
        return res.status(200).json({ ok: false, migration_needed: true, error: err.message });
      }
    }

    if (action === 'escape_leaderboard') {
      const escKey = body.escape_key === 'hotel' ? 'hotel' : 'societa';
      const cls = (codiceClasse || 'CLASSE').toUpperCase();
      try {
        const rows = await sbFetch(
          cfg,
          'escape_leaderboard',
          'GET',
          `escape_key=eq.${encodeURIComponent(escKey)}&codice_classe=eq.${encodeURIComponent(cls)}&order=tempo_effettivo_sec.asc,errori.asc,created_at.asc&limit=200`
        );
        const bestByStud = new Map();
        (rows || []).forEach((r) => {
          const k = String(r.codice_studente || '').toUpperCase();
          if (!bestByStud.has(k)) bestByStud.set(k, r);
        });
        return res.status(200).json({
          ok: true,
          codice_classe: cls,
          totale_tentativi: (rows || []).length,
          classifica: Array.from(bestByStud.values()).slice(0, 30)
        });
      } catch (err) {
        return res.status(200).json({ ok: false, migration_needed: true, classifica: [], totale_tentativi: 0, error: err.message });
      }
    }

    if (action === 'escape_reset_classe') {
      const pin = String(body.teacher_pin || '').trim();
      const expectedPin = String(process.env.DOCENTE_PIN || '2026').trim();
      if (pin !== expectedPin) return res.status(401).json({ error: 'PIN Docente non valido (predefinito: 2026).' });
      const escKey = body.escape_key === 'hotel' ? 'hotel' : 'societa';
      const cls = (codiceClasse || 'CLASSE').toUpperCase();
      await sbFetch(cfg, 'escape_leaderboard', 'DELETE', `escape_key=eq.${encodeURIComponent(escKey)}&codice_classe=eq.${encodeURIComponent(cls)}`);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Azione non supportata: ' + action });
  } catch (err) {
    return res.status(500).json({ error: err.message || String(err) });
  }
};
