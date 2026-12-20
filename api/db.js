// ============================================================================
// ContaScuola App v6.6 — Vercel Serverless Proxy: /api/db
// Zero Chiavi nel Browser + Multi-Azienda + Audit Log (Scatola Nera)
// + Codici Segreti Studenti 4 Cifre (Gestiti Solo dal Docente)
// ============================================================================

const SCHEMA = 'contascuola_app';

function getSbConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  return { url, key, configured: Boolean(url && key) };
}

function getTeacherPin() {
  return String(process.env.DOCENTE_PIN || '2026').trim();
}

function isTeacherAuth(body) {
  return String((body && body.teacher_pin) || '').trim() === getTeacherPin();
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

function cleanPin(v) {
  return String(v || '').replace(/\D/g, '').slice(0, 6);
}

function genId() {
  return Date.now() * 1000 + Math.floor(Math.random() * 1000);
}

function genPin4() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function formatEur(n) {
  return Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatOpSummary(op) {
  const righe = Array.isArray(op.righe) ? op.righe : [];
  const dare = righe.filter((r) => Number(r.dare) > 0);
  const avere = righe.filter((r) => Number(r.avere) > 0);
  const tot = dare.reduce((s, r) => s + (Number(r.dare) || 0), 0);
  const dStr = dare.map((r) => `${r.conto || ''} €${formatEur(r.dare)}`).join(', ');
  const aStr = avere.map((r) => `${r.conto || ''} €${formatEur(r.avere)}`).join(', ');
  const caus = op.causale ? `[${op.causale}] ` : '';
  const data = op.data_operazione ? `${op.data_operazione} ` : '';
  return `${data}${caus}${op.descrizione || 'Scrittura'} — Tot. € ${formatEur(tot)}${dStr ? ` | D: ${dStr}` : ''}${aStr ? ` | A: ${aStr}` : ''}`.slice(0, 480);
}

async function verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin) {
  if (String(teacherPin || '').trim() === getTeacherPin()) {
    return { ok: true, bypassed: true, required: false };
  }
  if (!codiceClasse || !codiceStudente) return { ok: true, required: false };
  try {
    const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}&attivo=eq.true&limit=1`;
    const rows = await sbFetch(cfg, 'studenti_pin', 'GET', q);
    if (!rows || !rows.length) {
      return { ok: true, required: false };
    }
    const expected = cleanPin(rows[0].pin_code);
    const provided = cleanPin(studentPin);
    if (!expected || provided === expected) {
      return { ok: true, required: true };
    }
    return {
      ok: false,
      required: true,
      error: '🔒 Codice segreto studente (4 cifre) mancante o errato. Chiedilo al tuo docente.'
    };
  } catch (_) {
    // Se la tabella studenti_pin non è ancora stata creata, non blocca gli studenti esistenti
    return { ok: true, required: false, migration_needed: true };
  }
}

async function writeAuditLog(cfg, { codice_classe, codice_studente, azienda_nome = '', azione, categoria = 'CREA', descrizione = '', snapshot = null }) {
  try {
    await sbFetch(cfg, 'audit_log', 'POST', '', {
      id: genId(),
      app: 'contascuola',
      codice_classe: cleanCode(codice_classe),
      codice_studente: cleanCode(codice_studente, 'SISTEMA'),
      azienda_nome: String(azienda_nome || '').slice(0, 120),
      azione: String(azione || 'AZIONE').slice(0, 60),
      categoria: ['CREA', 'MODIFICA', 'ELIMINA', 'DOCENTE'].includes(categoria) ? categoria : 'CREA',
      descrizione: String(descrizione || '').slice(0, 500),
      snapshot: snapshot || null
    });
  } catch (_) {
    // Non blocca mai l'operazione principale se audit_log non è ancora stato migrato
  }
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
      let auditReady = true;
      try { await sbFetch(cfg, 'aziende', 'GET', 'select=id&limit=1'); } catch (_) { v4Ready = false; }
      try { await sbFetch(cfg, 'audit_log', 'GET', 'select=id&limit=1'); } catch (_) { auditReady = false; }
      return res.status(200).json({ ok: true, configured: true, connected: true, v4_ready: v4Ready, audit_ready: auditReady, schema: SCHEMA });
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
    const studentPin = cleanPin(body.student_pin);
    const teacherPin = String(body.teacher_pin || '').trim();

    // ---- AUTENTICAZIONE STUDENTE (VERIFICA PIN 4 CIFRE SE ASSEGNATO) ----
    if (action === 'student_auth') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Inserisci sia il Codice Classe sia il Codice Studente.' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) {
        return res.status(401).json({ error: check.error, pin_required: true });
      }
      return res.status(200).json({ ok: true, pin_required: Boolean(check.required) });
    }

    // ---- AUTENTICAZIONE DOCENTE (PIN DOCENTE) ----
    if (action === 'teacher_auth') {
      if (!isTeacherAuth(body)) {
        return res.status(401).json({ error: 'PIN Docente non valido (predefinito: 2026).' });
      }
      return res.status(200).json({ ok: true });
    }

    if (action === 'sync') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'codice_classe e codice_studente obbligatori' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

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
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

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
      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azienda_nome: body.azienda_nome || '',
        azione: existing.length ? 'MODIFICA_ANAGRAFICA' : 'NUOVA_ANAGRAFICA',
        categoria: existing.length ? 'MODIFICA' : 'CREA',
        descrizione: `${payload.tipo.toUpperCase()} ${payload.codice} — ${payload.ragione_sociale}`,
        snapshot: payload
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'delete_anagrafica') {
      const id = Number(body.id);
      if (!codiceClasse || !codiceStudente || !id) {
        return res.status(400).json({ error: 'ID anagrafica mancante' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const existing = await sbFetch(cfg, 'anagrafiche', 'GET', q).catch(() => []);
      if (existing.length) {
        await writeAuditLog(cfg, {
          codice_classe: codiceClasse,
          codice_studente: codiceStudente,
          azienda_nome: body.azienda_nome || '',
          azione: 'ELIMINA_ANAGRAFICA',
          categoria: 'ELIMINA',
          descrizione: `Eliminata anagrafica: ${existing[0].ragione_sociale} (${existing[0].codice || existing[0].tipo})`,
          snapshot: existing[0]
        });
      }
      await sbFetch(cfg, 'anagrafiche', 'DELETE', q);
      return res.status(200).json({ ok: true });
    }

    if (action === 'upsert_azienda') {
      const a = body.azienda || {};
      if (!codiceClasse || !codiceStudente || !a.ragione_sociale) {
        return res.status(400).json({ error: 'Dati azienda incompleti' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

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
      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const existing = await sbFetch(cfg, 'aziende', 'GET', q);
      const saved = existing.length
        ? await sbFetch(cfg, 'aziende', 'PATCH', q, payload)
        : await sbFetch(cfg, 'aziende', 'POST', '', payload);
      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azienda_nome: payload.ragione_sociale,
        azione: existing.length ? 'MODIFICA_AZIENDA' : 'NUOVA_AZIENDA',
        categoria: existing.length ? 'MODIFICA' : 'CREA',
        descrizione: `${payload.ragione_sociale} (${payload.forma_giuridica} · IVA ${payload.periodicita_iva})`,
        snapshot: payload
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'add_operazione') {
      const op = body.op || {};
      if (!codiceClasse || !codiceStudente || !op.descrizione || !Array.isArray(op.righe)) {
        return res.status(400).json({ error: 'Dati operazione incompleti' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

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
        saved = await sbFetch(cfg, 'operazioni', 'POST', '', baseRecord);
      }
      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azienda_nome: body.azienda_nome || '',
        azione: 'NUOVA_SCRITTURA',
        categoria: 'CREA',
        descrizione: formatOpSummary(fullRecord),
        snapshot: fullRecord
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'delete_operazione') {
      const id = Number(body.id);
      if (!codiceClasse || !codiceStudente || !id) {
        return res.status(400).json({ error: 'ID operazione mancante' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const existing = await sbFetch(cfg, 'operazioni', 'GET', q).catch(() => []);
      if (existing.length) {
        await writeAuditLog(cfg, {
          codice_classe: codiceClasse,
          codice_studente: codiceStudente,
          azienda_nome: body.azienda_nome || '',
          azione: 'ELIMINA_SCRITTURA',
          categoria: 'ELIMINA',
          descrizione: `ELIMINATA: ${formatOpSummary(existing[0])}`,
          snapshot: existing[0]
        });
      }
      await sbFetch(cfg, 'operazioni', 'DELETE', q);
      return res.status(200).json({ ok: true });
    }

    if (action === 'add_scadenza') {
      const s = body.scadenza || {};
      if (!codiceClasse || !codiceStudente || !s.codice_tributo) {
        return res.status(400).json({ error: 'Dati scadenza F24 incompleti' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const payload = {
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
      };
      const saved = await sbFetch(cfg, 'scadenze_fiscali', 'POST', '', payload);
      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azienda_nome: body.azienda_nome || '',
        azione: 'F24_GENERATO',
        categoria: 'CREA',
        descrizione: `F24 Tributo ${payload.codice_tributo} — ${payload.descrizione} (€ ${formatEur(payload.importo)})`,
        snapshot: payload
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'mark_scadenza_versata') {
      const id = Number(body.id);
      if (!codiceClasse || !codiceStudente || !id) {
        return res.status(400).json({ error: 'Parametri mancanti' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const saved = await sbFetch(cfg, 'scadenze_fiscali', 'PATCH', q, { versato: true });
      const row = Array.isArray(saved) && saved[0] ? saved[0] : { id };
      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azienda_nome: body.azienda_nome || '',
        azione: 'F24_VERSATO',
        categoria: 'MODIFICA',
        descrizione: `Versamento F24 confermato: ${row.codice_tributo || '#' + id} (€ ${formatEur(row.importo || 0)})`,
        snapshot: row
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'add_conto') {
      const c = body.conto || {};
      if (!codiceClasse || !c.nome) {
        return res.status(400).json({ error: 'Dati conto incompleti' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const payload = {
        codice_classe: codiceClasse,
        codice: String(c.codice || '99.01').slice(0, 16),
        nome: String(c.nome).slice(0, 120),
        nat: ['ATTIVO', 'PASSIVO', 'COSTO', 'RICAVO', 'IVA'].includes(c.nat) ? c.nat : 'COSTO',
        sez: c.sez === 'A' ? 'A' : 'D',
        gruppo: String(c.gruppo || 'Personalizzato').slice(0, 60)
      };
      const saved = await sbFetch(cfg, 'conti', 'POST', '', payload);
      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente || 'DOCENTE',
        azione: 'NUOVO_CONTO',
        categoria: 'CREA',
        descrizione: `Conto aggiunto: ${payload.codice} ${payload.nome} (${payload.nat})`,
        snapshot: payload
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'update_conto') {
      const c = body.conto || {};
      const oldNome = String(body.old_nome || c.nome || '').trim();
      if (!codiceClasse || !oldNome || !c.nome) {
        return res.status(400).json({ error: 'Parametri aggiornamento conto mancanti' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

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
      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente || 'DOCENTE',
        azione: 'MODIFICA_CONTO',
        categoria: 'MODIFICA',
        descrizione: `Conto aggiornato: ${oldNome} → ${payload.codice} ${payload.nome}`,
        snapshot: payload
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'delete_conto') {
      const nome = String(body.nome || '').trim();
      if (!codiceClasse || !nome) {
        return res.status(400).json({ error: 'Nome conto mancante' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&nome=eq.${encodeURIComponent(nome)}`;
      const existing = await sbFetch(cfg, 'conti', 'GET', q).catch(() => []);
      if (existing.length) {
        await writeAuditLog(cfg, {
          codice_classe: codiceClasse,
          codice_studente: codiceStudente || 'DOCENTE',
          azione: 'ELIMINA_CONTO',
          categoria: 'ELIMINA',
          descrizione: `Eliminato conto personalizzato: ${existing[0].codice} ${existing[0].nome}`,
          snapshot: existing[0]
        });
      }
      await sbFetch(cfg, 'conti', 'DELETE', q);
      return res.status(200).json({ ok: true });
    }

    // ---- CONSOLE DOCENTE COMPLETA (PROTETTA DA PIN DOCENTE) ----
    if (action === 'teacher_class_dashboard' || action === 'list_class_progress') {
      if (!codiceClasse) return res.status(400).json({ error: 'codice_classe obbligatorio' });
      const requirePin = action === 'teacher_class_dashboard';
      if (requirePin && !isTeacherAuth(body)) {
        return res.status(401).json({ error: 'PIN Docente non valido (predefinito: 2026).' });
      }
      const teacherAuthed = isTeacherAuth(body);

      let auditReady = true;
      let pinsReady = true;
      const qCls = `codice_classe=eq.${encodeURIComponent(codiceClasse)}`;
      const [ops, f24s, azs, auditRows, pinRows, allOpsCls, allAzCls, allPinCls, allAuditCls] = await Promise.all([
        sbFetch(cfg, 'operazioni', 'GET', `${qCls}&order=created_at.desc&limit=800`),
        sbFetch(cfg, 'scadenze_fiscali', 'GET', `${qCls}&order=created_at.desc&limit=400`),
        sbFetch(cfg, 'aziende', 'GET', `${qCls}&order=id.asc`).catch(() => []),
        sbFetch(cfg, 'audit_log', 'GET', `app=eq.contascuola&${qCls}&order=created_at.desc&limit=500`).catch(() => { auditReady = false; return []; }),
        teacherAuthed
          ? sbFetch(cfg, 'studenti_pin', 'GET', `${qCls}&order=codice_studente.asc`).catch(() => { pinsReady = false; return []; })
          : Promise.resolve([]),
        teacherAuthed ? sbFetch(cfg, 'operazioni', 'GET', 'select=codice_classe&limit=1000').catch(() => []) : Promise.resolve([]),
        teacherAuthed ? sbFetch(cfg, 'aziende', 'GET', 'select=codice_classe&limit=1000').catch(() => []) : Promise.resolve([]),
        teacherAuthed ? sbFetch(cfg, 'studenti_pin', 'GET', 'select=codice_classe&limit=1000').catch(() => []) : Promise.resolve([]),
        teacherAuthed ? sbFetch(cfg, 'audit_log', 'GET', 'select=codice_classe,azione&app=eq.contascuola&limit=1000').catch(() => []) : Promise.resolve([])
      ]);

      const classiSet = new Set();
      [...(allOpsCls || []), ...(allAzCls || []), ...(allPinCls || []), ...(allAuditCls || [])].forEach((r) => {
        const c = cleanCode(r && r.codice_classe);
        if (c && c !== 'STANDARD') classiSet.add(c);
      });
      const classiPresenti = Array.from(classiSet).sort();

      const azMap = {};
      (azs || []).forEach((a) => { azMap[a.id] = a.ragione_sociale; });

      const pinMap = {};
      (pinRows || []).forEach((p) => { pinMap[cleanCode(p.codice_studente)] = p; });

      const summary = {};
      const ensure = (k) => {
        const key = cleanCode(k, 'N/D');
        if (!summary[key]) {
          const p = pinMap[key];
          summary[key] = {
            codice: key,
            aziende: [],
            scritture: 0,
            f24_totali: 0,
            f24_versati: 0,
            ultima_attivita: null,
            has_pin: Boolean(p && p.attivo),
            pin_code: teacherAuthed && p ? p.pin_code : null
          };
        }
        return summary[key];
      };
      const touchTime = (s, ts) => {
        if (!ts) return;
        if (!s.ultima_attivita || String(ts) > String(s.ultima_attivita)) {
          s.ultima_attivita = ts;
        }
      };

      (pinRows || []).forEach((p) => ensure(p.codice_studente));
      (azs || []).forEach((r) => {
        const s = ensure(r.codice_studente);
        if (r.ragione_sociale && !s.aziende.includes(r.ragione_sociale)) s.aziende.push(r.ragione_sociale);
        touchTime(s, r.created_at);
      });
      (ops || []).forEach((r) => {
        const s = ensure(r.codice_studente);
        s.scritture += 1;
        touchTime(s, r.created_at);
      });
      (f24s || []).forEach((r) => {
        const s = ensure(r.codice_studente);
        s.f24_totali += 1;
        if (r.versato) s.f24_versati += 1;
        touchTime(s, r.created_at);
      });
      (auditRows || []).forEach((r) => {
        if (r.codice_studente && r.codice_studente !== 'DOCENTE' && r.codice_studente !== 'SISTEMA') {
          touchTime(ensure(r.codice_studente), r.created_at);
        }
      });

      // Unisci audit_log reale + storico pregresso da operazioni/scadenze (senza duplicati)
      const loggedOpIds = new Set();
      const loggedF24Ids = new Set();
      const mergedAudit = (auditRows || []).map((r) => {
        if (r.azione === 'NUOVA_SCRITTURA' && r.snapshot && r.snapshot.id) loggedOpIds.add(String(r.snapshot.id));
        if (r.azione === 'F24_GENERATO' && r.snapshot && r.snapshot.id) loggedF24Ids.add(String(r.snapshot.id));
        return {
          id: r.id,
          source: 'audit_log',
          codice_studente: r.codice_studente,
          azienda_nome: r.azienda_nome || '',
          azione: r.azione,
          categoria: r.categoria,
          descrizione: r.descrizione,
          restorable: r.categoria === 'ELIMINA' && Boolean(r.snapshot) && ['ELIMINA_SCRITTURA', 'ELIMINA_ANAGRAFICA', 'ELIMINA_CONTO'].includes(r.azione),
          created_at: r.created_at
        };
      });

      (ops || []).forEach((op) => {
        if (loggedOpIds.has(String(op.id))) return;
        mergedAudit.push({
          id: 'hist_op_' + op.id,
          source: 'storico',
          codice_studente: op.codice_studente,
          azienda_nome: azMap[op.azienda_id] || 'Azienda base',
          azione: 'NUOVA_SCRITTURA',
          categoria: 'CREA',
          descrizione: formatOpSummary(op),
          restorable: false,
          created_at: op.created_at || (op.data_operazione ? op.data_operazione + 'T00:00:00Z' : null)
        });
      });

      (f24s || []).forEach((f) => {
        if (loggedF24Ids.has(String(f.id))) return;
        mergedAudit.push({
          id: 'hist_f24_' + f.id,
          source: 'storico',
          codice_studente: f.codice_studente,
          azienda_nome: azMap[f.azienda_id] || 'Azienda base',
          azione: f.versato ? 'F24_VERSATO' : 'F24_GENERATO',
          categoria: f.versato ? 'MODIFICA' : 'CREA',
          descrizione: `F24 Tributo ${f.codice_tributo} — ${f.descrizione} (€ ${formatEur(f.importo)})${f.versato ? ' [VERSATO]' : ''}`,
          restorable: false,
          created_at: f.created_at || null
        });
      });

      mergedAudit.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

      const studentiList = Object.values(summary).sort((a, b) => a.codice.localeCompare(b.codice));

      return res.status(200).json({
        ok: true,
        codice_classe: codiceClasse,
        migration_ready: auditReady && pinsReady,
        classi_presenti: classiPresenti,
        studenti: studentiList,
        audit_log: mergedAudit.slice(0, 500),
        pins: teacherAuthed ? (pinRows || []) : []
      });
    }

    // ---- CERCA STUDENTE SU TUTTE LE CLASSI SUL CLOUD (SOLO DOCENTE) ----
    if (action === 'teacher_find_student') {
      if (!isTeacherAuth(body)) return res.status(401).json({ error: 'PIN Docente non valido.' });
      const needle = cleanCode(body.codice_studente);
      if (!needle) return res.status(400).json({ error: 'Inserisci un codice studente da cercare (es. 4G-04).' });
      const qLike = `codice_studente=ilike.${encodeURIComponent('*' + needle + '*')}&limit=400`;
      const [ops, azs, f24s, pins, audits] = await Promise.all([
        sbFetch(cfg, 'operazioni', 'GET', `${qLike}&order=created_at.desc`).catch(() => []),
        sbFetch(cfg, 'aziende', 'GET', qLike).catch(() => []),
        sbFetch(cfg, 'scadenze_fiscali', 'GET', qLike).catch(() => []),
        sbFetch(cfg, 'studenti_pin', 'GET', qLike).catch(() => []),
        sbFetch(cfg, 'audit_log', 'GET', `app=eq.contascuola&${qLike}&order=created_at.desc`).catch(() => [])
      ]);
      const grouped = {};
      const ensureHit = (cls, stud) => {
        const c = cleanCode(cls, 'N/D');
        const s = cleanCode(stud, 'N/D');
        const k = `${c}__${s}`;
        if (!grouped[k]) {
          grouped[k] = { codice_classe: c, codice_studente: s, scritture: 0, aziende: 0, f24: 0, has_pin: false, ultima_attivita: null };
        }
        return grouped[k];
      };
      const touch = (h, ts) => { if (ts && (!h.ultima_attivita || String(ts) > String(h.ultima_attivita))) h.ultima_attivita = ts; };
      (ops || []).forEach((r) => { const h = ensureHit(r.codice_classe, r.codice_studente); h.scritture += 1; touch(h, r.created_at); });
      (azs || []).forEach((r) => { const h = ensureHit(r.codice_classe, r.codice_studente); h.aziende += 1; touch(h, r.created_at); });
      (f24s || []).forEach((r) => { const h = ensureHit(r.codice_classe, r.codice_studente); h.f24 += 1; touch(h, r.created_at); });
      (pins || []).forEach((r) => { const h = ensureHit(r.codice_classe, r.codice_studente); if (r.attivo) h.has_pin = true; });
      (audits || []).forEach((r) => { const h = ensureHit(r.codice_classe, r.codice_studente); touch(h, r.created_at); });
      const hits = Object.values(grouped).sort((a, b) => (b.scritture - a.scritture) || a.codice_classe.localeCompare(b.codice_classe));
      return res.status(200).json({ ok: true, needle, hits });
    }

    // ---- SPOSTA DATI STUDENTE DA UNA CLASSE ERRATA ALLA CLASSE CORRETTA (SOLO DOCENTE) ----
    if (action === 'teacher_move_student_class') {
      if (!isTeacherAuth(body)) return res.status(401).json({ error: 'PIN Docente non valido.' });
      const fromCls = cleanCode(body.from_classe);
      const toCls = cleanCode(body.to_classe);
      const stud = cleanCode(body.codice_studente);
      if (!fromCls || !toCls || !stud || fromCls === toCls) {
        return res.status(400).json({ error: 'Parametri spostamento classe non validi.' });
      }
      const q = `codice_classe=eq.${encodeURIComponent(fromCls)}&codice_studente=eq.${encodeURIComponent(stud)}`;
      const movedOps = await sbFetch(cfg, 'operazioni', 'PATCH', q, { codice_classe: toCls }).catch(() => []);
      const movedAz = await sbFetch(cfg, 'aziende', 'PATCH', q, { codice_classe: toCls }).catch(() => []);
      const movedF24 = await sbFetch(cfg, 'scadenze_fiscali', 'PATCH', q, { codice_classe: toCls }).catch(() => []);
      const movedAnag = await sbFetch(cfg, 'anagrafiche', 'PATCH', q, { codice_classe: toCls }).catch(() => []);
      await writeAuditLog(cfg, {
        codice_classe: toCls,
        codice_studente: 'DOCENTE',
        azione: 'DOCENTE_SPOSTA_CLASSE',
        categoria: 'DOCENTE',
        descrizione: `Spostati i dati di ${stud} da ${fromCls} → ${toCls} (${movedOps.length} scritture, ${movedAz.length} aziende, ${movedF24.length} F24, ${movedAnag.length} anagrafiche).`
      });
      return res.status(200).json({
        ok: true,
        moved: { scritture: movedOps.length, aziende: movedAz.length, f24: movedF24.length, anagrafiche: movedAnag.length }
      });
    }

    // ---- ISPEZIONE E MODIFICA SCRITTURE SINGOLO STUDENTE (SOLO DOCENTE) ----
    if (action === 'teacher_student_detail') {
      if (!isTeacherAuth(body)) return res.status(401).json({ error: 'PIN Docente non valido.' });
      if (!codiceClasse || !codiceStudente) return res.status(400).json({ error: 'Parametri mancanti' });
      const qBase = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const [operazioni, aziende, scadenze] = await Promise.all([
        sbFetch(cfg, 'operazioni', 'GET', `${qBase}&order=created_at.desc,id.desc`),
        sbFetch(cfg, 'aziende', 'GET', `${qBase}&order=id.asc`).catch(() => []),
        sbFetch(cfg, 'scadenze_fiscali', 'GET', `${qBase}&order=created_at.desc`).catch(() => [])
      ]);
      return res.status(200).json({ ok: true, codice_studente: codiceStudente, aziende, operazioni, scadenze });
    }

    if (action === 'teacher_update_operazione') {
      if (!isTeacherAuth(body)) return res.status(401).json({ error: 'PIN Docente non valido.' });
      const op = body.op || {};
      const id = Number(op.id || body.id);
      if (!codiceClasse || !codiceStudente || !id) {
        return res.status(400).json({ error: 'Parametri operazione mancanti.' });
      }
      const righe = Array.isArray(op.righe)
        ? op.righe
            .map((r) => ({
              conto: String(r.conto || '').trim().slice(0, 120),
              dare: Math.round((Number(r.dare) || 0) * 100) / 100,
              avere: Math.round((Number(r.avere) || 0) * 100) / 100
            }))
            .filter((r) => r.conto && (r.dare > 0 || r.avere > 0))
        : [];
      if (righe.length < 2) {
        return res.status(400).json({ error: 'Inserisci almeno 2 righe valide in Partita Doppia.' });
      }
      const totD = Math.round(righe.reduce((s, r) => s + r.dare, 0) * 100) / 100;
      const totA = Math.round(righe.reduce((s, r) => s + r.avere, 0) * 100) / 100;
      if (totD <= 0 || Math.abs(totD - totA) > 0.01) {
        return res.status(400).json({ error: `La scrittura non quadra: Dare € ${formatEur(totD)} ≠ Avere € ${formatEur(totA)}.` });
      }
      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const existing = await sbFetch(cfg, 'operazioni', 'GET', q);
      if (!existing.length) {
        return res.status(404).json({ error: 'Scrittura non trovata su Supabase.' });
      }
      const patch = {
        causale: String(op.causale || existing[0].causale || 'VR').toUpperCase().slice(0, 10),
        data_operazione: String(op.data_operazione || existing[0].data_operazione || '2026-03-18').slice(0, 10),
        descrizione: String(op.descrizione || existing[0].descrizione || 'Scrittura').trim().slice(0, 300),
        documento: op.documento ? String(op.documento).trim().slice(0, 80) : null,
        righe
      };
      const updated = await sbFetch(cfg, 'operazioni', 'PATCH', q, patch);
      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azienda_nome: body.azienda_nome || '',
        azione: 'DOCENTE_MODIFICA_SCRITTURA',
        categoria: 'DOCENTE',
        descrizione: `Docente ha modificato scrittura #${id}: ${formatOpSummary(patch)}`,
        snapshot: existing[0]
      });
      return res.status(200).json({ ok: true, updated: (updated && updated[0]) || { ...existing[0], ...patch } });
    }

    if (action === 'teacher_delete_operazione') {
      if (!isTeacherAuth(body)) return res.status(401).json({ error: 'PIN Docente non valido.' });
      const id = Number(body.id);
      if (!codiceClasse || !codiceStudente || !id) {
        return res.status(400).json({ error: 'Parametri operazione mancanti.' });
      }
      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const existing = await sbFetch(cfg, 'operazioni', 'GET', q).catch(() => []);
      if (existing.length) {
        await writeAuditLog(cfg, {
          codice_classe: codiceClasse,
          codice_studente: codiceStudente,
          azienda_nome: body.azienda_nome || '',
          azione: 'ELIMINA_SCRITTURA',
          categoria: 'ELIMINA',
          descrizione: `[Docente] Eliminata scrittura: ${formatOpSummary(existing[0])}`,
          snapshot: existing[0]
        });
      }
      await sbFetch(cfg, 'operazioni', 'DELETE', q);
      return res.status(200).json({ ok: true });
    }

    // ---- RIPRISTINO DA SCATOLA NERA (SOLO DOCENTE) ----
    if (action === 'teacher_restore_audit') {
      if (!isTeacherAuth(body)) return res.status(401).json({ error: 'PIN Docente non valido.' });
      const auditId = Number(body.audit_id);
      if (!auditId) return res.status(400).json({ error: 'ID log mancante' });
      const rows = await sbFetch(cfg, 'audit_log', 'GET', `id=eq.${auditId}&limit=1`);
      if (!rows.length || !rows[0].snapshot) {
        return res.status(404).json({ error: 'Voce di log o snapshot di backup non trovato.' });
      }
      const entry = rows[0];
      const snap = entry.snapshot;
      if (entry.azione === 'ELIMINA_SCRITTURA') {
        const rec = {
          id: Number(snap.id) || Date.now(),
          codice_classe: entry.codice_classe,
          codice_studente: entry.codice_studente,
          azienda_id: snap.azienda_id ? Number(snap.azienda_id) : null,
          causale: snap.causale || 'VR',
          data_operazione: snap.data_operazione || '2026-03-18',
          descrizione: snap.descrizione || 'Scrittura ripristinata',
          documento: snap.documento || null,
          righe: Array.isArray(snap.righe) ? snap.righe : []
        };
        try {
          await sbFetch(cfg, 'operazioni', 'POST', '', {
            ...rec,
            anagrafica_id: snap.anagrafica_id || null,
            anagrafica_nome: snap.anagrafica_nome || ''
          });
        } catch (_) {
          await sbFetch(cfg, 'operazioni', 'POST', '', rec);
        }
        await writeAuditLog(cfg, {
          codice_classe: entry.codice_classe,
          codice_studente: entry.codice_studente,
          azienda_nome: entry.azienda_nome || '',
          azione: 'RIPRISTINA_SCRITTURA',
          categoria: 'DOCENTE',
          descrizione: `Docente ha ripristinato: ${formatOpSummary(rec)}`,
          snapshot: rec
        });
        return res.status(200).json({ ok: true, restored: 'operazione' });
      }
      if (entry.azione === 'ELIMINA_ANAGRAFICA') {
        await sbFetch(cfg, 'anagrafiche', 'POST', '', snap);
        await writeAuditLog(cfg, {
          codice_classe: entry.codice_classe,
          codice_studente: entry.codice_studente,
          azienda_nome: entry.azienda_nome || '',
          azione: 'RIPRISTINA_ANAGRAFICA',
          categoria: 'DOCENTE',
          descrizione: `Docente ha ripristinato anagrafica: ${snap.ragione_sociale || ''}`,
          snapshot: snap
        });
        return res.status(200).json({ ok: true, restored: 'anagrafica' });
      }
      if (entry.azione === 'ELIMINA_CONTO') {
        const contoRec = {
          codice_classe: entry.codice_classe,
          codice: snap.codice || '99.01',
          nome: snap.nome,
          nat: snap.nat || 'COSTO',
          sez: snap.sez || 'D',
          gruppo: snap.gruppo || 'Personalizzato'
        };
        await sbFetch(cfg, 'conti', 'POST', '', contoRec);
        await writeAuditLog(cfg, {
          codice_classe: entry.codice_classe,
          codice_studente: entry.codice_studente,
          azione: 'RIPRISTINA_CONTO',
          categoria: 'DOCENTE',
          descrizione: `Docente ha ripristinato conto: ${contoRec.codice} ${contoRec.nome}`,
          snapshot: contoRec
        });
        return res.status(200).json({ ok: true, restored: 'conto' });
      }
      return res.status(400).json({ error: 'Tipo di operazione non ripristinabile automaticamente.' });
    }

    // ---- GESTIONE CODICI SEGRETI STUDENTI 4 CIFRE (SOLO DOCENTE — CONDIVISI CON PMS) ----
    if (action === 'teacher_pins_generate_batch') {
      if (!isTeacherAuth(body)) return res.status(401).json({ error: 'PIN Docente non valido.' });
      if (!codiceClasse) return res.status(400).json({ error: 'Codice Classe obbligatorio.' });
      const codes = Array.isArray(body.codici_studenti)
        ? body.codici_studenti.map((c) => cleanCode(c)).filter(Boolean)
        : [];
      if (!codes.length) return res.status(400).json({ error: 'Nessun codice studente specificato.' });
      const overwrite = Boolean(body.overwrite);

      const qCls = `codice_classe=eq.${encodeURIComponent(codiceClasse)}`;
      const existing = await sbFetch(cfg, 'studenti_pin', 'GET', qCls);
      const existingMap = {};
      (existing || []).forEach((r) => { existingMap[cleanCode(r.codice_studente)] = r; });

      let created = 0;
      let updated = 0;
      for (const stud of codes) {
        const cur = existingMap[stud];
        const newPin = genPin4();
        if (!cur) {
          await sbFetch(cfg, 'studenti_pin', 'POST', '', {
            id: genId(),
            codice_classe: codiceClasse,
            codice_studente: stud,
            pin_code: newPin,
            attivo: true
          });
          created += 1;
        } else if (overwrite) {
          await sbFetch(cfg, 'studenti_pin', 'PATCH', `id=eq.${cur.id}`, {
            pin_code: newPin,
            attivo: true,
            updated_at: new Date().toISOString()
          });
          updated += 1;
        }
      }

      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: 'DOCENTE',
        azione: 'DOCENTE_GENERA_PIN',
        categoria: 'DOCENTE',
        descrizione: `Generati PIN 4 cifre per classe ${codiceClasse}: ${created} nuovi, ${updated} rigenerati.`
      });

      const pins = await sbFetch(cfg, 'studenti_pin', 'GET', `${qCls}&order=codice_studente.asc`);
      return res.status(200).json({ ok: true, created, updated, pins });
    }

    if (action === 'teacher_pin_set') {
      if (!isTeacherAuth(body)) return res.status(401).json({ error: 'PIN Docente non valido.' });
      if (!codiceClasse || !codiceStudente) return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });
      const pinCode = cleanPin(body.pin_code) || genPin4();
      if (pinCode.length < 4) return res.status(400).json({ error: 'Il codice segreto deve avere almeno 4 cifre.' });

      const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const existing = await sbFetch(cfg, 'studenti_pin', 'GET', q);
      const saved = existing.length
        ? await sbFetch(cfg, 'studenti_pin', 'PATCH', `id=eq.${existing[0].id}`, {
            pin_code: pinCode,
            attivo: true,
            updated_at: new Date().toISOString()
          })
        : await sbFetch(cfg, 'studenti_pin', 'POST', '', {
            id: genId(),
            codice_classe: codiceClasse,
            codice_studente: codiceStudente,
            pin_code: pinCode,
            attivo: true
          });

      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azione: 'DOCENTE_IMPOSTA_PIN',
        categoria: 'DOCENTE',
        descrizione: `Docente ha impostato/rigenerato il codice segreto per ${codiceStudente}.`
      });
      return res.status(200).json({ ok: true, saved: Array.isArray(saved) ? saved[0] : saved });
    }

    if (action === 'teacher_pin_delete') {
      if (!isTeacherAuth(body)) return res.status(401).json({ error: 'PIN Docente non valido.' });
      if (!codiceClasse || !codiceStudente) return res.status(400).json({ error: 'Parametri mancanti.' });
      const q = `codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      await sbFetch(cfg, 'studenti_pin', 'DELETE', q);
      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azione: 'DOCENTE_RIMUOVI_PIN',
        categoria: 'DOCENTE',
        descrizione: `Docente ha rimosso il blocco PIN per ${codiceStudente} (accesso libero).`
      });
      return res.status(200).json({ ok: true });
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
        aliquota_iva: (d.aliquota_iva !== undefined && d.aliquota_iva !== null && d.aliquota_iva !== '') ? Number(d.aliquota_iva) : 10,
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
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const q = `id=eq.${id}&codice_classe=eq.${encodeURIComponent(codiceClasse)}&codice_studente=eq.${encodeURIComponent(codiceStudente)}`;
      const saved = await sbFetch(cfg, 'pms_documenti', 'PATCH', q, {
        contabilizzato: true,
        operazione_id: body.operazione_id ? Number(body.operazione_id) : null
      });
      await writeAuditLog(cfg, {
        codice_classe: codiceClasse,
        codice_studente: codiceStudente,
        azione: 'DOC_PMS_CONTABILIZZATO',
        categoria: 'CREA',
        descrizione: `Documento PMS #${id} contabilizzato in Prima Nota`
      });
      return res.status(200).json({ ok: true, saved });
    }

    if (action === 'pms_fetch_scorte') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'codice_classe e codice_studente obbligatori' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });
      try {
        const resorts = await sbFetch(
          cfg,
          'pms_resorts',
          'GET',
          `codice_classe=eq.${encodeURIComponent(codiceClasse)}&order=created_at.desc`
        ).catch(() => []);
        const myResorts = (resorts || []).filter((r) => {
          const own = cleanCode(r.owner_studente) === codiceStudente;
          const mem = Array.isArray(r.membri) && r.membri.map((m) => cleanCode(m)).includes(codiceStudente);
          return own || mem;
        });
        if (!myResorts.length) {
          return res.status(200).json({ ok: true, resorts: [], scorte: [] });
        }
        const ids = myResorts.map((r) => Number(r.id)).filter(Boolean);
        const scorteAll = await sbFetch(
          cfg,
          'pms_magazzino_scorte',
          'GET',
          `resort_id=in.(${ids.join(',')})&order=reparto.asc,codice.asc`
        ).catch(() => []);
        const rNameMap = {};
        myResorts.forEach((r) => { rNameMap[Number(r.id)] = r.nome; });
        const scorte = (scorteAll || []).map((s) => ({
          ...s,
          resort_nome: rNameMap[Number(s.resort_id)] || 'Resort'
        }));
        return res.status(200).json({
          ok: true,
          resorts: myResorts.map((r) => ({ id: r.id, nome: r.nome, slug: r.slug })),
          scorte
        });
      } catch (err) {
        return res.status(200).json({ ok: false, resorts: [], scorte: [], error: err.message });
      }
    }

    if (action === 'escape_submit') {
      const escKey = ['hotel', 'societa', 'granpremio_spa'].includes(body.escape_key) ? body.escape_key : 'societa';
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
      const escKey = ['hotel', 'societa', 'granpremio_spa'].includes(body.escape_key) ? body.escape_key : 'societa';
      const cls = (codiceClasse || 'CLASSE').toUpperCase();
      try {
        if (escKey === 'granpremio_spa') {
          const auditRows = await sbFetch(
            cfg,
            'audit_log',
            'GET',
            `app=eq.contascuola&azione=eq.LAB_GRANPREMIO_SPA_CONSEGNA&codice_classe=eq.${encodeURIComponent(cls)}&order=created_at.desc&limit=300`
          );
          const mapped = (auditRows || [])
            .map((r) => {
              const s = r.snapshot || {};
              return {
                codice_studente: String(r.codice_studente || '').toUpperCase(),
                tempo_reale_sec: Number(s.tempo_reale_sec) || 1,
                penalita_sec: Number(s.penalita_sec) || 0,
                tempo_effettivo_sec: Number(s.tempo_effettivo_sec) || 999999,
                errori: Number(s.errori) || 0,
                indizi: Number(s.indizi) || 0,
                voto: s.voto_decimi ? `${Number(s.voto_decimi).toFixed(1)}/10` : '—',
                round_superati: Number(s.round_superati) || 0,
                created_at: r.created_at
              };
            })
            .filter((r) => r.codice_studente && r.round_superati >= 6)
            .sort((a, b) => (a.tempo_effettivo_sec - b.tempo_effettivo_sec) || (a.errori - b.errori));
          const bestByStud = new Map();
          mapped.forEach((r) => {
            if (!bestByStud.has(r.codice_studente)) bestByStud.set(r.codice_studente, r);
          });
          return res.status(200).json({
            ok: true,
            codice_classe: cls,
            totale_tentativi: mapped.length,
            classifica: Array.from(bestByStud.values()).slice(0, 30)
          });
        }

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
      if (!isTeacherAuth(body)) return res.status(401).json({ error: 'PIN Docente non valido (predefinito: 2026).' });
      const escKey = ['hotel', 'societa', 'granpremio_spa'].includes(body.escape_key) ? body.escape_key : 'societa';
      const cls = (codiceClasse || 'CLASSE').toUpperCase();
      if (escKey === 'granpremio_spa') {
        await sbFetch(cfg, 'audit_log', 'DELETE', `app=eq.contascuola&azione=eq.LAB_GRANPREMIO_SPA_CONSEGNA&codice_classe=eq.${encodeURIComponent(cls)}`);
      } else {
        await sbFetch(cfg, 'escape_leaderboard', 'DELETE', `escape_key=eq.${encodeURIComponent(escKey)}&codice_classe=eq.${encodeURIComponent(cls)}`);
      }
      return res.status(200).json({ ok: true });
    }

    if (action === 'spa_lab_submit') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Inserisci Codice Classe e Codice Studente.' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const tappeOk = Math.max(0, Math.min(10, Number(body.tappe_superate) || 0));
      const tappeTot = Math.max(1, Number(body.tappe_totali) || 10);
      const voto = Math.max(0, Math.min(10, Number(body.voto_decimi) || 0));
      const ind = body.indicatori || {};
      const aiuti = Number(body.aiuti_usati) || 0;
      const dsa = Boolean(body.modalita_dsa);
      const nota = String(body.nota_studente || '').trim().slice(0, 400);

      const auditId = genId();
      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: codiceClasse,
          codice_studente: codiceStudente,
          azienda_nome: 'Lab 4ª AFM — K S.p.A.',
          azione: 'LAB_SPA_K_CONSEGNA',
          categoria: 'CREA',
          descrizione: `🎄 Missione K S.p.A. (4ª AFM): ${tappeOk}/${tappeTot} tappe · Voto ${voto.toFixed(1)}/10 (Cont. ${ind.contenuto || 0}/3 · Comp. ${ind.competenze || 0}/4 · Calc. ${ind.calcolo || 0}/3)${dsa ? ' [DSA/BES]' : ''} · Guide aperte: ${aiuti}${nota ? ' — Nota: ' + nota : ''}`,
          snapshot: { tappe_superate: tappeOk, tappe_totali: tappeTot, voto_decimi: voto, indicatori: ind, aiuti_usati: aiuti, modalita_dsa: dsa, nota_studente: nota }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio consegna sul Cloud Supabase: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId, tappe_superate: tappeOk, voto_decimi: voto });
    }

    if (action === 'atto_dividendi_submit') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Inserisci Codice Classe e Codice Studente.' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const forma = String(body.forma_giuridica || 'S.p.A.').slice(0, 12);
      const denom = String(body.denominazione || 'Società Simulata').trim().slice(0, 90);
      const cs = Math.max(0, Number(body.capitale_sociale) || 0);
      const utileNetto = Number(body.utile_netto) || 0;
      const divUnit = Number(body.dividendo_unitario) || 0;
      const divLordo = Number(body.dividendi_lordi) || 0;
      const rit26 = Number(body.ritenuta_26) || 0;
      const tappeOk = Math.max(0, Math.min(4, Number(body.tappe_superate) || 0));
      const voto = Math.max(0, Math.min(10, Number(body.voto_decimi) || 0));
      const ind = body.indicatori || {};
      const aiDomande = Math.max(0, Number(body.ai_domande) || 0);
      const dsa = Boolean(body.modalita_dsa);
      const nota = String(body.nota_studente || '').trim().slice(0, 400);

      const fmtE = (n) => Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const auditId = genId();
      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: codiceClasse,
          codice_studente: codiceStudente,
          azienda_nome: `${denom} ${forma}`.slice(0, 110),
          azione: 'LAB_ATTO_DIVIDENDI_CONSEGNA',
          categoria: 'CREA',
          descrizione: `🏛️ Notaio & CFO (${denom} ${forma}) · CS € ${fmtE(cs)} · Utile Netto € ${fmtE(utileNetto)} · Dividendo € ${fmtE(divUnit)}/titolo (Lordi € ${fmtE(divLordo)} · Rit. 26% € ${fmtE(rit26)}) · Tappe ${tappeOk}/4 · Voto ${voto.toFixed(1)}/10 (Atto ${ind.atto || 0}/3 · Gestione ${ind.gestione || 0}/3 · Dividendi & PD ${ind.dividendi || 0}/4)${dsa ? ' [DSA/BES]' : ''} · Tutor IA: ${aiDomande} dom.${nota ? ' — Nota: ' + nota : ''}`,
          snapshot: {
            forma_giuridica: forma,
            denominazione: denom,
            sede: String(body.sede || '').slice(0, 80),
            oggetto: String(body.oggetto || '').slice(0, 200),
            capitale_sociale: cs,
            num_titoli: Number(body.num_titoli) || 0,
            riserva_stat_pct: Number(body.riserva_stat_pct) || 0,
            ricavi_netti: Number(body.ricavi_netti) || 0,
            costi_netti: Number(body.costi_netti) || 0,
            ires_24: Number(body.ires_24) || 0,
            utile_netto: utileNetto,
            dividendo_unitario: divUnit,
            dividendi_lordi: divLordo,
            ritenuta_26: rit26,
            tappe_superate: tappeOk,
            voto_decimi: voto,
            indicatori: ind,
            ai_domande: aiDomande,
            modalita_dsa: dsa,
            nota_studente: nota
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio consegna sul Cloud Supabase: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId, tappe_superate: tappeOk, voto_decimi: voto });
    }

    if (action === 'recupero_pd_submit') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Inserisci Codice Classe e Codice Studente.' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const moduliOk = Math.max(0, Math.min(6, Number(body.moduli_superati) || 0));
      const voto = Math.max(0, Math.min(10, Number(body.voto_decimi) || 0));
      const punteggi = body.punteggi_moduli || {};
      const nota = String(body.nota_studente || '').trim().slice(0, 400);
      const auditId = genId();
      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: codiceClasse,
          codice_studente: codiceStudente,
          azienda_nome: 'Corso Intensivo Recupero PD',
          azione: 'LAB_RECUPERO_PD_CONSEGNA',
          categoria: 'CREA',
          descrizione: `🧭 Corso Intensivo Recupero Partita Doppia · Moduli superati: ${moduliOk}/6 · Valutazione formativa: ${voto.toFixed(1)}/10 (M1:${punteggi[1] || 0} M2:${punteggi[2] || 0} M3:${punteggi[3] || 0} M4:${punteggi[4] || 0} M5:${punteggi[5] || 0} M6:${punteggi[6] || 0})${nota ? ' — Nota: ' + nota : ''}`,
          snapshot: {
            moduli_superati: moduliOk,
            voto_decimi: voto,
            punteggi_moduli: punteggi,
            nota_studente: nota
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio consegna sul Cloud Supabase: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId, moduli_superati: moduliOk, voto_decimi: voto });
    }

    if (action === 'granpremio_spa_submit') {
      if (!codiceClasse || !codiceStudente) {
        return res.status(400).json({ error: 'Inserisci Codice Classe e Codice Studente.' });
      }
      const check = await verifyStudentPin(cfg, codiceClasse, codiceStudente, studentPin, teacherPin);
      if (!check.ok) return res.status(401).json({ error: check.error, pin_required: true });

      const roundOk = Math.max(0, Math.min(6, Number(body.round_superati) || 0));
      const traccia = String(body.traccia || 'A').slice(0, 6);
      const tempoReale = Math.max(1, parseInt(body.tempo_reale_sec, 10) || 1);
      const penalita = Math.max(0, parseInt(body.penalita_sec, 10) || 0);
      const tempoEff = Math.max(1, parseInt(body.tempo_effettivo_sec, 10) || (tempoReale + penalita));
      const errori = Math.max(0, parseInt(body.errori, 10) || 0);
      const indizi = Math.max(0, parseInt(body.indizi, 10) || 0);
      const voto = Math.max(0, Math.min(10, Number(body.voto_decimi) || 0));
      const dsa = Boolean(body.modalita_dsa);
      const nota = String(body.nota_studente || '').trim().slice(0, 350);
      const fmtMin = (s) => `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
      const auditId = genId();

      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: codiceClasse,
          codice_studente: codiceStudente,
          azienda_nome: `Gran Premio Società (Traccia ${traccia})`,
          azione: 'LAB_GRANPREMIO_SPA_CONSEGNA',
          categoria: 'CREA',
          descrizione: `🏆 Gran Premio Società 4ª AFM (Traccia ${traccia}) · Round ${roundOk}/6 · Voto ${voto.toFixed(1)}/10 · Tempo eff. ${fmtMin(tempoEff)} (reale ${fmtMin(tempoReale)} + pen. ${penalita}s) · Errori: ${errori} · Indizi: ${indizi}${dsa ? ' [DSA/BES]' : ''}${nota ? ' — Nota: ' + nota : ''}`,
          snapshot: {
            traccia,
            round_superati: roundOk,
            voto_decimi: voto,
            tempo_reale_sec: tempoReale,
            penalita_sec: penalita,
            tempo_effettivo_sec: tempoEff,
            errori,
            indizi,
            modalita_dsa: dsa,
            nota_studente: nota
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio consegna Console Docente: ' + err.message });
      }

      // Il podio Gran Premio legge direttamente da audit_log (zero vincoli CHECK su escape_leaderboard)
      return res.status(200).json({ ok: true, id: auditId, podio_saved: roundOk >= 6, round_superati: roundOk, voto_decimi: voto });
    }

    if (action === 'maincourante_race_submit') {
      const cls = codiceClasse || cleanCode(body.codice_classe);
      const stud = String(body.codice_studente || codiceStudente || '').trim().toUpperCase().slice(0, 40);
      if (!cls || !stud) return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });

      const scenOk = Math.max(0, Math.min(4, parseInt(body.scenari_superati, 10) || 0));
      const punti = Math.max(0, parseInt(body.punteggio_kahoot, 10) || 0);
      const tempoSec = Math.max(1, parseInt(body.tempo_secondi, 10) || 1);
      const fmtMin = (s) => `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
      const auditId = genId();

      // Salva direttamente in audit_log (nessun vincolo CHECK su escape_key + subito visibile in Console Docente e Podio Live!)
      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: cls,
          codice_studente: stud,
          azienda_nome: 'Sfida Main Courante 3ª Turismo',
          azione: 'LAB_MAINCOURANTE_RACE',
          categoria: 'CREA',
          descrizione: `🏨 Sfida Main Courante → Fattura & PD (3ª Turismo) · Scenari ${scenOk}/4 · Punteggio ${punti} pt · Tempo ${fmtMin(tempoSec)}`,
          snapshot: { scenari_superati: scenOk, punteggio_kahoot: punti, tempo_secondi: tempoSec }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio classifica Main Courante: ' + err.message });
      }

      return res.status(200).json({ ok: true, id: auditId });
    }

    if (action === 'maincourante_race_leaderboard') {
      const cls = codiceClasse || cleanCode(body.codice_classe);
      if (!cls) return res.status(200).json({ ok: true, rows: [] });
      try {
        const clsFilter = cls === 'TUTTE' ? '' : `&codice_classe=eq.${encodeURIComponent(cls)}`;
        const raw = await sbFetch(
          cfg,
          'audit_log',
          'GET',
          `app=eq.contascuola&azione=eq.LAB_MAINCOURANTE_RACE${clsFilter}&order=created_at.desc&limit=400`
        );
        const bestByStud = new Map();
        (raw || []).forEach((r) => {
          const k = String(r.codice_studente || '').toUpperCase();
          if (!k) return;
          const s = r.snapshot || {};
          const cand = {
            studente: cls === 'TUTTE' ? `${k} (${r.codice_classe || ''})` : k,
            scenari_ok: Number(s.scenari_superati) || 0,
            punti: Number(s.punteggio_kahoot) || 0,
            tempo_sec: Number(s.tempo_secondi) || 0,
            ora: r.created_at
              ? new Date(r.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
              : '—'
          };
          const mapKey = `${String(r.codice_classe || '').toUpperCase()}|${k}`;
          const prev = bestByStud.get(mapKey);
          if (
            !prev ||
            cand.scenari_ok > prev.scenari_ok ||
            (cand.scenari_ok === prev.scenari_ok && cand.punti > prev.punti) ||
            (cand.scenari_ok === prev.scenari_ok && cand.punti === prev.punti && cand.tempo_sec < prev.tempo_sec)
          ) {
            bestByStud.set(mapKey, cand);
          }
        });
        const rows = Array.from(bestByStud.values()).sort(
          (a, b) => (b.scenari_ok - a.scenari_ok) || (b.punti - a.punti) || (a.tempo_sec - b.tempo_sec)
        );
        return res.status(200).json({ ok: true, rows: rows.slice(0, 60) });
      } catch (err) {
        return res.status(200).json({ ok: false, rows: [], error: err.message });
      }
    }

    if (action === 'ciclo_turismo_submit') {
      const cls = codiceClasse || cleanCode(body.codice_classe);
      const stud = String(body.codice_studente || codiceStudente || '').trim().toUpperCase().slice(0, 40);
      if (!cls || !stud) return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });

      const tappeTot = Math.max(0, Math.min(12, parseInt(body.tappe_totali, 10) || 0));
      const tappeSc = Math.max(0, Math.min(4, parseInt(body.tappe_scenario, 10) || 0));
      const scen = String(body.scenario_attivo || 'Il Weekend in Hotel').slice(0, 80);
      const det = body.dettaglio || {};
      const auditId = genId();

      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: cls,
          codice_studente: stud,
          azienda_nome: 'Il Ciclo della Valigia (Turismo)',
          azione: 'LAB_CICLO_TURISMO_CONSEGNA',
          categoria: 'CREA',
          descrizione: `🧳 Ciclo della Valigia (Turismo) · ${tappeTot}/12 tappe completate (Weekend: ${det.weekend || 0}/4 · Gruppo TO: ${det.gruppo || 0}/4 · OTA+Spa: ${det.ota || 0}/4) · Ultimo scenario: ${scen} (${tappeSc}/4)`,
          snapshot: {
            scenario_attivo: scen,
            tappe_scenario: tappeSc,
            tappe_totali: tappeTot,
            dettaglio: det
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio consegna Ciclo Turismo: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId, tappe_totali: tappeTot });
    }

    if (action === 'ciclo_spa_submit') {
      const cls = codiceClasse || cleanCode(body.codice_classe);
      const stud = String(body.codice_studente || codiceStudente || '').trim().toUpperCase().slice(0, 40);
      if (!cls || !stud) return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });

      const tappeTot = Math.max(0, Math.min(17, parseInt(body.tappe_totali, 10) || 0));
      const scen = String(body.scenario_attivo || 'Costituzione S.p.A.').slice(0, 80);
      const det = body.dettaglio || {};
      const auditId = genId();

      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: cls,
          codice_studente: stud,
          azienda_nome: 'Il Ciclo della S.p.A. (Animato)',
          azione: 'LAB_CICLO_SPA_CONSEGNA',
          categoria: 'CREA',
          descrizione: `🏛️ Ciclo della S.p.A. · ${tappeTot}/17 tappe (Costit.: ${det.costituzione || 0}/5 · Impianto: ${det.impianto || 0}/4 · Dividendi: ${det.dividendi || 0}/4 · Aum. Cap.: ${det.aumento || 0}/4) · Ultimo: ${scen}`,
          snapshot: {
            scenario_attivo: scen,
            tappe_totali: tappeTot,
            dettaglio: det
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio consegna Ciclo S.p.A.: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId, tappe_totali: tappeTot });
    }

    if (action === 'erasmus_codesign_submit') {
      const lang = ['it', 'es', 'en'].includes(body.lang) ? body.lang : 'it';
      const role = body.role === 'teacher' ? 'teacher' : 'student';
      const country = String(body.country || 'IT').trim().toUpperCase().slice(0, 6);
      const school = String(body.school || 'Partner School').trim().slice(0, 70);
      const track = String(body.track || '').trim().slice(0, 60);
      const arrClean = (a) => (Array.isArray(a) ? a.map(x => String(x).slice(0, 24)).slice(0, 4) : []);
      const fears = arrClean(body.fears);
      const skills = arrClean(body.skills);
      const formats = arrClean(body.formats);
      const inclusion = arrClean(body.inclusion);
      const dreamIdea = String(body.dream_idea || '').trim().slice(0, 600);
      const auditId = genId();

      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: 'ERASMUS-CODESIGN',
          codice_studente: `${role.toUpperCase()}-${country}`,
          azienda_nome: school,
          azione: 'ERASMUS_CODESIGN_SURVEY',
          categoria: 'CREA',
          descrizione: `🇪🇺 Co-Design Erasmus+ (${lang.toUpperCase()}) · ${role === 'teacher' ? 'Docente' : 'Studente'} · ${country} · ${school} · ${track}${dreamIdea ? ' · Idea: ' + dreamIdea.slice(0, 140) : ''}`,
          snapshot: {
            lang,
            role,
            country,
            school,
            track,
            fears,
            skills,
            formats,
            inclusion,
            dream_idea: dreamIdea
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio Co-Design: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId });
    }

    if (action === 'erasmus_codesign_report') {
      if (teacherPin !== getTeacherPin()) {
        return res.status(401).json({ error: 'PIN Docente non valido (predefinito: 2026).' });
      }
      try {
        const raw = await sbFetch(
          cfg,
          'audit_log',
          'GET',
          `app=eq.contascuola&azione=eq.ERASMUS_CODESIGN_SURVEY&order=created_at.desc&limit=500`
        );
        const rows = (raw || []).map((r) => {
          const s = r.snapshot || {};
          return {
            id: String(r.id),
            created_at: r.created_at,
            lang: s.lang || 'it',
            role: s.role || 'student',
            country: s.country || 'IT',
            school: s.school || r.azienda_nome || '',
            track: s.track || '',
            fears: Array.isArray(s.fears) ? s.fears : [],
            skills: Array.isArray(s.skills) ? s.skills : [],
            formats: Array.isArray(s.formats) ? s.formats : [],
            inclusion: Array.isArray(s.inclusion) ? s.inclusion : [],
            dream_idea: s.dream_idea || ''
          };
        });
        return res.status(200).json({ ok: true, rows });
      } catch (err) {
        return res.status(503).json({ error: 'Errore lettura report Co-Design: ' + err.message });
      }
    }

    if (action === 'missione_3at_submit') {
      const cls = codiceClasse || cleanCode(body.codice_classe);
      const stud = String(body.codice_studente || codiceStudente || '').trim().toUpperCase().slice(0, 40);
      if (!cls || !stud) return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });

      const opOk = Math.max(0, Math.min(20, parseInt(body.operazioni_ok, 10) || 0));
      const opTot = Math.max(1, Math.min(20, parseInt(body.operazioni_tot, 10) || 13));
      const azNome = String(body.azienda_nome || 'Hotel Stella del Salento').slice(0, 80);
      const det = Array.isArray(body.dettaglio) ? body.dettaglio.slice(0, 20) : [];
      const auditId = genId();

      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: cls,
          codice_studente: stud,
          azienda_nome: azNome,
          azione: 'LAB_MISSIONE_3AT_CONSEGNA',
          categoria: 'CREA',
          descrizione: `🧭 Missione 3ª TUR Prima Nota (${azNome}) · ${opOk}/${opTot} operazioni verificate [${det.join(', ')}]`,
          snapshot: {
            azienda_nome: azNome,
            operazioni_ok: opOk,
            operazioni_tot: opTot,
            dettaglio: det
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio consegna Missione 3ª TUR: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId, operazioni_ok: opOk });
    }

    if (action === 'sfida_natale_submit') {
      const cls = codiceClasse || cleanCode(body.codice_classe);
      const stud = String(body.codice_studente || codiceStudente || '').trim().toUpperCase().slice(0, 40);
      if (!cls || !stud) return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });

      const percorso = body.percorso === 'afm' ? '4ª AFM' : '3ª Turismo';
      const traccia = ['A', 'B', 'C'].includes(String(body.traccia || '').toUpperCase())
        ? String(body.traccia).toUpperCase()
        : 'A';
      const stato = ['checkpoint', 'parziale', 'finale'].includes(String(body.stato || '').toLowerCase())
        ? String(body.stato).toLowerCase()
        : 'finale';
      const tappeOk = Math.max(0, Math.min(10, parseInt(body.tappe_ok, 10) || 0));
      const tappeTot = Math.max(1, Math.min(10, parseInt(body.tappe_tot, 10) || (body.percorso === 'afm' ? 6 : 5)));
      const tappaCorr = Math.max(1, Math.min(tappeTot, parseInt(body.tappa_corrente, 10) || Math.min(tappeOk + 1, tappeTot)));
      const errori = Math.max(0, Math.min(999, parseInt(body.errori, 10) || 0));
      const aiuti = Math.max(0, Math.min(999, parseInt(body.aiuti, 10) || 0));
      const facilitato = Boolean(body.facilitato);
      const grantUnlocked = stato === 'finale' && !facilitato && Boolean(body.grant_unlocked) && tappeOk >= tappeTot && aiuti === 0 && errori <= 2;
      const codiceVerifica = String(body.codice_verifica || '').trim().toUpperCase().slice(0, 40);

      let badge = grantUnlocked
        ? '🏆 GRANT +1 BONUS SBLOCCATO'
        : (facilitato ? '🧩 Percorso Facilitato (Completato)' : '🎄 Modalità Allenamento (Completata)');
      if (stato === 'checkpoint') {
        badge = `📍 Checkpoint Tappa ${tappeOk}/${tappeTot}${facilitato ? ' [Facilitato]' : ''}`;
      } else if (stato === 'parziale') {
        badge = `⏸️ Consegna Parziale (fermo a Tappa ${tappaCorr})${facilitato ? ' [Facilitato]' : ''}`;
      }
      const descCode = codiceVerifica ? ` · Codice: ${codiceVerifica}` : '';
      const auditId = genId();

      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: cls,
          codice_studente: stud,
          azienda_nome: `Sfida Natale 2026 (${percorso})`,
          azione: 'LAB_SFIDA_NATALE_GRANT',
          categoria: 'CREA',
          descrizione: `${badge} · ${percorso} (Traccia ${traccia}) · Tappe: ${tappeOk}/${tappeTot} · Errori: ${errori} · Aiuti: ${aiuti}${descCode}`,
          snapshot: {
            stato,
            facilitato,
            percorso,
            traccia,
            tappe_ok: tappeOk,
            tappe_tot: tappeTot,
            tappa_corrente: tappaCorr,
            errori,
            aiuti,
            grant_unlocked: grantUnlocked,
            codice_verifica: codiceVerifica
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio certificato Sfida Natale: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId, stato, facilitato, grant_unlocked: grantUnlocked, codice_verifica: codiceVerifica });
    }

    if (action === 'variazioni_societa_submit') {
      const cls = codiceClasse || cleanCode(body.codice_classe);
      const stud = String(body.codice_studente || codiceStudente || '').trim().toUpperCase().slice(0, 40);
      if (!cls || !stud) return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });

      const puntiTot = Math.max(0, Math.min(20000, parseInt(body.punti_totali, 10) || 0));
      const puntiArc = Math.max(0, Math.min(15000, parseInt(body.punti_arcade, 10) || 0));
      const puntiBil = Math.max(0, Math.min(5000, parseInt(body.punti_bilancia, 10) || 0));
      const carteOk = Math.max(0, Math.min(30, parseInt(body.carte_ok, 10) || 0));
      const carteTot = Math.max(1, Math.min(30, parseInt(body.carte_tot, 10) || 18));
      const bilOk = Math.max(0, Math.min(10, parseInt(body.bilancia_ok, 10) || 0));
      const maxCombo = Math.max(0, Math.min(30, parseInt(body.max_combo, 10) || 0));
      const tempoSec = Math.max(0, Math.min(7200, parseInt(body.tempo_sec, 10) || 0));
      const auditId = genId();

      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: cls,
          codice_studente: stud,
          azienda_nome: 'Società Variazioni Rush (4ª AFM)',
          azione: 'LAB_VARIAZIONI_SOCIETA_GAME',
          categoria: 'CREA',
          descrizione: `🏛️ Società Variazioni Rush (4ª AFM) · ${puntiTot} pt (Arcade ${puntiArc} + Bilancia ${puntiBil}) · Carte ${carteOk}/${carteTot} · Bilancia ${bilOk}/4 · Max Combo ×${maxCombo} · Tempo ${tempoSec}s`,
          snapshot: {
            punti_totali: puntiTot,
            punti_arcade: puntiArc,
            punti_bilancia: puntiBil,
            carte_ok: carteOk,
            carte_tot: carteTot,
            bilancia_ok: bilOk,
            max_combo: maxCombo,
            tempo_sec: tempoSec
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio punteggio Società Rush: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId, punti_totali: puntiTot });
    }

    if (action === 'variazioni_societa_leaderboard') {
      const cls = codiceClasse || cleanCode(body.codice_classe);
      if (!cls) return res.status(400).json({ error: 'Codice Classe obbligatorio.' });
      try {
        const raw = await sbFetch(
          cfg,
          'audit_log',
          'GET',
          `app=eq.contascuola&azione=eq.LAB_VARIAZIONI_SOCIETA_GAME&codice_classe=eq.${encodeURIComponent(cls)}&order=created_at.desc&limit=300`
        );
        const bestByStud = {};
        (raw || []).forEach((r) => {
          const st = cleanCode(r.codice_studente);
          if (!st) return;
          const s = r.snapshot || {};
          const punti = Number(s.punti_totali) || 0;
          const tempo = Number(s.tempo_sec) || 9999;
          const prev = bestByStud[st];
          if (!prev || punti > prev.punti || (punti === prev.punti && tempo < prev.tempo_sec)) {
            bestByStud[st] = {
              studente: st,
              punti,
              carte_ok: Number(s.carte_ok) || 0,
              carte_tot: Number(s.carte_tot) || 18,
              bilancia_ok: Number(s.bilancia_ok) || 0,
              max_combo: Number(s.max_combo) || 0,
              tempo_sec: Number(s.tempo_sec) || 0,
              ora: r.created_at ? new Date(r.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '—'
            };
          }
        });
        const rows = Object.values(bestByStud).sort((a, b) => (b.punti - a.punti) || (a.tempo_sec - b.tempo_sec));
        return res.status(200).json({ ok: true, rows });
      } catch (err) {
        return res.status(503).json({ error: 'Errore lettura Podio Società Rush: ' + err.message });
      }
    }

    if (action === 'percorso_spa_4afm_submit') {
      const cls = codiceClasse || cleanCode(body.codice_classe);
      const stud = String(body.codice_studente || codiceStudente || '').trim().toUpperCase().slice(0, 40);
      if (!cls || !stud) return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });

      const quizOk = Math.max(0, Math.min(20, parseInt(body.quiz_ok, 10) || 0));
      const quizTot = Math.max(1, Math.min(20, parseInt(body.quiz_tot, 10) || 16));
      const exOk = Math.max(0, Math.min(10, parseInt(body.esercizi_ok, 10) || 0));
      const exTot = Math.max(1, Math.min(10, parseInt(body.esercizi_tot, 10) || 4));
      const det = Array.isArray(body.dettaglio) ? body.dettaglio.slice(0, 10).map(x => String(x).slice(0, 30)) : [];
      const auditId = genId();

      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: cls,
          codice_studente: stud,
          azienda_nome: 'Percorso Completo 4ª AFM (Teoria + Quiz + Esercizi)',
          azione: 'LAB_PERCORSO_SPA_4AFM',
          categoria: 'CREA',
          descrizione: `📘 Percorso 4ª AFM (S.p.A., Dividendi, Aum. CS, Obblig.) · Quiz ${quizOk}/${quizTot} · Esercizi ${exOk}/${exTot} [${det.join(' · ')}]`,
          snapshot: {
            quiz_ok: quizOk,
            quiz_tot: quizTot,
            esercizi_ok: exOk,
            esercizi_tot: exTot,
            dettaglio: det
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio Percorso 4ª AFM: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId, quiz_ok: quizOk, esercizi_ok: exOk });
    }

    if (action === 'percorso_turismo_3tur_submit') {
      const cls = codiceClasse || cleanCode(body.codice_classe);
      const stud = String(body.codice_studente || codiceStudente || '').trim().toUpperCase().slice(0, 40);
      if (!cls || !stud) return res.status(400).json({ error: 'Codice Classe e Codice Studente obbligatori.' });

      const quizOk = Math.max(0, Math.min(20, parseInt(body.quiz_ok, 10) || 0));
      const quizTot = Math.max(1, Math.min(20, parseInt(body.quiz_tot, 10) || 16));
      const exOk = Math.max(0, Math.min(10, parseInt(body.esercizi_ok, 10) || 0));
      const exTot = Math.max(1, Math.min(10, parseInt(body.esercizi_tot, 10) || 4));
      const det = Array.isArray(body.dettaglio) ? body.dettaglio.slice(0, 10).map(x => String(x).slice(0, 30)) : [];
      const auditId = genId();

      try {
        await sbFetch(cfg, 'audit_log', 'POST', '', {
          id: auditId,
          app: 'contascuola',
          codice_classe: cls,
          codice_studente: stud,
          azienda_nome: 'Percorso Completo 3ª Turismo (Teoria + Quiz + Esercizi)',
          azione: 'LAB_PERCORSO_TURISMO_3TUR',
          categoria: 'CREA',
          descrizione: `🏨 Percorso 3ª Turismo (PD, Economato, Hotel Art. 15, IVA) · Quiz ${quizOk}/${quizTot} · Esercizi ${exOk}/${exTot} [${det.join(' · ')}]`,
          snapshot: {
            quiz_ok: quizOk,
            quiz_tot: quizTot,
            esercizi_ok: exOk,
            esercizi_tot: exTot,
            dettaglio: det
          }
        });
      } catch (err) {
        return res.status(503).json({ error: 'Errore salvataggio Percorso 3ª Turismo: ' + err.message });
      }
      return res.status(200).json({ ok: true, id: auditId, quiz_ok: quizOk, esercizi_ok: exOk });
    }

    return res.status(400).json({ error: 'Azione non supportata: ' + action });
  } catch (err) {
    return res.status(500).json({ error: err.message || String(err) });
  }
};
