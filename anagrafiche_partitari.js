// ============================================================================
// ContaScuola App v6.1 — Modulo Anagrafiche Clienti & Fornitori,
// Partitari Individuali e Stampa Partite Aperte (GDPR Privacy-by-Design)
// ============================================================================

let anagSubTab = 'elenco';
let anagEditId = null;

const CONTI_PARTITARIO_CLIENTI = [
  'crediti v/clienti', 'cambiali attive', 'clienti c/acconti',
  'fatture da emettere', 'crediti insoluti', 'effetti allo sconto',
  'effetti all\'incasso'
];
const CONTI_PARTITARIO_FORNITORI = [
  'debiti v/fornitori', 'cambiali passive', 'fornitori c/acconti',
  'fatture da ricevere'
];

function getActiveAnagrafiche() {
  const az = typeof getActiveAzienda === 'function' ? getActiveAzienda() : { id: 1 };
  const list = Array.isArray(state.anagrafiche) ? state.anagrafiche : [];
  return list.filter(a => Number(a.azienda_id || az.id) === Number(az.id));
}

function getAllActiveOpsForPartitari() {
  const az = typeof getActiveAzienda === 'function' ? getActiveAzienda() : { id: 1 };
  const activeY = state.activeAnno || '2026';
  return (state.operazioni || []).filter(o => {
    if (Number(o.azienda_id || az.id) !== Number(az.id)) return false;
    if (o.causale === 'CE' || o.causale === 'CH') return false;
    if (activeY !== 'TUTTI' && o.data && !String(o.data).startsWith(activeY)) return false;
    return true;
  });
}

function isContoCliente(nome) {
  const n = String(nome || '').toLowerCase().trim();
  return CONTI_PARTITARIO_CLIENTI.some(k => n.includes(k));
}

function isContoFornitore(nome) {
  const n = String(nome || '').toLowerCase().trim();
  return CONTI_PARTITARIO_FORNITORI.some(k => n.includes(k));
}

async function sbUpsertAnagrafica(anag) {
  if (!state.supabase?.connected) return;
  try {
    await apiDbPost({
      action: 'upsert_anagrafica',
      codice_classe: state.classCode,
      codice_studente: state.studentCode,
      anagrafica: anag
    });
  } catch (err) {
    console.warn('[ContaScuola] sbUpsertAnagrafica:', err.message);
  }
}

async function sbDeleteAnagrafica(id) {
  if (!state.supabase?.connected) return;
  try {
    await apiDbPost({
      action: 'delete_anagrafica',
      codice_classe: state.classCode,
      codice_studente: state.studentCode,
      id
    });
  } catch (err) {
    console.warn('[ContaScuola] sbDeleteAnagrafica:', err.message);
  }
}

function switchAnagSub(sub) {
  anagSubTab = sub;
  ['elenco', 'partitario', 'partite'].forEach(k => {
    const p = document.getElementById('anag-sub-' + k);
    const b = document.getElementById('anag-btn-' + k);
    if (p) p.classList.toggle('hidden', k !== sub);
    if (b) b.className = k === sub ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  });
  renderAnagraficheView();
}

function renderPnAnagraficaDropdown() {
  const sel = document.getElementById('pn-anagrafica');
  if (!sel) return;
  const currentVal = sel.value;
  const list = getActiveAnagrafiche();
  const clienti = list.filter(a => a.tipo === 'cliente' || a.tipo === 'entrambi');
  const fornitori = list.filter(a => a.tipo === 'fornitore' || a.tipo === 'entrambi');
  let html = '<option value="">— Nessun soggetto (scrittura generica) —</option>';
  if (clienti.length) {
    html += '<optgroup label="Clienti (Partitario Crediti)">' +
      clienti.map(a => `<option value="${a.id}">[CLI] ${escapeHtml(a.codice ? a.codice + ' · ' : '')}${escapeHtml(a.ragione_sociale)}</option>`).join('') +
      '</optgroup>';
  }
  if (fornitori.length) {
    html += '<optgroup label="Fornitori (Partitario Debiti)">' +
      fornitori.map(a => `<option value="${a.id}">[FOR] ${escapeHtml(a.codice ? a.codice + ' · ' : '')}${escapeHtml(a.ragione_sociale)}</option>`).join('') +
      '</optgroup>';
  }
  sel.innerHTML = html;
  if (currentVal && list.some(a => String(a.id) === String(currentVal))) {
    sel.value = currentVal;
  }
}

function onPnAnagraficaChange() {
  const sel = document.getElementById('pn-anagrafica');
  const descEl = document.getElementById('pn-desc');
  if (!sel || !sel.value || !descEl) return;
  const anag = getActiveAnagrafiche().find(a => String(a.id) === String(sel.value));
  if (!anag) return;
  if (!descEl.value.trim()) {
    const causale = document.getElementById('pn-causale')?.value || '';
    if (causale === 'FV' || causale === 'HV') descEl.value = `Emessa fattura a ${anag.ragione_sociale}`;
    else if (causale === 'FA' || causale === 'HA' || causale === 'SR') descEl.value = `Ricevuta fattura da ${anag.ragione_sociale}`;
    else if (causale === 'IN') descEl.value = `Incasso da cliente ${anag.ragione_sociale}`;
    else if (causale === 'PG') descEl.value = `Pagamento fornitore ${anag.ragione_sociale}`;
  }
}

function nextAnagCodice(tipo) {
  const pref = tipo === 'fornitore' ? 'FOR' : 'CLI';
  const count = getActiveAnagrafiche().filter(a => (a.codice || '').startsWith(pref)).length + 1;
  return `${pref}-${String(count).padStart(3, '0')}`;
}

function resetAnagForm() {
  anagEditId = null;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  set('anag-tipo', 'cliente');
  set('anag-codice', nextAnagCodice('cliente'));
  set('anag-ragione', '');
  set('anag-piva', '');
  set('anag-sdi', '0000000');
  set('anag-regime', 'Italia');
  set('anag-pagamento', 'Bonifico 30 gg');
  set('anag-citta', '');
  set('anag-note', '');
  const titleEl = document.getElementById('anag-form-title');
  if (titleEl) titleEl.textContent = '➕ Nuova Anagrafica Cliente / Fornitore (dati di fantasia)';
}

function editAnagrafica(id) {
  const a = getActiveAnagrafiche().find(x => Number(x.id) === Number(id));
  if (!a) return;
  anagEditId = a.id;
  const set = (elId, v) => { const el = document.getElementById(elId); if (el) el.value = v ?? ''; };
  set('anag-tipo', a.tipo || 'cliente');
  set('anag-codice', a.codice || '');
  set('anag-ragione', a.ragione_sociale || '');
  set('anag-piva', a.piva_cf || '');
  set('anag-sdi', a.codice_sdi || '0000000');
  set('anag-regime', a.regime || 'Italia');
  set('anag-pagamento', a.pagamento || 'Bonifico 30 gg');
  set('anag-citta', a.citta || '');
  set('anag-note', a.note || '');
  const titleEl = document.getElementById('anag-form-title');
  if (titleEl) titleEl.textContent = `✏️ Modifica Anagrafica: ${a.ragione_sociale}`;
  document.getElementById('anag-ragione')?.focus();
}

async function saveAnagraficaForm() {
  const az = getActiveAzienda();
  const tipo = document.getElementById('anag-tipo')?.value || 'cliente';
  const codice = (document.getElementById('anag-codice')?.value || '').trim() || nextAnagCodice(tipo);
  const ragione_sociale = (document.getElementById('anag-ragione')?.value || '').trim();
  const piva_cf = (document.getElementById('anag-piva')?.value || '').trim();
  const codice_sdi = (document.getElementById('anag-sdi')?.value || '0000000').trim().toUpperCase();
  const regime = document.getElementById('anag-regime')?.value || 'Italia';
  const pagamento = document.getElementById('anag-pagamento')?.value || 'Bonifico 30 gg';
  const citta = (document.getElementById('anag-citta')?.value || '').trim();
  const note = (document.getElementById('anag-note')?.value || '').trim();

  if (!ragione_sociale) return alert('Inserisci la Ragione Sociale / Nominativo (di fantasia).');

  if (!Array.isArray(state.anagrafiche)) state.anagrafiche = [];
  const rec = {
    id: anagEditId || Date.now(),
    azienda_id: az.id,
    tipo,
    codice,
    ragione_sociale,
    piva_cf,
    codice_sdi,
    regime,
    pagamento,
    citta,
    note
  };

  const idx = state.anagrafiche.findIndex(x => Number(x.id) === Number(rec.id));
  if (idx >= 0) state.anagrafiche[idx] = rec;
  else state.anagrafiche.push(rec);

  saveLocalState();
  await sbUpsertAnagrafica(rec);
  resetAnagForm();
  renderAnagraficheView();
}

async function deleteAnagrafica(id) {
  const a = getActiveAnagrafiche().find(x => Number(x.id) === Number(id));
  if (!a) return;
  if (!confirm(`Vuoi eliminare l'anagrafica "${a.ragione_sociale}"? (Le scritture di Prima Nota già salvate restano intatte.)`)) return;
  state.anagrafiche = (state.anagrafiche || []).filter(x => Number(x.id) !== Number(id));
  saveLocalState();
  await sbDeleteAnagrafica(id);
  renderAnagraficheView();
}

async function loadSampleAnagrafiche() {
  const az = getActiveAzienda();
  if (!Array.isArray(state.anagrafiche)) state.anagrafiche = [];
  const existingNames = new Set(getActiveAnagrafiche().map(a => a.ragione_sociale.toLowerCase()));
  const baseId = Date.now();
  const samples = [
    { tipo: 'cliente', codice: 'CLI-001', ragione_sociale: 'Alfa Distribuzione S.r.l.', piva_cf: '01234560751', codice_sdi: 'M5UXCR1', regime: 'Italia', pagamento: 'Bonifico 30 gg', citta: 'Lecce (LE)', note: 'Cliente simulato commercio ingrosso' },
    { tipo: 'cliente', codice: 'CLI-002', ragione_sociale: 'Tour Operator Adriatico S.p.A.', piva_cf: '02345670722', codice_sdi: 'USAL8PV', regime: 'Italia', pagamento: 'Bonifico 60 gg', citta: 'Bari (BA)', note: 'Agenzia viaggi convenzionata (simulata)' },
    { tipo: 'cliente', codice: 'CLI-003', ragione_sociale: 'EuroTravel GmbH (Cliente UE)', piva_cf: 'DE298765432', codice_sdi: 'XXXXXXX', regime: 'UE', pagamento: 'Bonifico 30 gg', citta: 'Monaco (DE)', note: 'Cliente estero intracomunitario simulato' },
    { tipo: 'fornitore', codice: 'FOR-001', ragione_sociale: 'Ingrosso Alimentari Salento S.r.l.', piva_cf: '03456780753', codice_sdi: 'SUBM70N', regime: 'Italia', pagamento: 'Ri.Ba. 30 gg', citta: 'Casarano (LE)', note: 'Fornitore merci / derrate alimentari' },
    { tipo: 'fornitore', codice: 'FOR-002', ragione_sociale: 'Energia & Servizi Italia S.p.A.', piva_cf: '04567890154', codice_sdi: '0000000', regime: 'Italia', pagamento: 'Addebito SDD', citta: 'Milano (MI)', note: 'Utenze elettriche e servizi generali' },
    { tipo: 'fornitore', codice: 'FOR-003', ragione_sociale: 'Tecnologie & Arredi Ufficio S.r.l.', piva_cf: '05678900755', codice_sdi: 'KRRH6B9', regime: 'Italia', pagamento: 'Bonifico 60 gg', citta: 'Brindisi (BR)', note: 'Fornitore beni strumentali / PC' }
  ];
  let added = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (existingNames.has(s.ragione_sociale.toLowerCase())) continue;
    const rec = { id: baseId + i + 1, azienda_id: az.id, ...s };
    state.anagrafiche.push(rec);
    await sbUpsertAnagrafica(rec);
    added++;
  }
  saveLocalState();
  renderAnagraficheView();
  alert(added ? `✅ Caricate ${added} anagrafiche simulate (3 Clienti + 3 Fornitori)!` : 'Le anagrafiche simulate di esempio sono già presenti.');
}

// ---- AUTO-CREAZIONE ANAGRAFICA DA PONTE PMS (CLIENTI & FORNITORI) ----
async function ensureAnagraficaForPmsDoc(d, azObj) {
  const nome = String((d && d.controparte) || '').trim();
  if (!nome) return { anag: null, created: false };
  const az = azObj || (typeof getActiveAzienda === 'function' ? getActiveAzienda() : { id: 1 });
  const tipo = d.direzione === 'PASSIVO' ? 'fornitore' : 'cliente';
  if (!Array.isArray(state.anagrafiche)) state.anagrafiche = [];

  const nomeLow = nome.toLowerCase();
  const existing = state.anagrafiche.find(a =>
    Number(a.azienda_id || az.id) === Number(az.id) &&
    String(a.ragione_sociale || '').trim().toLowerCase() === nomeLow
  );
  if (existing) {
    if (existing.tipo !== tipo && existing.tipo !== 'entrambi') {
      existing.tipo = 'entrambi';
      saveLocalState();
      await sbUpsertAnagrafica(existing);
    }
    return { anag: existing, created: false };
  }

  const pref = tipo === 'fornitore' ? 'FOR' : 'CLI';
  const sameAz = state.anagrafiche.filter(a => Number(a.azienda_id || az.id) === Number(az.id));
  const nextNum = sameAz.filter(a => (a.codice || '').startsWith(pref)).length + 1;
  const rec = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    azienda_id: az.id,
    tipo,
    codice: `${pref}-${String(nextNum).padStart(3, '0')}`,
    ragione_sociale: nome,
    piva_cf: '',
    codice_sdi: '0000000',
    regime: 'Italia',
    pagamento: 'Bonifico 30 gg',
    citta: '',
    note: `Importato dal Ponte PMS (${d.reparto || (tipo === 'fornitore' ? 'Economato' : 'Front Desk')})`
  };
  state.anagrafiche.push(rec);
  saveLocalState();
  await sbUpsertAnagrafica(rec);
  return { anag: rec, created: true };
}

function syncAnagraficheFromPmsDocs() {
  const az = typeof getActiveAzienda === 'function' ? getActiveAzienda() : { id: 1 };
  const ops = getAllActiveOpsForPartitari();
  const pmsDocs = Array.isArray(state.pmsDocumenti) ? state.pmsDocumenti : [];
  if (!ops.length) return false;
  if (!Array.isArray(state.anagrafiche)) state.anagrafiche = [];

  let changed = false;
  const azAnags = () => state.anagrafiche.filter(a => Number(a.azienda_id || az.id) === Number(az.id));

  const ensureLocal = (nome, tipo, nota) => {
    const clean = String(nome || '').trim();
    if (clean.length < 3) return null;
    const low = clean.toLowerCase();
    const found = azAnags().find(a => String(a.ragione_sociale || '').trim().toLowerCase() === low);
    if (found) {
      if (found.tipo !== tipo && found.tipo !== 'entrambi') {
        found.tipo = 'entrambi';
        changed = true;
        sbUpsertAnagrafica(found);
      }
      return found;
    }
    const pref = tipo === 'fornitore' ? 'FOR' : 'CLI';
    const nextNum = azAnags().filter(a => (a.codice || '').startsWith(pref)).length + 1;
    const rec = {
      id: Date.now() + Math.floor(Math.random() * 10000) + state.anagrafiche.length,
      azienda_id: az.id,
      tipo,
      codice: `${pref}-${String(nextNum).padStart(3, '0')}`,
      ragione_sociale: clean,
      piva_cf: '',
      codice_sdi: '0000000',
      regime: 'Italia',
      pagamento: 'Bonifico 30 gg',
      citta: '',
      note: nota || 'Recuperato automaticamente da Prima Nota / PMS'
    };
    state.anagrafiche.push(rec);
    changed = true;
    sbUpsertAnagrafica(rec);
    return rec;
  };

  // 1) Controlla i documenti PMS già collegati/contabilizzati in Prima Nota
  pmsDocs.forEach(d => {
    if (String(d.tipo_documento || '').toLowerCase().includes('rimanenz') || String(d.reparto || '').toLowerCase().includes('31/12')) return;
    const contr = String(d.controparte || '').trim();
    if (!contr) return;
    const contrLow = contr.toLowerCase();
    const docNum = String(d.numero_documento || '').trim().toLowerCase();
    const matchedOp = ops.find(op =>
      (d.operazione_id && Number(op.id) === Number(d.operazione_id)) ||
      (docNum && String(op.doc || '').trim().toLowerCase() === docNum) ||
      String(op.desc || '').toLowerCase().includes(contrLow)
    );
    if (matchedOp) {
      const tipo = d.direzione === 'PASSIVO' ? 'fornitore' : 'cliente';
      const anag = ensureLocal(contr, tipo, `Importato dal Ponte PMS (${d.reparto || ''})`);
      if (anag && !matchedOp.anagrafica_id) {
        matchedOp.anagrafica_id = anag.id;
        matchedOp.anagrafica_nome = anag.ragione_sociale;
        changed = true;
      }
    }
  });

  // 2) Fallback: operazioni in Prima Nota con Debiti v/fornitori o Crediti v/clienti prive di anagrafica
  //    con descrizione standard ("Ricevuta ... da <Fornitore> (...)" o "Emessa ... a <Cliente> (...)")
  ops.forEach(op => {
    if (op.anagrafica_id) return;
    const hasFor = (op.righe || []).some(r => isContoFornitore(r.conto));
    const hasCli = (op.righe || []).some(r => isContoCliente(r.conto));
    if (!hasFor && !hasCli) return;
    const desc = String(op.desc || '');
    const mFor = hasFor ? desc.match(/\bda\s+([^(\n]+?)(?:\s*\(|$)/i) : null;
    const mCli = hasCli ? desc.match(/\ba\s+([^(\n]+?)(?:\s*\(|$)/i) : null;
    const extracted = (mFor && mFor[1]) || (mCli && mCli[1]) || '';
    if (extracted && extracted.trim().length >= 3) {
      const tipo = mFor ? 'fornitore' : 'cliente';
      const anag = ensureLocal(extracted.trim(), tipo, 'Collegato automaticamente da Prima Nota');
      if (anag) {
        op.anagrafica_id = anag.id;
        op.anagrafica_nome = anag.ragione_sociale;
        changed = true;
      }
    }
  });

  if (changed) saveLocalState();
  return changed;
}

// ---- CALCOLO PARTITARI & PARTITE APERTE ----
function computePartitarioForAnag(anag) {
  const ops = getAllActiveOpsForPartitari();
  const pmsDocs = Array.isArray(state.pmsDocumenti) ? state.pmsDocumenti : [];
  const nomeLow = (anag.ragione_sociale || '').trim().toLowerCase();
  const pmsMatchedOpIds = new Set();
  const pmsMatchedDocNums = new Set();
  pmsDocs.forEach(d => {
    if (String(d.controparte || '').trim().toLowerCase() === nomeLow) {
      if (d.operazione_id) pmsMatchedOpIds.add(Number(d.operazione_id));
      if (d.numero_documento) pmsMatchedDocNums.add(String(d.numero_documento).trim().toLowerCase());
    }
  });
  const movimenti = [];
  let totDare = 0;
  let totAvere = 0;

  ops.forEach(op => {
    const matchById = op.anagrafica_id && Number(op.anagrafica_id) === Number(anag.id);
    const matchByPms = pmsMatchedOpIds.has(Number(op.id)) ||
      (op.doc && pmsMatchedDocNums.has(String(op.doc).trim().toLowerCase()));
    const matchByName = !op.anagrafica_id && nomeLow.length >= 3 && (
      String(op.anagrafica_nome || '').trim().toLowerCase() === nomeLow ||
      String(op.desc || '').toLowerCase().includes(nomeLow)
    );
    if (!matchById && !matchByPms && !matchByName) return;

    (op.righe || []).forEach(r => {
      const wantCli = (anag.tipo === 'cliente' || anag.tipo === 'entrambi') && isContoCliente(r.conto);
      const wantFor = (anag.tipo === 'fornitore' || anag.tipo === 'entrambi') && isContoFornitore(r.conto);
      if (!wantCli && !wantFor) return;
      const d = Number(r.dare) || 0;
      const a = Number(r.avere) || 0;
      totDare += d;
      totAvere += a;
      const saldoProg = anag.tipo === 'fornitore' ? (totAvere - totDare) : (totDare - totAvere);
      movimenti.push({
        opId: op.id,
        data: op.data,
        causale: op.causale,
        doc: op.doc || '—',
        desc: op.desc,
        conto: r.conto,
        dare: d,
        avere: a,
        saldoProg: Math.round(saldoProg * 100) / 100
      });
    });
  });

  totDare = Math.round(totDare * 100) / 100;
  totAvere = Math.round(totAvere * 100) / 100;
  // Per i clienti saldo aperto = Dare - Avere (>0 credito aperto); per i fornitori = Avere - Dare (>0 debito aperto)
  const saldoAperto = anag.tipo === 'fornitore'
    ? Math.round((totAvere - totDare) * 100) / 100
    : Math.round((totDare - totAvere) * 100) / 100;
  const lastOp = movimenti.length ? movimenti[movimenti.length - 1] : null;

  return {
    anag,
    movimenti,
    totDare,
    totAvere,
    saldoAperto,
    isAperta: Math.abs(saldoAperto) >= 0.01,
    lastData: lastOp ? lastOp.data : '—',
    lastDoc: lastOp ? lastOp.doc : '—'
  };
}

function openPartitarioSoggetto(id) {
  switchAnagSub('partitario');
  const sel = document.getElementById('part-select-anag');
  if (sel) {
    sel.value = String(id);
    renderPartitarioSingolo();
  }
}

function registraSaldoPartita(anagId, importo, tipo) {
  const anag = getActiveAnagrafiche().find(a => Number(a.id) === Number(anagId));
  if (!anag || Math.abs(importo) < 0.01) return;
  const absVal = Math.abs(importo);
  const isForn = tipo === 'fornitore' || anag.tipo === 'fornitore';

  switchView('primanota');
  const today = new Date().toISOString().slice(0, 10);
  const dEl = document.getElementById('pn-data');
  const cEl = document.getElementById('pn-causale');
  const descEl = document.getElementById('pn-desc');
  const docEl = document.getElementById('pn-doc');
  const anagEl = document.getElementById('pn-anagrafica');

  if (dEl) dEl.value = today;
  if (cEl) cEl.value = isForn ? 'PG' : 'IN';
  if (descEl) descEl.value = isForn
    ? `Pagamento saldo fornitore ${anag.ragione_sociale} (${anag.pagamento})`
    : `Incasso saldo cliente ${anag.ragione_sociale} (${anag.pagamento})`;
  if (docEl) docEl.value = `SALDO-${anag.codice || anag.id}`;
  renderPnAnagraficaDropdown();
  if (anagEl) anagEl.value = String(anag.id);

  const tbody = document.getElementById('pn-rows');
  if (tbody) tbody.innerHTML = '';
  if (isForn) {
    addPnRow({ conto: 'Debiti v/fornitori', dare: absVal, avere: 0 });
    addPnRow({ conto: 'Banca c/c', dare: 0, avere: absVal });
  } else {
    addPnRow({ conto: 'Banca c/c', dare: absVal, avere: 0 });
    addPnRow({ conto: 'Crediti v/clienti', dare: 0, avere: absVal });
  }
  updateBalance();
  showPnFeedback(`💡 Pronta in Prima Nota la scrittura di ${isForn ? 'pagamento' : 'incasso'} saldo per ${anag.ragione_sociale} (${fmtEur(absVal)}). Verifica e salva!`, 'info');
}

function renderAnagraficheView() {
  syncAnagraficheFromPmsDocs();
  renderPnAnagraficaDropdown();
  const list = getActiveAnagrafiche();

  // Sub-tab 1: Elenco Anagrafiche
  const filtroTipo = document.getElementById('anag-filter-tipo')?.value || 'tutti';
  const qSearch = (document.getElementById('anag-search')?.value || '').trim().toLowerCase();
  const filtered = list.filter(a => {
    if (filtroTipo !== 'tutti' && a.tipo !== filtroTipo && a.tipo !== 'entrambi') return false;
    if (qSearch && !(a.ragione_sociale + ' ' + a.codice + ' ' + a.piva_cf + ' ' + a.citta).toLowerCase().includes(qSearch)) return false;
    return true;
  });

  const tbody = document.getElementById('anag-elenco-tbody');
  if (tbody) {
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:18px;">Nessuna anagrafica trovata. Inseriscine una sopra oppure clicca <strong>✨ Carica 6 Anagrafiche Simulate</strong>!</td></tr>';
    } else {
      tbody.innerHTML = filtered.map(a => {
        const p = computePartitarioForAnag(a);
        const tipoBadge = a.tipo === 'fornitore'
          ? '<span class="pill" style="background:#fef3c7;color:#92400e;">Fornitore</span>'
          : (a.tipo === 'entrambi'
            ? '<span class="pill pill-primary">Cli / For</span>'
            : '<span class="pill pill-ok">Cliente</span>');
        const saldoStr = p.isAperta
          ? `<strong style="color:${a.tipo === 'fornitore' ? '#b91c1c' : '#15803d'};">${fmtEur(p.saldoAperto)}</strong>`
          : '<span style="color:var(--muted);">€ 0,00</span>';
        return `
          <tr>
            <td class="mono">${escapeHtml(a.codice || '—')}</td>
            <td>${tipoBadge}</td>
            <td><strong>${escapeHtml(a.ragione_sociale)}</strong><div style="font-size:11.5px;color:var(--muted);">${escapeHtml(a.citta || '')}${a.note ? ' · ' + escapeHtml(a.note) : ''}</div></td>
            <td class="mono" style="font-size:12px;">${escapeHtml(a.piva_cf || '—')}<div style="font-size:11px;color:var(--muted);">SDI: ${escapeHtml(a.codice_sdi || '0000000')} · ${escapeHtml(a.regime || 'Italia')}</div></td>
            <td style="font-size:12px;">${escapeHtml(a.pagamento || '—')}</td>
            <td class="num">${saldoStr}<div style="font-size:11px;color:var(--muted);">${p.movimenti.length} mov.</div></td>
            <td style="white-space:nowrap;">
              <button class="btn btn-sm" onclick="openPartitarioSoggetto(${a.id})" title="Apri Partitario">📑</button>
              <button class="btn btn-sm" onclick="editAnagrafica(${a.id})" title="Modifica">✏️</button>
              <button class="btn btn-sm" onclick="deleteAnagrafica(${a.id})" title="Elimina">🗑️</button>
            </td>
          </tr>`;
      }).join('');
    }
  }

  // Sub-tab 2: Selettore Partitario Singolo
  const partSel = document.getElementById('part-select-anag');
  if (partSel) {
    const prev = partSel.value;
    partSel.innerHTML = list.length
      ? list.map(a => `<option value="${a.id}">[${a.tipo === 'fornitore' ? 'FOR' : 'CLI'}] ${escapeHtml(a.codice ? a.codice + ' — ' : '')}${escapeHtml(a.ragione_sociale)}</option>`).join('')
      : '<option value="">— Crea prima almeno un Cliente o Fornitore —</option>';
    if (prev && list.some(a => String(a.id) === String(prev))) partSel.value = prev;
  }
  renderPartitarioSingolo();

  // Sub-tab 3: Partite Aperte
  renderPartiteAperte();
}

function renderPartitarioSingolo() {
  const sel = document.getElementById('part-select-anag');
  const box = document.getElementById('part-scheda-box');
  if (!sel || !box) return;
  const anag = getActiveAnagrafiche().find(a => String(a.id) === String(sel.value));
  if (!anag) {
    box.innerHTML = '<div style="text-align:center;color:var(--muted);padding:18px;">Seleziona un Cliente o Fornitore per visualizzare la sua scheda di Partitario.</div>';
    return;
  }
  const p = computePartitarioForAnag(anag);
  const isForn = anag.tipo === 'fornitore';
  box.innerHTML = `
    <div class="row-between" style="margin-bottom:12px;flex-wrap:wrap;gap:10px;">
      <div>
        <strong style="font-size:15.5px;">${escapeHtml(anag.codice)} — ${escapeHtml(anag.ragione_sociale)}</strong>
        <div style="font-size:12px;color:var(--muted);">
          ${isForn ? 'Fornitore' : 'Cliente'} · P.IVA/CF: ${escapeHtml(anag.piva_cf || '—')} · SDI: ${escapeHtml(anag.codice_sdi || '0000000')} · Pagamento: ${escapeHtml(anag.pagamento)}
        </div>
      </div>
      <div class="row-wrap" style="gap:6px;">
        <span class="pill ${p.isAperta ? 'pill-primary' : 'pill-ok'}">
          ${p.isAperta ? `⏳ Saldo Aperto: ${fmtEur(p.saldoAperto)}` : '✅ Partita Saldata (€ 0,00)'}
        </span>
        ${p.isAperta ? `<button class="btn btn-primary btn-sm" onclick="registraSaldoPartita(${anag.id}, ${p.saldoAperto}, '${anag.tipo}')">💶 Registra ${isForn ? 'Pagamento' : 'Incasso'} Saldo</button>` : ''}
        <button class="btn btn-sm" onclick="stampaPartitarioSingolo(${anag.id})">🖨️ Stampa Scheda A4</button>
      </div>
    </div>
    <div class="table-wrap">
      <table class="tbl">
        <thead>
          <tr>
            <th>Data</th>
            <th>Caus.</th>
            <th>Documento</th>
            <th>Conto</th>
            <th>Descrizione</th>
            <th class="num">DARE</th>
            <th class="num">AVERE</th>
            <th class="num">Saldo Progr.</th>
          </tr>
        </thead>
        <tbody>
          ${p.movimenti.length ? p.movimenti.map(m => `
            <tr>
              <td class="mono">${escapeHtml(m.data)}</td>
              <td><span class="pill">${escapeHtml(m.causale)}</span></td>
              <td class="mono">${escapeHtml(m.doc)}</td>
              <td>${escapeHtml(m.conto)}</td>
              <td>${escapeHtml(m.desc)}</td>
              <td class="num">${m.dare > 0 ? fmtEur(m.dare) : '—'}</td>
              <td class="num">${m.avere > 0 ? fmtEur(m.avere) : '—'}</td>
              <td class="num"><strong>${fmtEur(m.saldoProg)}</strong></td>
            </tr>`).join('') : '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:16px;">Nessuna scrittura in Prima Nota ancora collegata a questo soggetto. In Prima Nota seleziona il soggetto dal menu "Cliente / Fornitore".</td></tr>'}
        </tbody>
        ${p.movimenti.length ? `
          <tfoot>
            <tr style="font-weight:800;background:var(--surface-alt);">
              <td colspan="5">TOTALE SCHEDA PARTITARIO (${p.movimenti.length} movimenti)</td>
              <td class="num">${fmtEur(p.totDare)}</td>
              <td class="num">${fmtEur(p.totAvere)}</td>
              <td class="num">${fmtEur(p.saldoAperto)}</td>
            </tr>
          </tfoot>` : ''}
      </table>
    </div>`;
}

function renderPartiteAperte() {
  const list = getActiveAnagrafiche();
  const tipoFilter = document.getElementById('pa-filter-tipo')?.value || 'tutti';
  const statoFilter = document.getElementById('pa-filter-stato')?.value || 'aperte';
  const allParts = list.map(a => computePartitarioForAnag(a));

  const creditiAperti = allParts
    .filter(p => (p.anag.tipo === 'cliente' || p.anag.tipo === 'entrambi') && p.saldoAperto > 0.005)
    .reduce((s, p) => s + p.saldoAperto, 0);
  const debitiAperti = allParts
    .filter(p => (p.anag.tipo === 'fornitore' || p.anag.tipo === 'entrambi') && p.saldoAperto > 0.005)
    .reduce((s, p) => s + p.saldoAperto, 0);
  const numAperte = allParts.filter(p => p.isAperta).length;

  const kpiBox = document.getElementById('pa-kpis');
  if (kpiBox) {
    kpiBox.innerHTML = `
      <div class="card" style="padding:12px;"><div style="font-size:11.5px;color:var(--muted);font-weight:700;">CREDITI APERTI (CLIENTI)</div><div style="font-size:19px;font-weight:800;color:#15803d;">${fmtEur(creditiAperti)}</div></div>
      <div class="card" style="padding:12px;"><div style="font-size:11.5px;color:var(--muted);font-weight:700;">DEBITI APERTI (FORNITORI)</div><div style="font-size:19px;font-weight:800;color:#b91c1c;">${fmtEur(debitiAperti)}</div></div>
      <div class="card" style="padding:12px;"><div style="font-size:11.5px;color:var(--muted);font-weight:700;">POSIZIONE COMMERCIALE NETTA</div><div style="font-size:19px;font-weight:800;color:var(--primary);">${fmtEur(creditiAperti - debitiAperti)}</div></div>
      <div class="card" style="padding:12px;"><div style="font-size:11.5px;color:var(--muted);font-weight:700;">PARTITE APERTE ATTIVE</div><div style="font-size:19px;font-weight:800;">${numAperte} / ${allParts.length}</div></div>
    `;
  }

  const rows = allParts.filter(p => {
    if (statoFilter === 'aperte' && !p.isAperta) return false;
    if (tipoFilter === 'clienti' && p.anag.tipo !== 'cliente' && p.anag.tipo !== 'entrambi') return false;
    if (tipoFilter === 'fornitori' && p.anag.tipo !== 'fornitore' && p.anag.tipo !== 'entrambi') return false;
    return true;
  });

  const tbody = document.getElementById('pa-tbody');
  if (!tbody) return;
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:18px;">Nessuna partita trovata con i filtri selezionati.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(p => {
    const isForn = p.anag.tipo === 'fornitore';
    return `
      <tr>
        <td class="mono">${escapeHtml(p.anag.codice || '—')}</td>
        <td><span class="pill" style="${isForn ? 'background:#fef3c7;color:#92400e;' : 'background:#dcfce7;color:#166534;'}">${isForn ? 'Fornitore' : 'Cliente'}</span></td>
        <td><strong>${escapeHtml(p.anag.ragione_sociale)}</strong><div style="font-size:11px;color:var(--muted);">P.IVA: ${escapeHtml(p.anag.piva_cf || '—')} · ${escapeHtml(p.anag.pagamento)}</div></td>
        <td class="mono" style="font-size:12px;">${escapeHtml(p.lastData)}<div style="font-size:11px;color:var(--muted);">${escapeHtml(p.lastDoc)}</div></td>
        <td class="num">${fmtEur(p.totDare)}</td>
        <td class="num">${fmtEur(p.totAvere)}</td>
        <td class="num"><strong style="color:${p.isAperta ? (isForn ? '#b91c1c' : '#15803d') : 'var(--muted)'};">${fmtEur(p.saldoAperto)}</strong></td>
        <td>${p.isAperta ? '<span class="pill pill-primary">⏳ Aperta</span>' : '<span class="pill pill-ok">✅ Saldata</span>'}</td>
        <td style="white-space:nowrap;">
          <button class="btn btn-sm" onclick="openPartitarioSoggetto(${p.anag.id})" title="Vedi movimenti">📑</button>
          ${p.isAperta ? `<button class="btn btn-primary btn-sm" onclick="registraSaldoPartita(${p.anag.id}, ${p.saldoAperto}, '${p.anag.tipo}')" title="Registra incasso/pagamento">💶 Saldo</button>` : ''}
        </td>
      </tr>`;
  }).join('');
}

// ---- STAMPA A4 PULITA TRAMITE IFRAME NASCOSTO (ZERO POPUP BLOCKER) ----
function printPartitariHtml(title, bodyHtml) {
  const az = getActiveAzienda();
  const html = `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
    <style>
      body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:20px;font-size:10.5pt;}
      h1{font-size:15pt;color:#1e3a8a;margin:0 0 4px;}
      .meta{font-size:9pt;color:#475569;margin-bottom:14px;border-bottom:2px solid #1e3a8a;padding-bottom:8px;}
      h2{font-size:11.5pt;color:#1e3a8a;margin:16px 0 6px;}
      table{width:100%;border-collapse:collapse;margin-bottom:12px;}
      th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;}
      th{background:#f1f5f9;font-weight:700;}
      .num{text-align:right;font-variant-numeric:tabular-nums;}
      .tot{background:#eef2ff;font-weight:800;}
      @page{size:A4 portrait;margin:14mm;}
    </style></head><body>
    <h1>${escapeHtml(title)}</h1>
    <div class="meta"><strong>${escapeHtml(az.ragione_sociale)}</strong> (${escapeHtml(az.forma_giuridica)}) · Classe ${escapeHtml(state.classCode || '—')} · Studente ${escapeHtml(state.studentCode || '—')} · Esercizio: ${escapeHtml(state.activeAnno || '2026')} · Data stampa: ${new Date().toLocaleDateString('it-IT')}</div>
    ${bodyHtml}
    </body></html>`;

  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);
  iframe.contentDocument.open();
  iframe.contentDocument.write(html);
  iframe.contentDocument.close();
  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => iframe.remove(), 1500);
  }, 180);
}

function stampaPartitarioSingolo(anagId) {
  const anag = getActiveAnagrafiche().find(a => Number(a.id) === Number(anagId));
  if (!anag) return;
  const p = computePartitarioForAnag(anag);
  const body = `
    <p><strong>Soggetto:</strong> ${escapeHtml(anag.codice)} — ${escapeHtml(anag.ragione_sociale)} (${anag.tipo === 'fornitore' ? 'Fornitore' : 'Cliente'}) · P.IVA/CF: ${escapeHtml(anag.piva_cf || '—')} · SDI: ${escapeHtml(anag.codice_sdi || '0000000')} · Pagamento: ${escapeHtml(anag.pagamento)}</p>
    <table>
      <thead><tr><th>Data</th><th>Caus.</th><th>Doc.</th><th>Conto</th><th>Descrizione</th><th class="num">DARE</th><th class="num">AVERE</th><th class="num">Saldo Progr.</th></tr></thead>
      <tbody>
        ${p.movimenti.map(m => `<tr><td>${escapeHtml(m.data)}</td><td>${escapeHtml(m.causale)}</td><td>${escapeHtml(m.doc)}</td><td>${escapeHtml(m.conto)}</td><td>${escapeHtml(m.desc)}</td><td class="num">${m.dare ? fmtEur(m.dare) : ''}</td><td class="num">${m.avere ? fmtEur(m.avere) : ''}</td><td class="num">${fmtEur(m.saldoProg)}</td></tr>`).join('')}
        <tr class="tot"><td colspan="5">TOTALE SCHEDA PARTITARIO</td><td class="num">${fmtEur(p.totDare)}</td><td class="num">${fmtEur(p.totAvere)}</td><td class="num">${fmtEur(p.saldoAperto)}</td></tr>
      </tbody>
    </table>`;
  printPartitariHtml(`SCHEDA PARTITARIO — ${anag.ragione_sociale}`, body);
}

function stampaPartiteAperte(modo = 'tutti') {
  const list = getActiveAnagrafiche().map(a => computePartitarioForAnag(a)).filter(p => p.isAperta);
  const cli = list.filter(p => p.anag.tipo === 'cliente' || p.anag.tipo === 'entrambi');
  const forn = list.filter(p => p.anag.tipo === 'fornitore' || p.anag.tipo === 'entrambi');

  const renderSec = (titolo, arr) => {
    const totD = arr.reduce((s, x) => s + x.totDare, 0);
    const totA = arr.reduce((s, x) => s + x.totAvere, 0);
    const totS = arr.reduce((s, x) => s + x.saldoAperto, 0);
    return `<h2>${titolo} (${arr.length})</h2>` + (arr.length ? `
      <table>
        <thead><tr><th>Codice</th><th>Ragione Sociale</th><th>P.IVA / CF</th><th>Pagamento</th><th>Ultimo Doc.</th><th class="num">Tot. Dare</th><th class="num">Tot. Avere</th><th class="num">Saldo Aperto</th></tr></thead>
        <tbody>
          ${arr.map(x => `<tr><td>${escapeHtml(x.anag.codice)}</td><td><strong>${escapeHtml(x.anag.ragione_sociale)}</strong></td><td>${escapeHtml(x.anag.piva_cf || '—')}</td><td>${escapeHtml(x.anag.pagamento)}</td><td>${escapeHtml(x.lastData)} (${escapeHtml(x.lastDoc)})</td><td class="num">${fmtEur(x.totDare)}</td><td class="num">${fmtEur(x.totAvere)}</td><td class="num"><strong>${fmtEur(x.saldoAperto)}</strong></td></tr>`).join('')}
          <tr class="tot"><td colspan="5">TOTALE ${titolo.toUpperCase()}</td><td class="num">${fmtEur(totD)}</td><td class="num">${fmtEur(totA)}</td><td class="num">${fmtEur(totS)}</td></tr>
        </tbody>
      </table>` : '<p>Nessuna partita aperta in questa sezione.</p>');
  };

  let html = '';
  let title = 'ELENCO PARTITE APERTE — CLIENTI E FORNITORI';
  if (modo === 'clienti') {
    title = 'ELENCO PARTITE APERTE — CLIENTI (CREDITI DA INCASSARE)';
    html = renderSec('Clienti con Partite Aperte', cli);
  } else if (modo === 'fornitori') {
    title = 'ELENCO PARTITE APERTE — FORNITORI (DEBITI DA PAGARE)';
    html = renderSec('Fornitori con Partite Aperte', forn);
  } else {
    html = renderSec('Clienti con Partite Aperte (Crediti)', cli) + renderSec('Fornitori con Partite Aperte (Debiti)', forn);
  }
  printPartitariHtml(title, html);
}

function esportaPartiteAperteCsv() {
  const az = getActiveAzienda();
  const rows = getActiveAnagrafiche().map(a => computePartitarioForAnag(a)).filter(p => p.isAperta);
  if (!rows.length) return alert('Nessuna partita aperta da esportare in CSV.');
  const hdr = ['Tipo', 'Codice', 'Ragione Sociale', 'P.IVA/CF', 'SDI', 'Pagamento', 'Ultima Data', 'Ultimo Doc.', 'Totale Dare', 'Totale Avere', 'Saldo Aperto'];
  const f = (n) => Number(n || 0).toFixed(2).replace('.', ',');
  const lines = [
    hdr.map(h => `"${h}"`).join(';'),
    ...rows.map(p => [
      p.anag.tipo === 'fornitore' ? 'Fornitore' : 'Cliente',
      p.anag.codice || '',
      p.anag.ragione_sociale,
      p.anag.piva_cf || '',
      p.anag.codice_sdi || '',
      p.anag.pagamento || '',
      p.lastData,
      p.lastDoc,
      f(p.totDare),
      f(p.totAvere),
      f(p.saldoAperto)
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'))
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Partite_Aperte_${(az.ragione_sociale || 'azienda').replace(/[^a-zA-Z0-9_-]+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
