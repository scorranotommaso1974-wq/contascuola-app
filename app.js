// ============================================================================
// ContaScuola App v4 — Motore Applicativo PWA
// - Multi-Azienda personalizzabile per ogni studente (zero sovrapposizioni)
// - Causali Contabili con pre-impostazione conti tipici
// - Situazione Contabile per Totali ed Eccedenze + Stampa A4 / PDF
// - Piano dei Conti ITE (~78 conti) con ricerca istantanea + navigazione tastiera
// - Zero Chiavi nel Browser: proxy server /api/db (Supabase) e /api/tutor (Gemini)
// ============================================================================

const STORAGE_DATA_KEY = 'contascuola_pwa_v4_data';
const STORAGE_UDL_KEY  = 'contascuola_pwa_v2_udl';

const CAUSALI_TEMPLATES = {
  VR: { label: 'Scrittura varia / libera', conti: [] },
  CS: { label: 'Costituzione società', conti: ['Soci c/sottoscrizione', 'Capitale sociale'] },
  RU: { label: 'Riparto utile d\'esercizio', conti: ['Utile d\'esercizio', 'Riserva legale', 'Soci c/utili da distribuire'] },
  OB: { label: 'Emissione prestito obbligazionario (S.p.A.)', conti: ['Obbligazionisti c/sottoscrizione', 'Prestiti obbligazionari'] },
  HV: { label: 'Vendita soggiorno / ristorazione (PMS)', conti: ['Crediti v/clienti', 'Ricavi prestazioni alberghiere (Alloggio)', 'IVA ns/debito', 'Debiti v/Comune per imposta di soggiorno'] },
  HA: { label: 'Acquisto derrate / forniture hotel (PMS)', conti: ['Derrate alimentari e bevande c/acquisti', 'IVA ns/credito', 'Debiti v/fornitori'] },
  FA: { label: 'Fattura di acquisto merci', conti: ['Merci c/acquisti', 'IVA ns/credito', 'Debiti v/fornitori'] },
  FV: { label: 'Fattura di vendita merci',  conti: ['Crediti v/clienti', 'Merci c/vendite', 'IVA ns/debito'] },
  PG: { label: 'Pagamento fornitore',       conti: ['Debiti v/fornitori', 'Banca X c/c'] },
  IN: { label: 'Incasso da cliente',        conti: ['Banca X c/c', 'Crediti v/clienti'] },
  AC: { label: 'Acquisto bene strumentale', conti: ['Macchine d\'ufficio', 'IVA ns/credito', 'Debiti v/fornitori'] },
  SR: { label: 'Fattura servizi / utenze',  conti: ['Costi per servizi', 'IVA ns/credito', 'Debiti v/fornitori'] },
  ST: { label: 'Salari e stipendi',         conti: ['Salari e stipendi', 'Personale c/retribuzioni'] },
  AM: { label: 'Ammortamento cespiti',      conti: ['Ammortamento impianti e macchinari', 'Fondo amm.to impianti e macchinari'] },
  IV: { label: 'Liquidazione / Versamento IVA', conti: ['Erario c/IVA (debito)', 'Banca X c/c'] }
};

const SCENARIOS = [
  {
    data: '2026-03-10', causale: 'FA',
    desc: 'Ricevuta fattura n. 14 per acquisto merci (+ IVA 22%)',
    doc: 'Fatt. n. 14',
    righe: [
      { conto: 'Merci c/acquisti', dare: 1000, avere: 0 },
      { conto: 'IVA ns/credito', dare: 220, avere: 0 },
      { conto: 'Debiti v/fornitori', dare: 0, avere: 1220 }
    ]
  },
  {
    data: '2026-03-14', causale: 'FV',
    desc: 'Emessa fattura n. 21 per vendita merci (+ IVA 22%)',
    doc: 'Fatt. n. 21',
    righe: [
      { conto: 'Crediti v/clienti', dare: 3050, avere: 0 },
      { conto: 'Merci c/vendite', dare: 0, avere: 2500 },
      { conto: 'IVA ns/debito', dare: 0, avere: 550 }
    ]
  },
  {
    data: '2026-03-18', causale: 'PG',
    desc: 'Pagata fattura n. 14 al fornitore con bonifico bancario',
    doc: 'Bonifico #402',
    righe: [
      { conto: 'Debiti v/fornitori', dare: 1220, avere: 0 },
      { conto: 'Banca X c/c', dare: 0, avere: 1220 }
    ]
  },
  {
    data: '2026-03-20', causale: 'AC',
    desc: 'Acquistate macchine d\'ufficio con fattura (+ IVA 22%)',
    doc: 'Fatt. n. 88',
    righe: [
      { conto: 'Macchine d\'ufficio', dare: 1500, avere: 0 },
      { conto: 'IVA ns/credito', dare: 330, avere: 0 },
      { conto: 'Debiti v/fornitori', dare: 0, avere: 1830 }
    ]
  }
];

const ESERCIZI_PALESTRA = [
  {
    id: 1, livello: 'base',
    testo: 'L\'azienda paga in contanti una bolletta di consulenza per € 400 (operazione esente IVA).',
    hint: 'Esce denaro dalla cassa (VF- in Avere) perché sosteniamo un costo per servizi (VE- in Dare).',
    conti: [
      { nome: 'Costi per servizi', atteso: 'VE-' },
      { nome: 'Denaro in cassa', atteso: 'VF-' }
    ],
    spiegazione: 'Costi per servizi → VE- in DARE (€ 400). Denaro in cassa diminuisce → VF- in AVERE (€ 400).'
  },
  {
    id: 2, livello: 'base',
    testo: 'Un cliente salda tramite bonifico bancario un credito precedente di € 1.200.',
    hint: 'Non nasce alcun nuovo ricavo: è una permutazione finanziaria tra Banca (VF+) e Crediti v/clienti (VF-).',
    conti: [
      { nome: 'Banca X c/c', atteso: 'VF+' },
      { nome: 'Crediti v/clienti', atteso: 'VF-' }
    ],
    spiegazione: 'Entra denaro in banca → VF+ in DARE (€ 1.200). Si estingue il credito → VF- in AVERE (€ 1.200).'
  },
  {
    id: 3, livello: 'base',
    testo: 'L\'azienda paga con bonifico un debito verso un fornitore di € 850.',
    hint: 'Estinguere un debito è una variazione finanziaria attiva (VF+ in Dare); l\'uscita dalla banca è VF- in Avere.',
    conti: [
      { nome: 'Debiti v/fornitori', atteso: 'VF+' },
      { nome: 'Banca X c/c', atteso: 'VF-' }
    ],
    spiegazione: 'Debiti v/fornitori diminuisce → VF+ in DARE (€ 850). Banca X c/c diminuisce → VF- in AVERE (€ 850).'
  },
  {
    id: 4, livello: 'avanzato',
    testo: 'Ricevuta fattura per acquisto merci di € 2.000 + IVA 22% (€ 440), pagamento a 60 giorni.',
    hint: 'Tre conti: costo merci (VE- Dare), credito IVA (VF+ Dare) e debito totale fornitore (VF- Avere).',
    conti: [
      { nome: 'Merci c/acquisti', atteso: 'VE-' },
      { nome: 'IVA ns/credito', atteso: 'VF+' },
      { nome: 'Debiti v/fornitori', atteso: 'VF-' }
    ],
    spiegazione: 'Merci c/acquisti (VE- Dare € 2.000) + IVA ns/credito (VF+ Dare € 440) = Debiti v/fornitori (VF- Avere € 2.440).'
  },
  {
    id: 5, livello: 'avanzato',
    testo: 'Emessa fattura per vendita merci di € 3.000 + IVA 22% (€ 660), regolamento a 30 giorni.',
    hint: 'Il credito verso il cliente è pari al totale fattura (VF+ Dare); ricavo (VE+) e IVA a debito (VF-) vanno in Avere.',
    conti: [
      { nome: 'Crediti v/clienti', atteso: 'VF+' },
      { nome: 'Merci c/vendite', atteso: 'VE+' },
      { nome: 'IVA ns/debito', atteso: 'VF-' }
    ],
    spiegazione: 'Crediti v/clienti (VF+ Dare € 3.660) = Merci c/vendite (VE+ Avere € 3.000) + IVA ns/debito (VF- Avere € 660).'
  }
];

const DEFAULT_AZIENDA = {
  id: 1,
  ragione_sociale: 'Salento Tech S.r.l.',
  forma_giuridica: 'S.r.l.',
  periodicita_iva: 'mensile',
  credito_iva_iniziale: 80
};

const DEFAULT_OPS = [
  {
    id: 1001, azienda_id: 1, causale: 'VR', data: '2026-03-02', desc: 'Costituzione società e versamento iniziale', doc: 'Atto cost.',
    righe: [
      { conto: 'Banca X c/c', dare: 25000, avere: 0 },
      { conto: 'Capitale sociale', dare: 0, avere: 25000 }
    ]
  },
  {
    id: 1002, azienda_id: 1, causale: 'FV', data: '2026-03-05', desc: 'Vendita merci fatt. n. 10 (+ IVA 22%)', doc: 'Fatt. n. 10',
    righe: [
      { conto: 'Crediti v/clienti', dare: 2440, avere: 0 },
      { conto: 'Merci c/vendite', dare: 0, avere: 2000 },
      { conto: 'IVA ns/debito', dare: 0, avere: 440 }
    ]
  },
  {
    id: 1003, azienda_id: 1, causale: 'FA', data: '2026-03-08', desc: 'Acquisto merci fatt. n. 5 (+ IVA 22%)', doc: 'Fatt. n. 5',
    righe: [
      { conto: 'Merci c/acquisti', dare: 1000, avere: 0 },
      { conto: 'IVA ns/credito', dare: 220, avere: 0 },
      { conto: 'Debiti v/fornitori', dare: 0, avere: 1220 }
    ]
  }
];

const state = {
  role: 'studente',
  classCode: 'DEVITI-3A',
  studentCode: '',
  studentPin: '',
  teacherPin: '',
  schoolName: 'I.T.E. "A. De Viti De Marco" — Casarano (LE)',
  aziende: [{ ...DEFAULT_AZIENDA }],
  activeAziendaId: 1,
  xp: 40,
  completedExercises: [],
  conti: (window.PIANO_CONTI_ITE || []).map(c => ({ ...c, origNome: c.nome })),
  contiFormaFilter: 'ATTIVA',
  operazioni: DEFAULT_OPS.map(o => ({ ...o })),
  scadenzeF24: [],
  anagrafiche: [],
  pmsDocumenti: [],
  activePmsDocId: null,
  classCodes: ['3A-01','3A-02','3A-03','3A-04','3A-05','3A-06','3A-07','3A-08'],
  docenteData: { studenti: [], audit_log: [], pins: [], migration_ready: true },
  tutorStyle: 'semplice',
  tutorHistory: [],
  geminiCloudReady: false,
  geminiModel: 'gemini-3.5-flash-lite',
  supabase: { connected: false, v4Ready: true },
  activeAnno: '2026',
  currentView: 'primanota',
  mastroSub: 'taccount',
  palFilter: 'tutti',
  palIndex: 0
};

let deferredInstallPrompt = null;

// ============================================================================
// UTILITY & HELPER MULTI-AZIENDA
// ============================================================================
function fmtEur(n) {
  return '€ ' + Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
function getContoMeta(nome) {
  const low = String(nome || '').trim().toLowerCase();
  return state.conti.find(c => c.nome.toLowerCase() === low)
    || { codice: '—', nome: nome || '', nat: 'ATTIVO', sez: 'D', gruppo: 'Altro' };
}
let ttsVoice = 'Orus';
let ttsRate = 1.0;
let currentAudio = null;
let ttsAbortCtrl = null;
const ttsAudioCache = new Map();

function setTtsVoice(v) {
  ttsVoice = v || 'Orus';
  ['sel-udl-voice', 'tutor-voice-select'].forEach(id => {
    const el = document.getElementById(id);
    if (el && el.value !== ttsVoice) el.value = ttsVoice;
  });
  saveUdlPrefs();
}

function setTtsRate(r) {
  ttsRate = Math.max(0.75, Math.min(1.3, parseFloat(r) || 1.0));
  const el = document.getElementById('sel-udl-rate');
  if (el) el.value = String(ttsRate);
  if (currentAudio) currentAudio.playbackRate = ttsRate;
  saveUdlPrefs();
}

// Pulisce simboli markdown, emoji e abbreviazioni contabili per una lettura italiana naturale
function cleanTextForSpeech(raw) {
  return String(raw || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/[*_`#]/g, '')
    .replace(/€\s*(\d[\d.]*),00\b/g, '$1 euro')
    .replace(/€\s*(\d[\d.]*),(\d{2})\b/g, '$1 euro e $2')
    .replace(/€/g, ' euro ')
    .replace(/\bVF\+/g, 'variazione finanziaria attiva')
    .replace(/\bVF-/g, 'variazione finanziaria passiva')
    .replace(/\bVE-/g, 'variazione economica negativa')
    .replace(/\bVE\+/g, 'variazione economica positiva')
    .replace(/\bc\/acquisti\b/gi, 'conto acquisti')
    .replace(/\bc\/vendite\b/gi, 'conto vendite')
    .replace(/\bc\/rimanenze\b/gi, 'conto rimanenze')
    .replace(/\bc\/retribuzioni\b/gi, 'conto retribuzioni')
    .replace(/\bc\/IVA\b/gi, 'conto IVA')
    .replace(/\bc\/c\b/gi, 'conto corrente')
    .replace(/\bv\/fornitori\b/gi, 'verso fornitori')
    .replace(/\bv\/clienti\b/gi, 'verso clienti')
    .replace(/\bv\/erario\b/gi, 'verso erario')
    .replace(/\bns\/credito\b/gi, 'a nostro credito')
    .replace(/\bns\/debito\b/gi, 'a nostro debito')
    .replace(/\bamm\.to\b/gi, 'ammortamento')
    .replace(/→/g, ' va in ')
    .replace(/−/g, ' meno ')
    .replace(/[•·]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickBestItalianBrowserVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const itVoices = voices.filter(v => (v.lang || '').toLowerCase().startsWith('it'));
  if (!itVoices.length) return null;
  const preferred = [
    /diego.*natural/i, /elsa.*natural/i, /isabella.*natural/i,
    /google italiano/i, /federica/i, /luca/i, /alice/i, /natural|neural|online/i
  ];
  for (const rx of preferred) {
    const found = itVoices.find(v => rx.test(v.name));
    if (found) return found;
  }
  return itVoices[0];
}

function speakWithBrowserFallback(cleaned) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(cleaned);
  u.lang = 'it-IT';
  u.rate = ttsRate;
  const best = pickBestItalianBrowserVoice();
  if (best) u.voice = best;
  window.speechSynthesis.speak(u);
}

async function speakText(text, btnEl) {
  stopTTS();
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return;

  if (ttsVoice === 'browser' || !state.geminiCloudReady) {
    speakWithBrowserFallback(cleaned);
    return;
  }

  const origLabel = btnEl ? btnEl.textContent : '';
  if (btnEl) { btnEl.textContent = '⏳ Carico voce...'; btnEl.disabled = true; }

  try {
    const cacheKey = `${ttsVoice}::${cleaned.slice(0, 950)}`;
    let audioUrl = ttsAudioCache.get(cacheKey);

    if (!audioUrl) {
      ttsAbortCtrl = new AbortController();
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ttsAbortCtrl.signal,
        body: JSON.stringify({ text: cleaned.slice(0, 950), voice: ttsVoice })
      });
      if (!res.ok) throw new Error('TTS HTTP ' + res.status);
      const blob = await res.blob();
      audioUrl = URL.createObjectURL(blob);
      if (ttsAudioCache.size > 25) {
        const firstKey = ttsAudioCache.keys().next().value;
        URL.revokeObjectURL(ttsAudioCache.get(firstKey));
        ttsAudioCache.delete(firstKey);
      }
      ttsAudioCache.set(cacheKey, audioUrl);
    }

    currentAudio = new Audio(audioUrl);
    currentAudio.playbackRate = ttsRate;
    if (btnEl) { btnEl.textContent = '🔊 In ascolto...'; btnEl.disabled = false; }
    currentAudio.onended = () => {
      if (btnEl) btnEl.textContent = origLabel;
      currentAudio = null;
    };
    currentAudio.onerror = () => {
      if (btnEl) btnEl.textContent = origLabel;
      currentAudio = null;
      speakWithBrowserFallback(cleaned);
    };
    await currentAudio.play();
  } catch (err) {
    if (err?.name === 'AbortError') return;
    console.warn('[ContaScuola TTS] Fallback voce locale:', err.message);
    if (btnEl) { btnEl.textContent = origLabel; btnEl.disabled = false; }
    speakWithBrowserFallback(cleaned);
  }
}

function stopTTS() {
  if (ttsAbortCtrl) { try { ttsAbortCtrl.abort(); } catch (_) {} ttsAbortCtrl = null; }
  if (currentAudio) { try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (_) {} currentAudio = null; }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function getActiveAzienda() {
  let az = state.aziende.find(a => Number(a.id) === Number(state.activeAziendaId));
  if (!az) {
    if (!state.aziende.length) state.aziende.push({ ...DEFAULT_AZIENDA });
    az = state.aziende[0];
    state.activeAziendaId = az.id;
  }
  return az;
}

function getActiveOps(opts = {}) {
  const activeId = Number(getActiveAzienda().id);
  const firstId = Number(state.aziende[0]?.id || 1);
  const anno = opts.anno !== undefined ? String(opts.anno) : String(state.activeAnno || 'TUTTI');
  return state.operazioni.filter(o => {
    const oid = o.azienda_id ? Number(o.azienda_id) : firstId;
    if (oid !== activeId) return false;
    if (!opts.allYears && anno && anno !== 'TUTTI') {
      const opYear = String(o.data || '').slice(0, 4);
      if (opYear && opYear !== anno) return false;
    }
    if (opts.excludeClosing && ['CE', 'CH'].includes(String(o.causale || '').toUpperCase())) {
      return false;
    }
    return true;
  });
}

function getActiveF24() {
  const activeId = Number(getActiveAzienda().id);
  const firstId = Number(state.aziende[0]?.id || 1);
  return state.scadenzeF24.filter(f => {
    const fid = f.azienda_id ? Number(f.azienda_id) : firstId;
    return fid === activeId;
  });
}

function renderAziendaSelector() {
  const sel = document.getElementById('hdr-azienda-select');
  if (sel) {
    const active = getActiveAzienda();
    sel.innerHTML = state.aziende.map(a => {
      const reg = a.periodicita_iva === 'mensile' ? 'M' : (a.periodicita_iva === 'trimestrale' ? 'T+1%' : 'A');
      return `<option value="${a.id}" ${Number(a.id) === Number(active.id) ? 'selected' : ''}>${escapeHtml(a.ragione_sociale)} (${reg})</option>`;
    }).join('');
  }
  renderAnnoSelector();
}

function renderAnnoSelector() {
  const sel = document.getElementById('hdr-anno-select');
  if (!sel) return;
  const yearsSet = new Set(['2026', '2027']);
  getActiveOps({ allYears: true }).forEach(o => {
    const y = String(o.data || '').slice(0, 4);
    if (/^\d{4}$/.test(y)) yearsSet.add(y);
  });
  if (state.activeAnno && state.activeAnno !== 'TUTTI') yearsSet.add(String(state.activeAnno));
  const years = Array.from(yearsSet).sort();
  sel.innerHTML = years.map(y =>
    `<option value="${y}" ${String(state.activeAnno) === y ? 'selected' : ''}>Es. ${y}</option>`
  ).join('') + `<option value="TUTTI" ${state.activeAnno === 'TUTTI' ? 'selected' : ''}>Tutti gli anni</option>`;
}

function switchAnno(val) {
  state.activeAnno = String(val || '2026');
  saveLocalState();
  renderAll();
  if (state.currentView === 'chiusura' && typeof renderChiusuraView === 'function') renderChiusuraView();
}

function switchAzienda(id) {
  state.activeAziendaId = Number(id);
  saveLocalState();
  renderAll();
  if (state.currentView === 'chiusura' && typeof renderChiusuraView === 'function') renderChiusuraView();
}

function autoDeduciRegimeModal(forma) {
  const f = String(forma || '').toLowerCase();
  const sel = document.getElementById('az-iva');
  if (!sel) return;
  if (f.includes('s.n.c') || f.includes('s.a.s') || f.includes('individuale')) {
    sel.value = 'trimestrale';
  } else {
    sel.value = 'mensile';
  }
}

function openAziendaModal(mode) {
  const modal = document.getElementById('modal-azienda');
  const title = document.getElementById('modal-az-title');
  const idEl  = document.getElementById('az-edit-id');
  const nomEl = document.getElementById('az-nome');
  const forEl = document.getElementById('az-forma');
  const ivaEl = document.getElementById('az-iva');
  const crEl  = document.getElementById('az-credito');

  if (mode === 'edit') {
    const az = getActiveAzienda();
    title.textContent = 'Modifica Azienda Simulata';
    idEl.value = az.id;
    nomEl.value = az.ragione_sociale;
    forEl.value = az.forma_giuridica || 'S.r.l.';
    ivaEl.value = az.periodicita_iva || 'mensile';
    crEl.value = Number(az.credito_iva_iniziale || 0);
  } else {
    title.textContent = 'Crea Nuova Azienda Simulata';
    idEl.value = '';
    nomEl.value = '';
    forEl.value = 'S.r.l.';
    ivaEl.value = 'mensile';
    crEl.value = 0;
  }
  modal.classList.remove('hidden');
  setTimeout(() => nomEl.focus(), 40);
}

function closeAziendaModal() {
  document.getElementById('modal-azienda').classList.add('hidden');
}

async function saveAziendaModal() {
  const editId = document.getElementById('az-edit-id').value;
  const nome = (document.getElementById('az-nome').value || '').trim();
  const forma = document.getElementById('az-forma').value || 'S.r.l.';
  const iva = document.getElementById('az-iva').value || 'mensile';
  const credito = Math.max(0, parseFloat(document.getElementById('az-credito').value) || 0);

  if (!nome) return alert('Inserisci la ragione sociale della tua azienda.');

  let az;
  if (editId) {
    az = state.aziende.find(a => Number(a.id) === Number(editId));
    if (az) {
      az.ragione_sociale = nome;
      az.forma_giuridica = forma;
      az.periodicita_iva = iva;
      az.credito_iva_iniziale = credito;
    }
  } else {
    az = {
      id: Date.now(),
      ragione_sociale: nome,
      forma_giuridica: forma,
      periodicita_iva: iva,
      credito_iva_iniziale: credito
    };
    state.aziende.push(az);
    state.activeAziendaId = az.id;
  }

  closeAziendaModal();
  saveLocalState();
  renderAll();
  if (az) await sbUpsertAzienda(az);
}

// ============================================================================
// PERSISTENZA LOCALE
// ============================================================================
function getActiveConti() {
  const forma = getActiveAzienda().forma_giuridica || 'S.r.l.';
  const matcher = typeof window.contoMatchesForma === 'function'
    ? window.contoMatchesForma
    : () => true;
  return state.conti.filter(c => matcher(c, forma));
}

function saveLocalState() {
  try {
    const payload = {
      aziende: state.aziende,
      activeAziendaId: state.activeAziendaId,
      xp: state.xp,
      completedExercises: state.completedExercises,
      operazioni: state.operazioni,
      scadenzeF24: state.scadenzeF24,
      anagrafiche: state.anagrafiche || [],
      customConti: state.conti.filter(c => c.custom),
      modifiedConti: state.conti.filter(c => !c.custom && c.modified).map(c => ({
        origNome: c.origNome,
        codice: c.codice,
        nome: c.nome,
        nat: c.nat,
        sez: c.sez,
        gruppo: c.gruppo,
        forme: c.forme
      })),
      classCodes: state.classCodes
    };
    localStorage.setItem(STORAGE_DATA_KEY + '_' + state.classCode + '_' + state.studentCode, JSON.stringify(payload));
  } catch (_) {}
}

function loadLocalState() {
  // Reset pulito prima di caricare lo studente selezionato
  state.aziende = [{ ...DEFAULT_AZIENDA }];
  state.activeAziendaId = 1;
  state.operazioni = DEFAULT_OPS.map(o => ({ ...o }));
  state.scadenzeF24 = [];
  state.anagrafiche = [];
  state.completedExercises = [];
  state.xp = 40;
  state.conti = (window.PIANO_CONTI_ITE || []).map(c => ({ ...c, origNome: c.nome }));
  try {
    const raw = localStorage.getItem(STORAGE_DATA_KEY + '_' + state.classCode + '_' + state.studentCode);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (Array.isArray(d.aziende) && d.aziende.length) state.aziende = d.aziende;
    if (d.activeAziendaId) state.activeAziendaId = Number(d.activeAziendaId);
    if (typeof d.xp === 'number') state.xp = d.xp;
    if (Array.isArray(d.completedExercises)) state.completedExercises = d.completedExercises;
    if (Array.isArray(d.operazioni)) state.operazioni = d.operazioni;
    if (Array.isArray(d.scadenzeF24)) state.scadenzeF24 = d.scadenzeF24;
    if (Array.isArray(d.anagrafiche)) state.anagrafiche = d.anagrafiche;
    if (Array.isArray(d.classCodes) && d.classCodes.length) state.classCodes = d.classCodes;
    if (Array.isArray(d.modifiedConti)) {
      d.modifiedConti.forEach(mc => {
        const target = state.conti.find(x => x.origNome === mc.origNome);
        if (target) {
          target.codice = mc.codice || target.codice;
          target.nome = mc.nome || target.nome;
          target.nat = mc.nat || target.nat;
          target.sez = mc.sez || target.sez;
          target.gruppo = mc.gruppo || target.gruppo;
          if (mc.forme) target.forme = mc.forme;
          target.modified = true;
        }
      });
    }
    if (Array.isArray(d.customConti)) {
      d.customConti.forEach(cc => {
        if (!state.conti.some(x => x.nome.toLowerCase() === cc.nome.toLowerCase())) {
          state.conti.push({ ...cc, custom: true });
        }
      });
    }
    state.conti.sort((a, b) => String(a.codice).localeCompare(String(b.codice)));
  } catch (_) {}
}

// ============================================================================
// CONNETTORE CLOUD ISTITUTO VIA PROXY SERVER /api/db (ZERO CHIAVI NEL BROWSER)
// ============================================================================
async function apiDbPost(payload) {
  const enriched = { ...payload };
  if (enriched.student_pin === undefined && state.studentPin) enriched.student_pin = state.studentPin;
  if (enriched.teacher_pin === undefined && state.teacherPin) enriched.teacher_pin = state.teacherPin;
  if (enriched.azienda_nome === undefined && typeof getActiveAzienda === 'function') {
    const az = getActiveAzienda();
    if (az && az.ragione_sociale) enriched.azienda_nome = az.ragione_sociale;
  }
  const res = await fetch('/api/db', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(enriched)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
  return data;
}

function updateCloudBadges(detailMsg) {
  const ok = state.supabase.connected;
  const txt = ok ? 'Cloud Istituto ✓' : 'Demo Locale';
  const cls = ok ? 'pill pill-ok' : 'pill';
  ['login-cloud-pill', 'hdr-sync-badge', 'doc-cloud-status', 'doc-db-pill'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.textContent = txt; el.className = cls; }
  });
  const det = document.getElementById('doc-db-detail');
  if (det && detailMsg) det.textContent = detailMsg;
}

async function checkCloudHealth() {
  try {
    const res = await fetch('/api/db?t=' + Date.now(), { method: 'GET' });
    if (res.ok) {
      const data = await res.json();
      if (data.connected) {
        state.supabase.connected = true;
        state.supabase.v4Ready = data.v4_ready !== false;
        const msg = state.supabase.v4Ready
          ? 'Connesso via server (/api/db → contascuola_app v4 Multi-Azienda)'
          : 'Connesso! Esegui migration_v4.sql su Supabase per salvare anche le nuove aziende in cloud';
        updateCloudBadges(msg);
        return true;
      }
      if (data.configured && !data.connected) {
        state.supabase.connected = false;
        updateCloudBadges('Variabili presenti ma errore schema: ' + (data.error || 'controlla Exposed schemas'));
        return false;
      }
    }
  } catch (_) {}
  state.supabase.connected = false;
  updateCloudBadges('Salvataggio locale attivo (configura SUPABASE_URL e SUPABASE_KEY su Vercel)');
  return false;
}

async function refreshInfrastructureStatus() {
  await Promise.all([checkCloudHealth(), checkGeminiHealth()]);
  if (state.supabase.connected) await loadClassProgress();
}

async function syncFromSupabase() {
  if (!state.supabase.connected) {
    await checkCloudHealth();
    if (!state.supabase.connected) return;
  }
  try {
    // Salva copia delle operazioni reali presenti in locale prima della sincronizzazione
    const localRealOps = (state.operazioni || []).filter(o => Number(o.id) > 1000000000000);
    const localRealAz = (state.aziende || []).filter(a => Number(a.id) > 1000000000000);

    const data = await apiDbPost({
      action: 'sync',
      codice_classe: state.classCode,
      codice_studente: state.studentCode
    });
    if (Array.isArray(data.aziende) && data.aziende.length) {
      state.aziende = data.aziende.map(a => ({
        id: Number(a.id),
        ragione_sociale: a.ragione_sociale,
        forma_giuridica: a.forma_giuridica || 'S.r.l.',
        periodicita_iva: a.periodicita_iva || 'mensile',
        credito_iva_iniziale: Number(a.credito_iva_iniziale || 0)
      }));
      if (!state.aziende.some(a => Number(a.id) === Number(state.activeAziendaId))) {
        state.activeAziendaId = state.aziende[0].id;
      }
    } else if (localRealAz.length) {
      // Recupera aziende reali create in locale quando il Cloud non era ancora raggiunto
      for (const az of localRealAz) {
        await sbUpsertAzienda(az);
      }
    }

    const cloudOps = Array.isArray(data.operazioni) ? data.operazioni : [];
    const cloudOpIds = new Set(cloudOps.map(o => Number(o.id)));
    // Operazioni reali da recuperare sul Cloud: quelle marcate pending oppure tutte le reali locali se sul Cloud ci sono 0 scritture
    const toRecover = localRealOps.filter(o => !cloudOpIds.has(Number(o.id)) && (o._cloudPending || cloudOps.length === 0));

    if (cloudOps.length) {
      const firstId = state.aziende[0]?.id || 1;
      state.operazioni = cloudOps.map(o => ({
        id: Number(o.id),
        azienda_id: o.azienda_id ? Number(o.azienda_id) : firstId,
        causale: o.causale || 'VR',
        data: o.data_operazione,
        desc: o.descrizione,
        doc: o.documento || '',
        anagrafica_id: o.anagrafica_id ? Number(o.anagrafica_id) : null,
        anagrafica_nome: o.anagrafica_nome || '',
        righe: o.righe || []
      }));
    }

    if (toRecover.length) {
      let recovered = 0;
      for (const op of toRecover) {
        if (!state.operazioni.some(x => Number(x.id) === Number(op.id))) {
          state.operazioni.push(op);
        }
        const ok = await sbPushOperazione(op, { silent: true });
        if (ok) recovered += 1;
      }
      if (recovered > 0) {
        saveLocalState();
        console.info(`[ContaScuola] Recuperate e inviate al Cloud ${recovered} scritture rimaste in locale.`);
      }
    }

    if (Array.isArray(data.anagrafiche) && data.anagrafiche.length) {
      const firstId = state.aziende[0]?.id || 1;
      state.anagrafiche = data.anagrafiche.map(a => ({
        id: Number(a.id),
        azienda_id: a.azienda_id ? Number(a.azienda_id) : firstId,
        tipo: a.tipo || 'cliente',
        codice: a.codice || '',
        ragione_sociale: a.ragione_sociale || '',
        piva_cf: a.piva_cf || '',
        codice_sdi: a.codice_sdi || '0000000',
        regime: a.regime || 'Italia',
        pagamento: a.pagamento || 'Bonifico 30 gg',
        citta: a.citta || '',
        note: a.note || ''
      }));
    }
    if (Array.isArray(data.scadenze)) {
      const firstId = state.aziende[0]?.id || 1;
      state.scadenzeF24 = data.scadenze.map(f => ({
        id: Number(f.id),
        azienda_id: f.azienda_id ? Number(f.azienda_id) : firstId,
        codice: f.codice_tributo,
        descrizione: f.descrizione,
        scadenza: f.scadenza,
        regime: f.regime,
        importo: Number(f.importo),
        versato: Boolean(f.versato)
      }));
    }
    if (Array.isArray(data.conti)) {
      data.conti.forEach(c => {
        if (!state.conti.some(x => x.nome.toLowerCase() === c.nome.toLowerCase())) {
          state.conti.push({ codice: c.codice, nome: c.nome, nat: c.nat, sez: c.sez, gruppo: c.gruppo || 'Scuola', custom: true });
        }
      });
    }
    if (Array.isArray(data.pms_documenti)) {
      state.pmsDocumenti = data.pms_documenti;
    }
    renderAll();
  } catch (err) {
    console.warn('[ContaScuola] syncFromSupabase warning:', err.message);
  }
}

async function sbUpsertAzienda(az) {
  if (!state.supabase.connected) await checkCloudHealth();
  if (!state.supabase.connected) return false;
  try {
    await apiDbPost({
      action: 'upsert_azienda',
      codice_classe: state.classCode,
      codice_studente: state.studentCode,
      azienda: az
    });
    return true;
  } catch (err) {
    console.warn('[ContaScuola] sbUpsertAzienda:', err.message);
    return false;
  }
}

async function sbPushOperazione(op, opts = {}) {
  if (!state.supabase.connected) await checkCloudHealth();
  if (!state.supabase.connected) {
    op._cloudPending = true;
    saveLocalState();
    if (!opts.silent) {
      alert('⚠️ Attenzione: l\'app è in modalità Demo Locale (Cloud non raggiungibile). La scrittura è stata salvata SOLO su questo PC e non è ancora visibile al docente. Verifica la connessione e ricarica la pagina per sincronizzarla.');
    }
    return false;
  }
  try {
    await apiDbPost({
      action: 'add_operazione',
      codice_classe: state.classCode,
      codice_studente: state.studentCode,
      op: {
        id: op.id,
        azienda_id: op.azienda_id,
        causale: op.causale || 'VR',
        data_operazione: op.data,
        descrizione: op.desc,
        documento: op.doc || null,
        anagrafica_id: op.anagrafica_id || null,
        anagrafica_nome: op.anagrafica_nome || null,
        righe: op.righe
      }
    });
    if (op._cloudPending) {
      delete op._cloudPending;
      saveLocalState();
    }
    return true;
  } catch (err) {
    console.warn('[ContaScuola] sbPushOperazione:', err.message);
    op._cloudPending = true;
    saveLocalState();
    if (!opts.silent) {
      alert(`⚠️ Scrittura salvata SOLO in locale su questo PC (NON ricevuta dal Cloud Docente)!\n\nMotivo: ${err.message}\n\nSoluzione: esci (Cambia utente) e rientra inserendo Codice Classe, Codice Studente e il tuo PIN a 4 cifre: la scrittura verrà sincronizzata automaticamente.`);
    }
    return false;
  }
}

async function sbPushScadenza(f) {
  if (!state.supabase.connected) return;
  try {
    await apiDbPost({
      action: 'add_scadenza',
      codice_classe: state.classCode,
      codice_studente: state.studentCode,
      scadenza: {
        id: f.id,
        azienda_id: f.azienda_id,
        codice_tributo: f.codice,
        descrizione: f.descrizione,
        scadenza: f.scadenza,
        regime: f.regime,
        importo: f.importo,
        versato: f.versato
      }
    });
  } catch (err) { console.warn('[ContaScuola] sbPushScadenza:', err.message); }
}

async function sbMarkScadenzaVersata(id) {
  if (!state.supabase.connected) return;
  try {
    await apiDbPost({
      action: 'mark_scadenza_versata',
      codice_classe: state.classCode,
      codice_studente: state.studentCode,
      id
    });
  } catch (err) { console.warn('[ContaScuola] sbMarkScadenzaVersata:', err.message); }
}

async function sbPushConto(c) {
  if (!state.supabase.connected) return;
  try {
    await apiDbPost({
      action: 'add_conto',
      codice_classe: state.classCode,
      conto: {
        codice: c.codice,
        nome: c.nome,
        nat: c.nat,
        sez: c.sez,
        gruppo: c.gruppo || 'Personalizzato'
      }
    });
  } catch (err) { console.warn('[ContaScuola] sbPushConto:', err.message); }
}

async function sbUpdateConto(oldNome, c) {
  if (!state.supabase.connected) return;
  try {
    await apiDbPost({
      action: 'update_conto',
      codice_classe: state.classCode,
      old_nome: oldNome,
      conto: {
        codice: c.codice,
        nome: c.nome,
        nat: c.nat,
        sez: c.sez,
        gruppo: c.gruppo || 'Personalizzato'
      }
    });
  } catch (err) { console.warn('[ContaScuola] sbUpdateConto:', err.message); }
}

async function sbDeleteConto(nome) {
  if (!state.supabase.connected) return;
  try {
    await apiDbPost({
      action: 'delete_conto',
      codice_classe: state.classCode,
      nome: nome
    });
  } catch (err) { console.warn('[ContaScuola] sbDeleteConto:', err.message); }
}

function fmtDateTimeIt(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
}

async function loadClassProgress() {
  const gate = document.getElementById('doc-pin-gate');
  const content = document.getElementById('doc-console-content');
  const tbody = document.getElementById('doc-progress-tbody');
  const lbl = document.getElementById('doc-class-label');
  const clsInp = document.getElementById('doc-class-input');
  if (lbl) lbl.textContent = state.classCode;
  if (clsInp && !clsInp.value) clsInp.value = state.classCode;

  if (!state.teacherPin) {
    if (gate) {
      gate.classList.remove('hidden');
      const gCls = document.getElementById('doc-gate-class');
      if (gCls && !gCls.value) gCls.value = state.classCode || 'DEVITI-3A';
    }
    if (content) content.classList.add('hidden');
    return;
  }
  if (gate) gate.classList.add('hidden');
  if (content) content.classList.remove('hidden');
  if (!tbody) return;

  if (!state.supabase.connected) {
    const azNames = state.aziende.map(a => a.ragione_sociale).join(', ');
    tbody.innerHTML = `<tr><td class="mono"><strong>${escapeHtml(state.studentCode || 'LOCALE')}</strong></td><td><span class="pill">Locale</span></td><td>${escapeHtml(azNames)}</td><td class="num">${state.operazioni.length}</td><td class="num">${state.scadenzeF24.length}</td><td>—</td><td>—</td></tr>`;
    return;
  }

  tbody.innerHTML = '<tr><td colspan="7" style="color:var(--muted);">Caricamento monitoraggio classe dal Cloud Istituto...</td></tr>';
  const auditTbody = document.getElementById('doc-audit-tbody');
  if (auditTbody) auditTbody.innerHTML = '<tr><td colspan="6" style="color:var(--muted);">Caricamento Scatola Nera...</td></tr>';

  try {
    const data = await apiDbPost({
      action: 'teacher_class_dashboard',
      codice_classe: state.classCode,
      teacher_pin: state.teacherPin
    });
    state.docenteData = {
      studenti: data.studenti || [],
      audit_log: data.audit_log || [],
      pins: data.pins || [],
      classi_presenti: data.classi_presenti || [],
      migration_ready: data.migration_ready !== false
    };

    const migBanner = document.getElementById('doc-migration-banner');
    if (migBanner) migBanner.classList.toggle('hidden', state.docenteData.migration_ready);
    renderDocCloudClasses();

    const list = state.docenteData.studenti;
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="color:var(--muted);">Nessuna attività o PIN salvato ancora per questa classe. Usa i pulsanti "Classi sul Cloud" o "🔎 Cerca ovunque" qui sopra se uno studente ha digitato un codice classe diverso!</td></tr>';
    } else {
      tbody.innerHTML = list.map(s => `
        <tr>
          <td class="mono">${fmtStudHtml(s.codice)}</td>
          <td>${s.has_pin ? `<span class="pill pill-ok mono" title="Codice segreto attivo">🔒 ${escapeHtml(s.pin_code || '****')}</span>` : '<span class="pill" style="opacity:.7;">Aperto</span>'}</td>
          <td style="color:var(--muted);">${escapeHtml((s.aziende || []).join(', ') || '—')}</td>
          <td class="num"><strong>${s.scritture}</strong></td>
          <td class="num">${s.f24_versati}/${s.f24_totali}</td>
          <td style="font-size:12px;color:var(--muted);white-space:nowrap;">${escapeHtml(fmtDateTimeIt(s.ultima_attivita))}</td>
          <td><button class="btn btn-sm" onclick="openDocStudentDetail('${escapeHtml(s.codice)}')">👁️ Vedi scritture</button></td>
        </tr>
      `).join('');
    }

    updateDocLegendaButton();
    renderDocPinsTable();
    populateDocAuditStudentFilter();
    renderDocAuditLog();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="color:var(--error);">Errore lettura progressi: ${escapeHtml(err.message)}</td></tr>`;
    if (auditTbody) auditTbody.innerHTML = `<tr><td colspan="6" style="color:var(--error);">${escapeHtml(err.message)}</td></tr>`;
  }
}

// ============================================================================
// CHECK GEMINI /api/tutor SU VERCEL
// ============================================================================
async function checkGeminiHealth() {
  const loginPill = document.getElementById('login-ai-pill');
  const docStatus = document.getElementById('doc-ai-status');
  const engineLbl = document.getElementById('tutor-engine-lbl');
  try {
    const res = await fetch('/api/tutor?t=' + Date.now(), { method: 'GET' });
    if (res.ok) {
      const data = await res.json();
      if (data.configured) {
        state.geminiCloudReady = true;
        state.geminiModel = data.model || 'gemini-3.5-flash-lite';
        if (loginPill) { loginPill.textContent = 'Gemini Cloud ✓'; loginPill.className = 'pill pill-ok'; }
        if (docStatus) { docStatus.textContent = `Attivo (${state.geminiModel})`; docStatus.className = 'pill pill-ok'; }
        if (engineLbl) engineLbl.textContent = `Gemini (${state.geminiModel}) • Regole IT`;
        return;
      }
    }
  } catch (_) {}
  state.geminiCloudReady = false;
  if (loginPill) { loginPill.textContent = 'Tutor Offline'; loginPill.className = 'pill'; }
  if (docStatus) { docStatus.textContent = 'Motore Offline (GEMINI_API_KEY non attiva)'; docStatus.className = 'pill pill-warn'; }
  if (engineLbl) engineLbl.textContent = 'Motore didattico offline • Regole IT';
}

// ============================================================================
// LOGIN, NAVIGAZIONE & PROFILO SENSORIALE UDL
// ============================================================================
function switchLoginRole(role) {
  const isS = role === 'studente';
  document.getElementById('login-tab-studente').className = isS ? 'btn btn-primary' : 'btn';
  document.getElementById('login-tab-docente').className  = !isS ? 'btn btn-primary' : 'btn';
  document.getElementById('form-studente').classList.toggle('hidden', !isS);
  document.getElementById('form-docente').classList.toggle('hidden', isS);
}

async function doLogin(role) {
  const studErr = document.getElementById('login-student-err');
  const teachErr = document.getElementById('login-teacher-err');
  if (studErr) studErr.classList.add('hidden');
  if (teachErr) teachErr.classList.add('hidden');

  // Evita che un login rapido prima della risposta di /api/db lasci lo studente in "Demo Locale"
  if (!state.supabase.connected) {
    await checkCloudHealth();
  }

  state.role = role;
  if (role === 'studente') {
    const cls = (document.getElementById('inp-class-code').value || '').trim().toUpperCase();
    const stud = (document.getElementById('inp-student-code').value || '').trim().toUpperCase();
    const pin = (document.getElementById('inp-student-pin')?.value || '').replace(/\D/g, '').trim();
    if (!cls || !stud) {
      if (studErr) {
        studErr.textContent = '⚠️ Inserisci sia il Codice Classe (es. DEVITI-3A) sia il tuo Codice Studente personale (es. 3A-07).';
        studErr.classList.remove('hidden');
      }
      return;
    }
    if (state.supabase.connected) {
      try {
        await apiDbPost({ action: 'student_auth', codice_classe: cls, codice_studente: stud, student_pin: pin, teacher_pin: '' });
      } catch (err) {
        if (studErr) {
          studErr.textContent = err.message || 'Accesso negato: verifica il codice segreto a 4 cifre.';
          studErr.classList.remove('hidden');
        }
        return;
      }
    }
    state.classCode = cls;
    state.studentCode = stud;
    state.studentPin = pin;
    state.teacherPin = '';
    document.getElementById('hdr-role-badge').textContent = state.studentCode;
  } else {
    state.schoolName = (document.getElementById('inp-school-name').value || 'Istituto Scolastico').trim();
    const cls = (document.getElementById('inp-teacher-class').value || 'DEVITI-3A').trim().toUpperCase();
    const tPin = (document.getElementById('inp-teacher-pin')?.value || '').trim();
    if (!tPin) {
      if (teachErr) {
        teachErr.textContent = '⚠️ Inserisci il PIN Docente per accedere alla Console Docente (predefinito: 2026).';
        teachErr.classList.remove('hidden');
      }
      return;
    }
    if (state.supabase.connected) {
      try {
        await apiDbPost({ action: 'teacher_auth', codice_classe: cls, teacher_pin: tPin });
      } catch (err) {
        if (teachErr) {
          teachErr.textContent = err.message || 'PIN Docente non valido.';
          teachErr.classList.remove('hidden');
        }
        return;
      }
    }
    state.classCode = cls;
    state.teacherPin = tPin;
    state.studentPin = '';
    const docClsInp = document.getElementById('doc-class-input');
    if (docClsInp) docClsInp.value = cls;
    document.getElementById('hdr-role-badge').textContent = 'DOCENTE';
  }
  loadLocalState();
  document.getElementById('screen-login').classList.add('hidden');
  document.getElementById('screen-app').classList.remove('hidden');
  initPrimaNotaRows();
  renderAll();
  switchView(role === 'docente' ? 'docente' : 'primanota');
  initTutorWelcome();
  if (typeof applyPending3DDeepLink === 'function') applyPending3DDeepLink();
  applyPendingLabEntry();
  if (state.supabase.connected && role === 'studente') await syncFromSupabase();
}

function logoutToLogin() {
  stopTTS();
  state.studentPin = '';
  state.teacherPin = '';
  const sp = document.getElementById('inp-student-pin'); if (sp) sp.value = '';
  const tp = document.getElementById('inp-teacher-pin'); if (tp) tp.value = '';
  const gp = document.getElementById('doc-gate-pin'); if (gp) gp.value = '';
  if (typeof toggleSplit3D === 'function') toggleSplit3D(false);
  document.getElementById('screen-app').classList.add('hidden');
  document.getElementById('screen-login').classList.remove('hidden');
  document.getElementById('tutor-drawer').classList.add('hidden');
  closeAziendaModal();
}

function switchView(view) {
  state.currentView = view;
  if (view !== 'primanota' && typeof toggleSplit3D === 'function') toggleSplit3D(false);
  ['primanota','anagrafiche','mastrini','iva','personale','cespiti','magazzino','fatture','chiusura','conti','palestra','docente'].forEach(v => {
    const el = document.getElementById('view-' + v);
    if (el) el.classList.toggle('hidden', v !== view);
  });
  document.querySelectorAll('.nav-btn, .mob-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.nav === view);
  });
  if (view === 'anagrafiche' && typeof renderAnagraficheView === 'function') renderAnagraficheView();
  if (view === 'mastrini') renderMastriniAndGiornale();
  if (view === 'iva') renderIvaSection();
  if (view === 'personale') updatePersonaleCalc();
  if (view === 'cespiti' && typeof renderCespitiView === 'function') renderCespitiView();
  if (view === 'magazzino' && typeof renderMagazzinoView === 'function') renderMagazzinoView();
  if (view === 'fatture' && typeof renderFattureView === 'function') renderFattureView();
  if (view === 'chiusura' && typeof renderChiusuraView === 'function') renderChiusuraView();
  if (view === 'conti') renderPianoContiView();
  if (view === 'palestra') renderPalestra();
  if (view === 'docente') renderDocente();
}

function toggleUdlBar() { document.getElementById('udl-bar').classList.toggle('hidden'); }
function toggleUdlClass(cls, on) { document.body.classList.toggle(cls, !!on); saveUdlPrefs(); }
function setUdlFont(f) {
  document.body.classList.remove('font-lexend', 'font-dyslexic');
  if (f === 'lexend') document.body.classList.add('font-lexend');
  if (f === 'dyslexic') document.body.classList.add('font-dyslexic');
  saveUdlPrefs();
}
function setUdlTheme(t) {
  document.body.classList.remove('theme-crema', 'theme-dark', 'theme-contrast');
  if (t !== 'light') document.body.classList.add('theme-' + t);
  saveUdlPrefs();
}
function applyUdlPreset(p) {
  const presets = {
    dsa:      { font: 'lexend',   theme: 'crema',    spacing: true,  ruler: true,  focus: false },
    focus:    { font: 'atkinson', theme: 'light',    spacing: false, ruler: false, focus: true  },
    dark:     { font: 'atkinson', theme: 'dark',     spacing: false, ruler: false, focus: false },
    contrast: { font: 'lexend',   theme: 'contrast', spacing: true,  ruler: false, focus: false },
    reset:    { font: 'atkinson', theme: 'light',    spacing: false, ruler: false, focus: false }
  }[p];
  if (!presets) return;
  document.getElementById('sel-udl-font').value = presets.font;
  document.getElementById('sel-udl-theme').value = presets.theme;
  document.getElementById('chk-udl-spacing').checked = presets.spacing;
  document.getElementById('chk-udl-ruler').checked = presets.ruler;
  document.getElementById('chk-udl-focus').checked = presets.focus;
  setUdlFont(presets.font);
  setUdlTheme(presets.theme);
  toggleUdlClass('udl-spacing', presets.spacing);
  toggleUdlClass('udl-ruler', presets.ruler);
  toggleUdlClass('udl-focus', presets.focus);
}
function saveUdlPrefs() {
  try {
    localStorage.setItem(STORAGE_UDL_KEY, JSON.stringify({
      font: document.getElementById('sel-udl-font')?.value || 'atkinson',
      theme: document.getElementById('sel-udl-theme')?.value || 'light',
      voice: ttsVoice,
      rate: ttsRate,
      spacing: document.body.classList.contains('udl-spacing'),
      ruler: document.body.classList.contains('udl-ruler'),
      focus: document.body.classList.contains('udl-focus')
    }));
  } catch (_) {}
}
function loadUdlPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_UDL_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    document.getElementById('sel-udl-font').value = p.font || 'atkinson';
    document.getElementById('sel-udl-theme').value = p.theme || 'light';
    if (p.voice) setTtsVoice(p.voice);
    if (p.rate) setTtsRate(p.rate);
    document.getElementById('chk-udl-spacing').checked = !!p.spacing;
    document.getElementById('chk-udl-ruler').checked = !!p.ruler;
    document.getElementById('chk-udl-focus').checked = !!p.focus;
    setUdlFont(p.font || 'atkinson');
    setUdlTheme(p.theme || 'light');
    document.body.classList.toggle('udl-spacing', !!p.spacing);
    document.body.classList.toggle('udl-ruler', !!p.ruler);
    document.body.classList.toggle('udl-focus', !!p.focus);
  } catch (_) {}
}

document.addEventListener('mousemove', (e) => {
  if (document.body.classList.contains('udl-ruler')) {
    document.getElementById('reading-ruler').style.top = e.clientY + 'px';
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeAziendaModal();
    document.getElementById('tutor-drawer')?.classList.add('hidden');
  }
});

// ============================================================================
// PRIMA NOTA + CAUSALI CONTABILI + AUTOCOMPLETE + CALCOLATRICE IVA
// ============================================================================
function onCausaleChange(code) {
  const tpl = CAUSALI_TEMPLATES[code];
  if (!tpl || !tpl.conti.length) return;
  const forma = getActiveAzienda().forma_giuridica || 'S.r.l.';
  let contiList = [...tpl.conti];

  if (code === 'CS') {
    if (forma === 'S.n.c.' || forma === 'S.a.s.') {
      const sA = state.conti.find(c => c.codice === '05.10')?.nome || 'Socio A c/conferimenti';
      const sB = state.conti.find(c => c.codice === '05.11')?.nome || 'Socio B c/conferimenti';
      contiList = [sA, sB, 'Capitale sociale'];
    } else if (forma === 'S.p.A.') {
      contiList = ['Azionisti c/sottoscrizione', 'Capitale sociale'];
    } else if (forma === 'Ditta individuale') {
      contiList = ['Banca X c/c', 'Patrimonio netto'];
    } else {
      contiList = ['Soci c/sottoscrizione', 'Capitale sociale'];
    }
  } else if (code === 'RU') {
    if (forma === 'S.n.c.' || forma === 'S.a.s.') {
      const uA = state.conti.find(c => c.codice === '14.20')?.nome || 'Socio A c/utili';
      const uB = state.conti.find(c => c.codice === '14.21')?.nome || 'Socio B c/utili';
      contiList = ['Utile d\'esercizio', 'Riserva volontaria', uA, uB];
    } else if (forma === 'S.p.A.') {
      contiList = ['Utile d\'esercizio', 'Riserva legale', 'Riserva statutaria', 'Azionisti c/dividendi'];
    } else if (forma === 'Ditta individuale') {
      contiList = ['Utile d\'esercizio', 'Patrimonio netto'];
    } else {
      contiList = ['Utile d\'esercizio', 'Riserva legale', 'Soci c/utili da distribuire'];
    }
  }

  const box = document.getElementById('pn-rows');
  box.innerHTML = '';
  contiList.forEach(c => addPnRow({ conto: c }));
  const descEl = document.getElementById('pn-desc');
  if (descEl && !descEl.value.trim()) {
    descEl.placeholder = 'es. ' + tpl.label + ' (' + forma + ')';
  }
  showPnFeedback(`Causale ${code} (${tpl.label} — ${forma}): conti tipici pre-impostati, inserisci ora gli importi.`, 'info');
}

function toggleIvaCalc() {
  document.getElementById('iva-calc-panel').classList.toggle('hidden');
  runIvaCalc();
}
function runIvaCalc() {
  const impIn = parseFloat(document.getElementById('calc-importo').value) || 0;
  const aliq = parseFloat(document.getElementById('calc-aliquota').value) || 22;
  const modo = document.getElementById('calc-modo').value;
  let imp, iva, tot;
  if (modo === 'aggiungi') {
    imp = impIn; iva = +(imp * aliq / 100).toFixed(2); tot = +(imp + iva).toFixed(2);
  } else {
    tot = impIn; imp = +(tot / (1 + aliq / 100)).toFixed(2); iva = +(tot - imp).toFixed(2);
  }
  document.getElementById('calc-res-imp').textContent = fmtEur(imp);
  document.getElementById('calc-res-iva').textContent = fmtEur(iva);
  document.getElementById('calc-res-tot').textContent = fmtEur(tot);
}

function initPrimaNotaRows() {
  const box = document.getElementById('pn-rows');
  box.innerHTML = '';
  const cSel = document.getElementById('pn-causale');
  if (cSel) cSel.value = 'VR';
  addPnRow({ conto: 'Merci c/acquisti' });
  addPnRow({ conto: 'Debiti v/fornitori' });
  updateBalance();
}

function parseImportoIt(val) {
  if (val === undefined || val === null) return 0;
  let s = String(val).trim().replace(/\s+/g, '');
  if (!s) return 0;
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return isNaN(n) || n < 0 ? 0 : n;
}

function onPnAmountInput(el, side) {
  const row = el.closest('.pn-row');
  if (row && parseImportoIt(el.value) > 0) {
    const other = row.querySelector(side === 'dare' ? '.pn-avere' : '.pn-dare');
    if (other && other.value) other.value = '';
  }
  updateBalance();
}

function addPnRow(prefill = {}) {
  const box = document.getElementById('pn-rows');
  const row = document.createElement('div');
  row.className = 'pn-row';
  const nomeInit = prefill.conto || '';
  const meta = getContoMeta(nomeInit);

  row.innerHTML = `
    <div class="ac-wrap">
      <input type="text" class="input pn-conto" value="${escapeHtml(nomeInit)}" placeholder="Cerca codice o conto (es. 20.01 o merci)..." autocomplete="off" />
      <div class="ac-list hidden"></div>
    </div>
    <div class="pn-nat-cell">
      <span class="pn-badge nat-badge nat-${meta.nat}">${meta.nat} · ${meta.sez}</span>
    </div>
    <div class="pn-field-dare">
      <span class="pn-mob-lbl">DARE (€)</span>
      <input type="text" inputmode="decimal" placeholder="Dare" value="${prefill.dare || ''}" class="input pn-dare tabular-nums" style="text-align:right;" oninput="onPnAmountInput(this, 'dare')" onchange="onPnAmountInput(this, 'dare')" />
    </div>
    <div class="pn-field-avere">
      <span class="pn-mob-lbl">AVERE (€)</span>
      <input type="text" inputmode="decimal" placeholder="Avere" value="${prefill.avere || ''}" class="input pn-avere tabular-nums" style="text-align:right;" oninput="onPnAmountInput(this, 'avere')" onchange="onPnAmountInput(this, 'avere')" />
    </div>
    <div class="pn-del-cell">
      <button type="button" class="btn btn-sm" style="padding:6px;" onclick="removePnRow(this)" title="Rimuovi riga">✕</button>
    </div>
  `;
  box.appendChild(row);
  wireAutocomplete(row);
  updateBalance();
}

function wireAutocomplete(row) {
  const inp = row.querySelector('.pn-conto');
  const list = row.querySelector('.ac-list');
  const badge = row.querySelector('.pn-badge');
  let activeIdx = -1;
  let currentMatches = [];

  function refreshBadge(nome) {
    const meta = getContoMeta(nome);
    badge.className = `pn-badge nat-badge nat-${meta.nat}`;
    badge.textContent = `${meta.nat} · ${meta.sez}`;
  }

  function renderList(query) {
    const q = String(query || '').trim().toLowerCase();
    const pool = getActiveConti();
    currentMatches = pool.filter(c =>
      !q || c.nome.toLowerCase().includes(q) || c.codice.toLowerCase().includes(q) || (c.gruppo || '').toLowerCase().includes(q)
    ).slice(0, 14);

    if (!currentMatches.length) {
      list.innerHTML = '<div class="ac-item" style="color:var(--muted);cursor:default;">Nessun conto trovato (aggiungilo in Piano dei Conti)</div>';
      list.classList.remove('hidden');
      activeIdx = -1;
      return;
    }
    activeIdx = 0;
    list.innerHTML = currentMatches.map((c, idx) => `
      <div class="ac-item ${idx === 0 ? 'active' : ''}" data-idx="${idx}">
        <span><span class="ac-code">${escapeHtml(c.codice)}</span>${escapeHtml(c.nome)}</span>
        <span class="nat-badge nat-${c.nat}">${c.nat} · ${c.sez}</span>
      </div>
    `).join('');
    list.classList.remove('hidden');

    list.querySelectorAll('.ac-item[data-idx]').forEach(el => {
      const handler = (e) => {
        e.preventDefault();
        pick(Number(el.dataset.idx));
      };
      el.addEventListener('pointerdown', handler);
      el.addEventListener('mousedown', handler);
    });
  }

  function pick(idx) {
    const c = currentMatches[idx];
    if (!c) return;
    inp.value = c.nome;
    refreshBadge(c.nome);
    list.classList.add('hidden');
  }

  inp.addEventListener('focus', () => renderList(inp.value));
  inp.addEventListener('input', () => { refreshBadge(inp.value); renderList(inp.value); });
  inp.addEventListener('blur', () => setTimeout(() => list.classList.add('hidden'), 180));
  inp.addEventListener('keydown', (e) => {
    if (list.classList.contains('hidden')) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault(); activeIdx = Math.min(currentMatches.length - 1, activeIdx + 1); highlight();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault(); activeIdx = Math.max(0, activeIdx - 1); highlight();
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault(); pick(activeIdx);
    } else if (e.key === 'Escape') {
      list.classList.add('hidden');
    }
  });

  function highlight() {
    list.querySelectorAll('.ac-item[data-idx]').forEach((el, i) => {
      el.classList.toggle('active', i === activeIdx);
      if (i === activeIdx) el.scrollIntoView({ block: 'nearest' });
    });
  }
}

function removePnRow(btn) {
  if (document.querySelectorAll('.pn-row').length <= 2) return;
  btn.closest('.pn-row').remove();
  updateBalance();
}

function readPnRows() {
  return Array.from(document.querySelectorAll('.pn-row')).map(r => ({
    conto: (r.querySelector('.pn-conto').value || '').trim(),
    dare: parseImportoIt(r.querySelector('.pn-dare').value),
    avere: parseImportoIt(r.querySelector('.pn-avere').value)
  }));
}

function updateBalance() {
  const righe = readPnRows();
  const totD = +(righe.reduce((s, r) => s + r.dare, 0)).toFixed(2);
  const totA = +(righe.reduce((s, r) => s + r.avere, 0)).toFixed(2);
  const diff = +(totD - totA).toFixed(2);

  document.getElementById('tot-dare').textContent = fmtEur(totD);
  document.getElementById('tot-avere').textContent = fmtEur(totA);

  const st = document.getElementById('balance-status');
  const btnAsk = document.getElementById('btn-ask-unbalanced');

  if (totD === 0 && totA === 0) {
    st.className = 'pill'; st.textContent = 'Inserisci gli importi';
    btnAsk.classList.add('hidden');
  } else if (Math.abs(diff) < 0.01) {
    st.className = 'pill pill-ok'; st.textContent = '⚖️ In pareggio! Pronta';
    btnAsk.classList.add('hidden');
  } else {
    st.className = 'pill pill-err';
    st.textContent = `⚠️ Sbilancio ${fmtEur(Math.abs(diff))} (manca in ${diff > 0 ? 'AVERE' : 'DARE'})`;
    btnAsk.classList.remove('hidden');
  }
}

function loadScenario(idx) {
  const sc = SCENARIOS[idx];
  if (!sc) return;
  document.getElementById('pn-data').value = sc.data;
  document.getElementById('pn-causale').value = sc.causale || 'VR';
  document.getElementById('pn-desc').value = sc.desc;
  document.getElementById('pn-doc').value = sc.doc;
  const box = document.getElementById('pn-rows');
  box.innerHTML = '';
  sc.righe.forEach(r => addPnRow(r));
  showPnFeedback('Scenario caricato! Verifica causale, conti e bilancia, poi registra.', 'info');
}
function applyPendingLabEntry() {
  try {
    const raw = localStorage.getItem('contascuola_pending_spa_entry');
    if (!raw) return;
    localStorage.removeItem('contascuola_pending_spa_entry');
    const payload = JSON.parse(raw);
    if (!payload || !Array.isArray(payload.righe) || !payload.righe.length) return;

    const causaleEl = document.getElementById('pn-causale');
    const descEl = document.getElementById('pn-desc');
    const docEl = document.getElementById('pn-doc');
    const box = document.getElementById('pn-rows');

    if (causaleEl && payload.causale) causaleEl.value = payload.causale;
    if (descEl && payload.descrizione) descEl.value = payload.descrizione;
    if (docEl) docEl.value = 'Lab. Didattico';

    if (box) {
      box.innerHTML = '';
      payload.righe.forEach(r => {
        addPnRow({
          conto: r.conto || '',
          dare: r.dare > 0 ? r.dare : '',
          avere: r.avere > 0 ? r.avere : ''
        });
      });
    }
    updateBalance();
    showPnFeedback('📥 Scrittura importata dal laboratorio didattico! Verifica i conti e clicca "Registra in Prima Nota".', 'info');
  } catch (err) {
    console.warn('[ContaScuola] applyPendingLabEntry:', err);
  }
}
function showPnFeedback(msg, kind) {
  const el = document.getElementById('pn-feedback');
  el.classList.remove('hidden');
  el.textContent = msg;
  if (kind === 'ok') { el.style.background = 'var(--success-soft)'; el.style.color = 'var(--success)'; }
  else if (kind === 'err') { el.style.background = 'var(--error-soft)'; el.style.color = 'var(--error)'; }
  else { el.style.background = 'var(--primary-soft)'; el.style.color = 'var(--primary)'; }
}

async function savePrimaNota() {
  const az = getActiveAzienda();
  const data = document.getElementById('pn-data').value || '2026-03-18';
  const causale = document.getElementById('pn-causale').value || 'VR';
  const desc = (document.getElementById('pn-desc').value || '').trim();
  const doc = (document.getElementById('pn-doc').value || '').trim();
  const righe = readPnRows().filter(r => r.conto && (r.dare > 0 || r.avere > 0));
  const totD = +(righe.reduce((s, r) => s + r.dare, 0)).toFixed(2);
  const totA = +(righe.reduce((s, r) => s + r.avere, 0)).toFixed(2);

  if (!desc) return showPnFeedback('Inserisci la descrizione dell\'operazione.', 'err');
  if (righe.length < 2) return showPnFeedback('Servono almeno 2 righe con conto e importo.', 'err');
  if (Math.abs(totD - totA) >= 0.01) return showPnFeedback('La scrittura non quadra: Totale DARE deve uguagliare Totale AVERE.', 'err');

  const anagSel = document.getElementById('pn-anagrafica');
  let anagId = anagSel && anagSel.value ? Number(anagSel.value) : null;
  let anagObj = anagId && Array.isArray(state.anagrafiche)
    ? state.anagrafiche.find(a => Number(a.id) === anagId)
    : null;

  const pmsDocId = state.activePmsDocId;
  if (!anagObj && pmsDocId && typeof ensureAnagraficaForPmsDoc === 'function') {
    const pmsDocPre = (state.pmsDocumenti || []).find(d => Number(d.id) === Number(pmsDocId));
    const isRimPre = pmsDocPre && (String(pmsDocPre.tipo_documento || '').toLowerCase().includes('rimanenz') || String(pmsDocPre.reparto || '').toLowerCase().includes('31/12'));
    if (pmsDocPre && !isRimPre) {
      const ensured = await ensureAnagraficaForPmsDoc(pmsDocPre, az);
      if (ensured && ensured.anag) anagObj = ensured.anag;
    }
  }

  const op = {
    id: Date.now(),
    azienda_id: az.id,
    causale,
    data,
    desc,
    doc,
    anagrafica_id: anagObj ? anagObj.id : null,
    anagrafica_nome: anagObj ? anagObj.ragione_sociale : '',
    righe
  };
  state.operazioni.push(op);
  state.xp += pmsDocId ? 30 : 20;
  saveLocalState();
  await sbPushOperazione(op);

  if (pmsDocId) {
    const pmsDoc = state.pmsDocumenti.find(d => Number(d.id) === Number(pmsDocId));
    if (pmsDoc) {
      pmsDoc.contabilizzato = true;
      pmsDoc.operazione_id = op.id;
    }
    if (state.supabase.connected) {
      try {
        await apiDbPost({
          action: 'pms_mark_contabilizzato',
          codice_classe: state.classCode,
          codice_studente: state.studentCode,
          id: pmsDocId,
          operazione_id: op.id
        });
      } catch (err) {
        console.warn('[ContaScuola] pms_mark_contabilizzato:', err.message);
      }
    }
    annullaPmsDocAttivo();
  }

  document.getElementById('pn-desc').value = '';
  document.getElementById('pn-doc').value = '';
  if (anagSel) anagSel.value = '';
  initPrimaNotaRows();
  renderAll();
  const xpMsg = pmsDocId ? '+30 XP — Documento PMS contabilizzato!' : '+20 XP';
  showPnFeedback(state.supabase.connected ? `✅ Registrata in "${az.ragione_sociale}" e salvata sul Cloud (${xpMsg}).` : `✅ Registrata in "${az.ragione_sociale}" (${xpMsg}).`, 'ok');
}

// ============================================================================
// PONTE PMS ALBERGHIERO — CODA DOCUMENTI ATTIVI & PASSIVI
// ============================================================================
async function refreshPmsInbox() {
  if (!state.supabase.connected) {
    showPnFeedback('Connessione Cloud Supabase non attiva: verifica /api/db su Vercel.', 'err');
    return;
  }
  await syncFromSupabase();
  showPnFeedback('🔄 Coda documenti dal PMS aggiornata.', 'info');
}

function renderPmsInbox() {
  const listEl = document.getElementById('pms-inbox-list');
  const badgeEl = document.getElementById('pms-inbox-badge');
  if (!listEl || !badgeEl) return;

  const pendenti = (state.pmsDocumenti || []).filter(d => !d.contabilizzato);
  const chiusi = (state.pmsDocumenti || []).filter(d => d.contabilizzato).slice(0, 3);

  badgeEl.textContent = pendenti.length === 1 ? '1 in attesa' : `${pendenti.length} in attesa`;
  badgeEl.className = pendenti.length > 0 ? 'pill pill-primary' : 'pill';

  if (pendenti.length === 0 && chiusi.length === 0) {
    listEl.innerHTML = `<div style="color:var(--muted);">Nessun documento in attesa dal PMS per <strong class="mono">${escapeHtml(state.classCode)} / ${escapeHtml(state.studentCode)}</strong>. Quando il Front Desk emette una fattura o Economato/Cucina inviano una richiesta di acquisto, apparirà qui.</div>`;
    return;
  }

  const htmlPendenti = pendenti.map(d => {
    const isAttivo = d.direzione === 'ATTIVO';
    const tagStyle = isAttivo
      ? 'background:var(--success-soft);color:var(--success);'
      : 'background:var(--error-soft);color:var(--error);';
    const art15 = Number(d.escluso_art15) > 0 ? ` • Art.15: <strong>${fmtEur(d.escluso_art15)}</strong>` : '';
    const resortPill = d.nome_resort ? `<span class="pill pill-primary">🏨 ${escapeHtml(d.nome_resort)}</span>` : '';
    return `
      <div style="padding:10px 12px;border-radius:10px;background:var(--surface-alt);border:1px solid var(--border);display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">
        <div style="min-width:220px;flex:1;">
          <div class="row-wrap" style="gap:6px;margin-bottom:3px;">
            <span class="pill" style="${tagStyle}font-weight:700;">${isAttivo ? '⬆️ VENDITA (ATTIVO)' : '⬇️ ACQUISTO (PASSIVO)'}</span>
            ${resortPill}
            <span class="pill">${escapeHtml(d.reparto)}</span>
            <span class="mono" style="font-weight:700;color:var(--text);">${escapeHtml(d.numero_documento)}</span>
            <span style="font-size:11.5px;color:var(--muted);">${escapeHtml(d.data_documento)}</span>
          </div>
          <div style="color:var(--text);font-weight:600;">${escapeHtml(d.controparte)} — ${escapeHtml(d.descrizione)}</div>
          <div style="font-size:11.5px;color:var(--muted);margin-top:2px;" class="tabular-nums">
            Imponibile: <strong>${fmtEur(d.imponibile)}</strong> • IVA ${Number(d.aliquota_iva)}%: <strong>${fmtEur(d.iva)}</strong>${art15} • Totale: <strong style="color:var(--primary);">${fmtEur(d.totale_documento)}</strong>
          </div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="caricaPmsDocInPrimaNota(${Number(d.id)})">📥 Contabilizza</button>
      </div>
    `;
  }).join('');

  const htmlChiusi = chiusi.length ? `
    <div style="font-size:11.5px;color:var(--muted);padding-top:4px;border-top:1px dashed var(--border);">
      Ultimi contabilizzati: ${chiusi.map(c => `<span class="mono">${escapeHtml(c.numero_documento)} ✓</span>`).join(' · ')}
    </div>
  ` : '';

  listEl.innerHTML = (htmlPendenti || '<div style="color:var(--success);font-weight:600;">✓ Tutti i documenti ricevuti dal PMS risultano contabilizzati!</div>') + htmlChiusi;
}

async function ensureAziendaForPmsDoc(d) {
  const nomeResort = String(d.nome_resort || '').trim();
  if (!nomeResort) return { az: getActiveAzienda(), nota: '' };

  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const targetNorm = norm(nomeResort);
  const trovata = state.aziende.find(a => {
    const an = norm(a.ragione_sociale);
    return an === targetNorm || (targetNorm.length >= 3 && (an.includes(targetNorm) || targetNorm.includes(an)));
  });

  if (trovata) {
    if (Number(state.activeAziendaId) !== Number(trovata.id)) {
      switchAzienda(trovata.id);
      return { az: trovata, nota: `Selezionata automaticamente l'azienda "${trovata.ragione_sociale}".` };
    }
    return { az: trovata, nota: '' };
  }

  const azAttiva = getActiveAzienda();
  const repLow = String(d.reparto || '').toLowerCase();
  const isExternalMarket = repLow.includes('simulamarket') || repLow.includes('bancascuola') || repLow.includes('corrispettivi');
  const lowerNome = nomeResort.toLowerCase();
  const hasLegalForm = /\b(s\.r\.l\.|s\.p\.a\.|s\.n\.c\.|s\.a\.s\.|s\.l\.|ltd|gmbh|s\.s\.)\b/i.test(nomeResort);
  const isNonHotel = /\b(az\.|agricol|frantoio|forno|caseificio|cantina|travel|ncc|gourmet|agriturismo|tenuta|masseria|resort|hotel)\b/i.test(lowerNome);
  const nomeProposto = (isExternalMarket || isNonHotel)
    ? (hasLegalForm ? nomeResort : nomeResort)
    : `Resort ${nomeResort} S.r.l.`;

  const crea = confirm(
    `Questo documento arriva da "${nomeResort}", ma in ContaScuola è selezionata "${azAttiva.ragione_sociale}".\n\n` +
    `Vuoi creare e selezionare automaticamente l'azienda "${nomeProposto}" così da tenere separata la sua contabilità?\n\n` +
    `[OK] = Crea e seleziona "${nomeProposto}"\n[Annulla] = Registra comunque in "${azAttiva.ragione_sociale}"`
  );

  if (crea) {
    const nuovaAz = {
      id: Date.now(),
      ragione_sociale: nomeProposto,
      forma_giuridica: 'S.r.l.',
      periodicita_iva: 'mensile',
      credito_iva_iniziale: 0
    };
    state.aziende.push(nuovaAz);
    state.activeAziendaId = nuovaAz.id;
    saveLocalState();
    await sbUpsertAzienda(nuovaAz);
    renderAll();
    return { az: nuovaAz, nota: `Creata e selezionata automaticamente l'azienda "${nuovaAz.ragione_sociale}".` };
  }
  return { az: azAttiva, nota: '' };
}

async function caricaPmsDocInPrimaNota(docId) {
  const d = (state.pmsDocumenti || []).find(x => Number(x.id) === Number(docId));
  if (!d) return;

  const { az, nota } = await ensureAziendaForPmsDoc(d);
  const rep = String(d.reparto || '').toLowerCase();
  const tipoLow = String(d.tipo_documento || '').toLowerCase();
  const descLow = String(d.descrizione || '').toLowerCase();
  const azLow = String(az.ragione_sociale || d.nome_resort || '').toLowerCase();

  const isRimanenze = tipoLow.includes('rimanenz') || rep.includes('31/12');
  const isBanca = rep.includes('bancascuola') || tipoLow.startsWith('banca:');
  const isCorrispettivi = rep.includes('corrispettivi');
  const isSimulaMarket = rep.includes('simulamarket');
  const isNotaCredito = tipoLow.includes('nota di credito');
  const isProduttore = /\b(agricol|frantoio|forno|caseificio|cantina|radici|masseria)\b/i.test(azLow);
  const isHotel = /\b(hotel|resort|vivosa|agriturismo|tenuta)\b/i.test(azLow);
  const isServizio = /\b(transfer|ncc|noleggio|consulenza|esperienz|servizi|marketing|meeting|soggiorno|menu|pacchetto)\b/i.test(descLow);

  // Crea o collega automaticamente il Cliente / Fornitore nei Partitari (solo per documenti commerciali, non per inventario interno o banca commissioni)
  let linkedAnag = null;
  let anagNota = '';
  const anagSel = document.getElementById('pn-anagrafica');
  const skipAnag = isRimanenze || isCorrispettivi || (isBanca && (tipoLow.includes('commissione') || tipoLow.includes('versamento') || tipoLow.includes('apertura')));
  if (!skipAnag && typeof ensureAnagraficaForPmsDoc === 'function') {
    const resAnag = await ensureAnagraficaForPmsDoc(d, az);
    linkedAnag = resAnag && resAnag.anag ? resAnag.anag : null;
    if (linkedAnag) {
      if (typeof renderPnAnagraficaDropdown === 'function') renderPnAnagraficaDropdown();
      if (anagSel) anagSel.value = String(linkedAnag.id);
      const tipoLbl = linkedAnag.tipo === 'fornitore' ? 'Fornitore' : 'Cliente';
      anagNota = resAnag.created
        ? `Creata e collegata automaticamente l'anagrafica ${tipoLbl} "${linkedAnag.ragione_sociale}" (${linkedAnag.codice}) per la partita aperta.`
        : `Collegata l'anagrafica ${tipoLbl} "${linkedAnag.ragione_sociale}" (${linkedAnag.codice}).`;
    }
  } else if (skipAnag && anagSel) {
    anagSel.value = '';
  }

  state.activePmsDocId = Number(d.id);
  const isAttivo = d.direzione === 'ATTIVO';

  document.getElementById('pn-data').value = (d.data_documento || '').slice(0, 10) || (isRimanenze ? `${state.activeAnno || '2026'}-12-31` : new Date().toISOString().slice(0, 10));

  let causale = 'VR';
  if (isRimanenze) causale = 'AS';
  else if (isBanca) causale = isAttivo ? 'IN' : 'PG';
  else if (isCorrispettivi) causale = 'FV';
  else if (isSimulaMarket) causale = isAttivo ? 'FV' : (isServizio ? 'SR' : (isHotel ? 'HA' : 'FA'));
  else causale = isAttivo ? 'HV' : (rep.includes('cucina') ? 'HA' : 'SR');

  document.getElementById('pn-causale').value = causale;
  document.getElementById('pn-desc').value = isRimanenze
    ? `Assestamento 31/12 — Rimanenze finali magazzino ${d.nome_resort || az.ragione_sociale} (${d.descrizione})`
    : isBanca
      ? `${d.tipo_documento} ${d.numero_documento} — ${d.controparte} (${d.descrizione})`
      : isCorrispettivi
        ? `Corrispettivi B2C ${d.numero_documento} (${d.descrizione})`
        : (isAttivo
          ? `Emessa ${d.tipo_documento} ${d.numero_documento} a ${d.controparte} (${d.descrizione})`
          : `Ricevuta ${d.tipo_documento} ${d.numero_documento} da ${d.controparte} (${d.reparto}: ${d.descrizione})`);
  document.getElementById('pn-doc').value = d.numero_documento;

  // Pre-imposta i conti tipici coerenti SENZA importi (così lo studente compone lui Dare/Avere!)
  const box = document.getElementById('pn-rows');
  box.innerHTML = '';
  if (isRimanenze) {
    addPnRow({ conto: 'Derrate alimentari e materiali di consumo' });
    addPnRow({ conto: 'Derrate e materiali c/rimanenze finali' });
  } else if (isBanca) {
    if (tipoLow.includes('commissione')) {
      addPnRow({ conto: 'Commissioni bancarie' });
      addPnRow({ conto: 'Banca X c/c' });
    } else if (tipoLow.includes('versamento')) {
      addPnRow({ conto: 'Banca X c/c' });
      addPnRow({ conto: 'Denaro in cassa' });
    } else if (isAttivo) {
      addPnRow({ conto: 'Banca X c/c' });
      addPnRow({ conto: 'Crediti v/clienti' });
    } else {
      addPnRow({ conto: 'Debiti v/fornitori' });
      addPnRow({ conto: 'Banca X c/c' });
    }
  } else if (isCorrispettivi) {
    addPnRow({ conto: descLow.includes('carta_pos') || descLow.includes('pos') ? 'Banca X c/c' : 'Denaro in cassa' });
    addPnRow({ conto: isProduttore ? 'Prodotti finiti c/vendite' : 'Merci c/vendite' });
    if (Number(d.iva) > 0 || Number(d.aliquota_iva) > 0) addPnRow({ conto: 'IVA ns/debito' });
  } else if (isSimulaMarket) {
    if (isAttivo) {
      addPnRow({ conto: 'Crediti v/clienti' });
      const contoRicavo = isNotaCredito
        ? 'Merci c/vendite'
        : (isHotel && isServizio ? 'Ricavi prestazioni alberghiere (Alloggio)' : (isProduttore ? 'Prodotti finiti c/vendite' : 'Merci c/vendite'));
      addPnRow({ conto: contoRicavo });
      if (Number(d.iva) > 0 || Number(d.aliquota_iva) > 0) addPnRow({ conto: 'IVA ns/debito' });
    } else {
      const contoAcq = isServizio
        ? 'Costi per servizi'
        : (isHotel ? 'Derrate alimentari e bevande c/acquisti' : 'Merci c/acquisti');
      addPnRow({ conto: contoAcq });
      if (Number(d.iva) > 0 || Number(d.aliquota_iva) > 0) addPnRow({ conto: 'IVA ns/credito' });
      addPnRow({ conto: 'Debiti v/fornitori' });
    }
  } else if (isAttivo) {
    addPnRow({ conto: 'Crediti v/clienti' });
    addPnRow({ conto: 'Ricavi prestazioni alberghiere (Alloggio)' });
    addPnRow({ conto: 'IVA ns/debito' });
    if (Number(d.escluso_art15) > 0) {
      addPnRow({ conto: 'Debiti v/Comune per imposta di soggiorno' });
    }
  } else {
    let contoCosto = 'Costi per servizi';
    if (rep.includes('cucina') || rep.includes('f&b') || rep.includes('bar')) contoCosto = 'Derrate alimentari e bevande c/acquisti';
    else if (rep.includes('house')) contoCosto = 'Costi lavanderia e noleggio biancheria';
    else if (rep.includes('spa')) contoCosto = 'Materiali di consumo alberghiero e Spa';
    else if (rep.includes('ota') || descLow.includes('booking')) contoCosto = 'Provvigioni passive OTA (Booking/Expedia)';
    addPnRow({ conto: contoCosto });
    if (Number(d.iva) > 0 || Number(d.aliquota_iva) > 0) addPnRow({ conto: 'IVA ns/credito' });
    addPnRow({ conto: 'Debiti v/fornitori' });
  }
  updateBalance();

  const banner = document.getElementById('pms-active-doc-banner');
  const sourceLbl = isBanca ? 'da BancaScuola' : isCorrispettivi ? 'da Corrispettivi RT' : isSimulaMarket ? 'da Salento SimulaMarket' : 'dal PMS';
  const art15Txt = Number(d.escluso_art15) > 0 ? ` | <strong>Imposta di Soggiorno (Art. 15):</strong> ${fmtEur(d.escluso_art15)}` : '';
  const anagTxt = linkedAnag ? ` • <strong>Partitario collegato:</strong> <span class="mono">${escapeHtml(linkedAnag.codice)}</span> ${escapeHtml(linkedAnag.ragione_sociale)}` : '';
  banner.innerHTML = isRimanenze
    ? `
      <div class="row-between" style="gap:8px;">
        <div>
          <strong>📦 Assestamento Rimanenze 31/12 dal PMS:</strong> <span class="mono">${escapeHtml(d.numero_documento)}</span> • <strong>Azienda:</strong> ${escapeHtml(az.ragione_sociale)}<br>
          <span style="font-size:12px;">${escapeHtml(d.descrizione)}</span><br>
          <span class="tabular-nums"><strong>Valore Inventario Valido (OIC 13 — Art. 2426 c.c.):</strong> ${fmtEur(d.totale_documento)} (fuori campo IVA)</span>
        </div>
        <button class="btn btn-sm" onclick="annullaPmsDocAttivo()">✕ Scollega</button>
      </div>
    `
    : `
      <div class="row-between" style="gap:8px;">
        <div>
          <strong>📌 Stai contabilizzando ${sourceLbl}:</strong> <span class="mono">${escapeHtml(d.numero_documento)}</span> (${escapeHtml(d.reparto)} — ${escapeHtml(d.controparte)}) • <strong>Azienda:</strong> ${escapeHtml(az.ragione_sociale)}${anagTxt}<br>
          <span class="tabular-nums"><strong>Imponibile:</strong> ${fmtEur(d.imponibile)} | <strong>IVA ${Number(d.aliquota_iva)}%:</strong> ${fmtEur(d.iva)}${art15Txt} | <strong>Totale documento:</strong> ${fmtEur(d.totale_documento)}</span>
        </div>
        <button class="btn btn-sm" onclick="annullaPmsDocAttivo()">✕ Scollega</button>
      </div>
    `;
  banner.classList.remove('hidden');
  showPnFeedback((nota ? nota + ' ' : '') + (anagNota ? anagNota + ' ' : '') + (isRimanenze ? 'Inserisci il valore delle rimanenze finali in DARE (Attivo Circolante) e AVERE (Rettifica Costi B.11), poi clicca "Registra in Prima Nota".' : 'Inserisci correttamente gli importi in DARE e AVERE (puoi variare qualsiasi conto se necessario), poi clicca "Registra in Prima Nota".'), 'info');
}

function annullaPmsDocAttivo() {
  state.activePmsDocId = null;
  const banner = document.getElementById('pms-active-doc-banner');
  if (banner) {
    banner.classList.add('hidden');
    banner.innerHTML = '';
  }
}

// ============================================================================
// PIANO DEI CONTI MULTI-FORMA GIURIDICA (S.N.C. · S.R.L. · S.P.A.) & PERSONALIZZAZIONE
// ============================================================================
function setContiFormaFilter(filtro) {
  state.contiFormaFilter = filtro || 'ATTIVA';
  renderPianoContiView();
}

function formatFormaBadge(c) {
  if (!Array.isArray(c.forme) || !c.forme.length || c.forme.includes('TUTTE')) {
    return '<span class="pill">Comune</span>';
  }
  return c.forme.map(f => `<span class="pill pill-primary">${escapeHtml(f)}</span>`).join(' ');
}

function renderPianoContiView() {
  const az = getActiveAzienda();
  const activeForma = az.forma_giuridica || 'S.r.l.';
  const filtro = state.contiFormaFilter || 'ATTIVA';
  const q = (document.getElementById('conti-search')?.value || '').trim().toLowerCase();

  // Aggiorna label pulsante "Azienda attiva" e stile pillole filtro
  const btnAttiva = document.getElementById('cf-ATTIVA');
  if (btnAttiva) btnAttiva.textContent = `🏢 Attiva: ${activeForma}`;

  ['ATTIVA', 'TUTTE', 'S.n.c.', 'S.r.l.', 'S.p.A.', 'Ditta individuale', 'TURISMO', 'CUSTOM'].forEach(key => {
    const b = document.getElementById('cf-' + key);
    if (b) b.className = (filtro === key) ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  });

  // Mostra box personalizzazione rapida Soci S.n.c. quando utile
  const sncBox = document.getElementById('conti-snc-soci-box');
  if (sncBox) {
    const showSnc = filtro === 'S.n.c.' || (filtro === 'ATTIVA' && (activeForma === 'S.n.c.' || activeForma === 'S.a.s.'));
    sncBox.classList.toggle('hidden', !showSnc);
  }

  const matcher = typeof window.contoMatchesForma === 'function' ? window.contoMatchesForma : () => true;

  const filtered = state.conti.filter(c => {
    let okForma = true;
    if (filtro === 'ATTIVA') {
      okForma = matcher(c, activeForma);
    } else if (filtro === 'TURISMO') {
      okForma = (c.gruppo || '').toLowerCase().includes('turismo') || (c.gruppo || '').toLowerCase().includes('hotel');
    } else if (filtro === 'CUSTOM') {
      okForma = Boolean(c.custom || c.modified);
    } else if (filtro !== 'TUTTE') {
      okForma = Array.isArray(c.forme) && c.forme.includes(filtro);
    }
    if (!okForma) return false;
    return !q || c.codice.toLowerCase().includes(q) || c.nome.toLowerCase().includes(q) || (c.gruppo || '').toLowerCase().includes(q);
  });

  const sub = document.getElementById('conti-count-subtitle');
  if (sub) {
    sub.textContent = `${filtered.length} conti mostrati (su ${state.conti.length} totali) • Azienda attiva: ${az.ragione_sociale} (${activeForma}). Puoi rinominare o aggiungere qualsiasi conto.`;
  }

  document.getElementById('conti-tbody').innerHTML = filtered.map(c => {
    const idx = state.conti.indexOf(c);
    const modTag = c.custom ? ' <span class="pill" style="font-size:10px;">Nuovo</span>' : (c.modified ? ' <span class="pill" style="font-size:10px;">Modificato</span>' : '');
    return `
      <tr>
        <td class="mono">${escapeHtml(c.codice)}</td>
        <td><strong>${escapeHtml(c.nome)}</strong>${modTag}</td>
        <td>${formatFormaBadge(c)}</td>
        <td style="color:var(--muted);">${escapeHtml(c.gruppo || 'Personalizzato')}</td>
        <td><span class="nat-badge nat-${c.nat}">${c.nat} · ${c.sez}</span></td>
        <td style="text-align:right;white-space:nowrap;">
          <button class="btn btn-sm" style="padding:3px 7px;font-size:11px;" onclick="iniziaModificaConto(${idx})" title="Modifica codice, nome o forma">✏️</button>
          ${c.custom ? `<button class="btn btn-sm" style="padding:3px 7px;font-size:11px;margin-left:4px;" onclick="eliminaCustomConto(${idx})" title="Elimina conto personalizzato">🗑️</button>` : ''}
        </td>
      </tr>
    `;
  }).join('');
}

function iniziaModificaConto(idx) {
  const c = state.conti[idx];
  if (!c) return;
  document.getElementById('edit-conto-orig-nome').value = c.nome;
  document.getElementById('new-conto-codice').value = c.codice;
  document.getElementById('new-conto-nome').value = c.nome;
  document.getElementById('new-conto-nat').value = `${c.nat}|${c.sez}`;
  document.getElementById('new-conto-gruppo').value = c.gruppo || '';
  const selForma = document.getElementById('new-conto-forma');
  if (selForma) {
    if (!Array.isArray(c.forme) || !c.forme.length || c.forme.includes('TUTTE')) selForma.value = 'TUTTE';
    else if (c.forme.includes('S.n.c.')) selForma.value = 'S.n.c.';
    else if (c.forme.includes('S.r.l.')) selForma.value = 'S.r.l.';
    else if (c.forme.includes('S.p.A.')) selForma.value = 'S.p.A.';
    else if (c.forme.includes('Ditta individuale')) selForma.value = 'Ditta individuale';
    else selForma.value = 'TUTTE';
  }
  document.getElementById('conto-form-title').textContent = `✏️ Modifica conto: "${c.nome}"`;
  document.getElementById('btn-save-conto').textContent = '💾 Salva Modifica';
  document.getElementById('btn-cancel-edit-conto').classList.remove('hidden');
  document.getElementById('new-conto-nome').focus();
}

function annullaModificaConto() {
  document.getElementById('edit-conto-orig-nome').value = '';
  document.getElementById('new-conto-codice').value = '';
  document.getElementById('new-conto-nome').value = '';
  document.getElementById('new-conto-gruppo').value = '';
  const selForma = document.getElementById('new-conto-forma');
  if (selForma) selForma.value = 'TUTTE';
  document.getElementById('conto-form-title').textContent = '➕ Aggiungi o personalizza un conto (salvato in locale e su Supabase)';
  document.getElementById('btn-save-conto').textContent = '+ Aggiungi Conto';
  document.getElementById('btn-cancel-edit-conto').classList.add('hidden');
}

async function addCustomConto() {
  const editOrig = (document.getElementById('edit-conto-orig-nome')?.value || '').trim();
  const codice = (document.getElementById('new-conto-codice').value || '').trim() || '99.01';
  const nome = (document.getElementById('new-conto-nome').value || '').trim();
  const [nat, sez] = (document.getElementById('new-conto-nat').value || 'COSTO|D').split('|');
  const formaSel = document.getElementById('new-conto-forma')?.value || 'TUTTE';
  const gruppoIn = (document.getElementById('new-conto-gruppo')?.value || '').trim();

  if (!nome) return alert('Inserisci il nome del conto.');

  let formeArr;
  if (formaSel === 'S.n.c.') formeArr = ['S.n.c.', 'S.a.s.'];
  else if (formaSel !== 'TUTTE') formeArr = [formaSel];

  if (editOrig) {
    const target = state.conti.find(c => c.nome === editOrig);
    if (!target) return annullaModificaConto();
    const dup = state.conti.find(c => c !== target && c.nome.toLowerCase() === nome.toLowerCase());
    if (dup) return alert('Esiste già un altro conto con questo nome.');
    target.codice = codice;
    target.nome = nome;
    target.nat = nat;
    target.sez = sez;
    target.gruppo = gruppoIn || target.gruppo || (formaSel !== 'TUTTE' ? `${formaSel} · Personalizzato` : 'Personalizzato');
    target.forme = formeArr;
    if (!target.custom) target.modified = true;
    state.conti.sort((a, b) => String(a.codice).localeCompare(String(b.codice)));
    saveLocalState();
    await sbUpdateConto(editOrig, target);
    annullaModificaConto();
    renderPianoContiView();
    return;
  }

  if (state.conti.some(c => c.nome.toLowerCase() === nome.toLowerCase())) {
    return alert('Questo conto esiste già nel Piano dei Conti.');
  }
  const c = {
    codice,
    nome,
    nat,
    sez,
    gruppo: gruppoIn || (formaSel !== 'TUTTE' ? `${formaSel} · Personalizzato` : 'Personalizzato'),
    forme: formeArr,
    custom: true
  };
  state.conti.push(c);
  state.conti.sort((a, b) => String(a.codice).localeCompare(String(b.codice)));
  saveLocalState();
  await sbPushConto(c);
  annullaModificaConto();
  renderPianoContiView();
}

async function eliminaCustomConto(idx) {
  const c = state.conti[idx];
  if (!c || !c.custom) return;
  if (!confirm(`Eliminare il conto personalizzato "${c.nome}"?`)) return;
  state.conti.splice(idx, 1);
  saveLocalState();
  await sbDeleteConto(c.nome);
  renderPianoContiView();
}

function ripristinaPianoContiDefault() {
  if (!confirm('Vuoi ripristinare i nomi originali dei conti standard? I tuoi conti personalizzati aggiunti resteranno intatti.')) return;
  const customOnly = state.conti.filter(c => c.custom);
  state.conti = [
    ...(window.PIANO_CONTI_ITE || []).map(c => ({ ...c, origNome: c.nome })),
    ...customOnly
  ];
  state.conti.sort((a, b) => String(a.codice).localeCompare(String(b.codice)));
  saveLocalState();
  annullaModificaConto();
  renderPianoContiView();
}

async function applicaNomiSociSnc() {
  const sA = (document.getElementById('snc-socio-a')?.value || '').trim();
  const sB = (document.getElementById('snc-socio-b')?.value || '').trim();
  const sC = (document.getElementById('snc-socio-c')?.value || '').trim();
  if (!sA && !sB && !sC) {
    return alert('Inserisci almeno il cognome/nome di un socio (es. Rossi, Bianchi, Verdi).');
  }

  const rinominaByCodice = async (codice, nuovoNome) => {
    const target = state.conti.find(c => c.codice === codice);
    if (!target) return;
    const oldNome = target.nome;
    target.nome = nuovoNome;
    target.modified = true;
    await sbUpdateConto(oldNome, target);
  };

  if (sA) {
    await rinominaByCodice('05.10', `Socio ${sA} c/conferimenti`);
    await rinominaByCodice('14.20', `Socio ${sA} c/utili`);
  }
  if (sB) {
    await rinominaByCodice('05.11', `Socio ${sB} c/conferimenti`);
    await rinominaByCodice('14.21', `Socio ${sB} c/utili`);
  }
  if (sC) {
    const nuovi = [
      { codice: '05.13', nome: `Socio ${sC} c/conferimenti`, nat: 'ATTIVO', sez: 'D', gruppo: 'S.n.c. · Costituzione', forme: ['S.n.c.', 'S.a.s.'], custom: true },
      { codice: '14.24', nome: `Socio ${sC} c/utili`, nat: 'PASSIVO', sez: 'A', gruppo: 'S.n.c. · Riparto Utili', forme: ['S.n.c.', 'S.a.s.'], custom: true }
    ];
    for (const nc of nuovi) {
      if (!state.conti.some(x => x.nome.toLowerCase() === nc.nome.toLowerCase())) {
        state.conti.push(nc);
        await sbPushConto(nc);
      }
    }
  }

  state.conti.sort((a, b) => String(a.codice).localeCompare(String(b.codice)));
  saveLocalState();
  ['snc-socio-a', 'snc-socio-b', 'snc-socio-c'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  renderPianoContiView();
  alert('✓ Conti dei soci S.n.c. personalizzati e pronti in Prima Nota!');
}

// ============================================================================
// MASTRINI T-ACCOUNT, GIORNALE & SITUAZIONE CONTABILE (STAMPABILE A4)
// ============================================================================
function setMastroSub(sub) {
  state.mastroSub = sub;
  document.getElementById('mastro-taccount-grid').classList.toggle('hidden', sub !== 'taccount');
  document.getElementById('mastro-giornale-box').classList.toggle('hidden', sub !== 'giornale');
  document.getElementById('mastro-situazione-box').classList.toggle('hidden', sub !== 'situazione');
  document.getElementById('sub-taccount').className   = sub === 'taccount'   ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  document.getElementById('sub-giornale').className   = sub === 'giornale'   ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  document.getElementById('sub-situazione').className = sub === 'situazione' ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  if (sub === 'situazione') renderSituazioneContabile();
}

function computeMastrini(opts = {}) {
  const map = {};
  getActiveOps(opts).forEach(op => {
    op.righe.forEach(r => {
      if (!map[r.conto]) map[r.conto] = { conto: r.conto, dare: [], avere: [], totD: 0, totA: 0 };
      if (r.dare > 0) { map[r.conto].dare.push({ data: op.data, val: r.dare }); map[r.conto].totD = +(map[r.conto].totD + r.dare).toFixed(2); }
      if (r.avere > 0) { map[r.conto].avere.push({ data: op.data, val: r.avere }); map[r.conto].totA = +(map[r.conto].totA + r.avere).toFixed(2); }
    });
  });
  return Object.values(map).sort((a, b) => getContoMeta(a.conto).codice.localeCompare(getContoMeta(b.conto).codice));
}

function renderMastriniAndGiornale() {
  const mastrini = computeMastrini();
  const grid = document.getElementById('mastro-taccount-grid');
  if (!mastrini.length) {
    grid.innerHTML = '<div class="card" style="grid-column:1/-1;color:var(--muted);">Nessun movimento registrato per questa azienda. Registra la prima scrittura in Prima Nota!</div>';
  } else {
    grid.innerHTML = mastrini.map(m => {
      const meta = getContoMeta(m.conto);
      const saldo = +(m.totD - m.totA).toFixed(2);
      const saldoTxt = Math.abs(saldo) < 0.01 ? '€ 0,00 (Chiuso)' : (saldo > 0 ? `Saldo D ${fmtEur(saldo)}` : `Saldo A ${fmtEur(Math.abs(saldo))}`);
      const dRows = m.dare.map(x => `<div class="row-between" style="font-size:12px;"><span style="color:var(--muted);">${x.data.slice(5)}</span><span class="tabular-nums">${fmtEur(x.val)}</span></div>`).join('') || '<div style="font-size:12px;color:var(--muted);">—</div>';
      const aRows = m.avere.map(x => `<div class="row-between" style="font-size:12px;"><span style="color:var(--muted);">${x.data.slice(5)}</span><span class="tabular-nums">${fmtEur(x.val)}</span></div>`).join('') || '<div style="font-size:12px;color:var(--muted);">—</div>';
      return `
        <div class="card" style="padding:14px;">
          <div class="row-between">
            <strong style="font-size:13px;">${escapeHtml(m.conto)}</strong>
            <span class="nat-badge nat-${meta.nat}">${meta.nat} · ${meta.sez}</span>
          </div>
          <div class="t-grid">
            <div class="t-col-l"><div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:4px;">DARE</div>${dRows}</div>
            <div class="t-col-r"><div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:4px;">AVERE</div>${aRows}</div>
          </div>
          <div class="row-between" style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border);font-size:12px;">
            <span style="color:var(--muted);">Cod. ${escapeHtml(meta.codice)} • Sez. ${meta.sez}</span>
            <strong class="tabular-nums" style="color:var(--primary);">${saldoTxt}</strong>
          </div>
        </div>
      `;
    }).join('');
  }

  const ops = getActiveOps();
  document.getElementById('giornale-tbody').innerHTML = ops.length
    ? ops.flatMap(op => op.righe.map((r, i) => `
      <tr>
        <td>${i === 0 ? escapeHtml(op.data) : ''}</td>
        <td>${i === 0 ? `<span class="pill mono">${escapeHtml(op.causale || 'VR')}</span>` : ''}</td>
        <td><strong>${escapeHtml(r.conto)}</strong></td>
        <td style="color:var(--muted);">${i === 0 ? escapeHtml(op.desc) : ''}</td>
        <td class="num">${r.dare > 0 ? fmtEur(r.dare) : ''}</td>
        <td class="num">${r.avere > 0 ? fmtEur(r.avere) : ''}</td>
      </tr>
    `)).join('')
    : '<tr><td colspan="6" style="color:var(--muted);">Nessuna scrittura registrata per questa azienda.</td></tr>';

  renderSituazioneContabile();
}

function renderSituazioneContabile() {
  const az = getActiveAzienda();
  const hasClosing = getActiveOps().some(o => ['CE', 'CH'].includes(String(o.causale || '').toUpperCase()));
  const mastrini = computeMastrini({ excludeClosing: true });
  const oggi = new Date().toLocaleDateString('it-IT');
  const annoLbl = state.activeAnno === 'TUTTI' ? 'Tutti gli anni' : `Esercizio ${state.activeAnno}`;

  document.getElementById('sit-title').textContent = `Situazione Contabile — ${az.ragione_sociale} (${annoLbl})`;
  document.getElementById('sit-meta').textContent =
    `${az.forma_giuridica} • Regime IVA ${az.periodicita_iva} • Classe ${state.classCode} (${state.studentCode}) • Elaborata il ${oggi}${hasClosing ? ' • Saldi ante-chiusura al 31/12' : ''}`;

  let sumTotD = 0, sumTotA = 0, sumEccD = 0, sumEccA = 0;
  let spAttivo = 0, spPassivo = 0, ceRicavi = 0, ceCosti = 0;

  const rowsHtml = mastrini.map(m => {
    const meta = getContoMeta(m.conto);
    const diff = +(m.totD - m.totA).toFixed(2);
    const eccD = diff > 0 ? diff : 0;
    const eccA = diff < 0 ? Math.abs(diff) : 0;

    sumTotD = +(sumTotD + m.totD).toFixed(2);
    sumTotA = +(sumTotA + m.totA).toFixed(2);
    sumEccD = +(sumEccD + eccD).toFixed(2);
    sumEccA = +(sumEccA + eccA).toFixed(2);

    if (meta.nat === 'COSTO') ceCosti = +(ceCosti + eccD - eccA).toFixed(2);
    else if (meta.nat === 'RICAVO') ceRicavi = +(ceRicavi + eccA - eccD).toFixed(2);
    else {
      spAttivo = +(spAttivo + eccD).toFixed(2);
      spPassivo = +(spPassivo + eccA).toFixed(2);
    }

    return `
      <tr>
        <td class="mono">${escapeHtml(meta.codice)}</td>
        <td><strong>${escapeHtml(m.conto)}</strong></td>
        <td><span class="nat-badge nat-${meta.nat}">${meta.nat}</span></td>
        <td class="num">${fmtEur(m.totD)}</td>
        <td class="num">${fmtEur(m.totA)}</td>
        <td class="num">${eccD > 0 ? fmtEur(eccD) : '—'}</td>
        <td class="num">${eccA > 0 ? fmtEur(eccA) : '—'}</td>
      </tr>
    `;
  }).join('');

  document.getElementById('sit-tbody').innerHTML = rowsHtml ||
    '<tr><td colspan="7" style="color:var(--muted);">Nessun conto movimentato per questa azienda.</td></tr>';

  document.getElementById('sit-tfoot').innerHTML = `
    <tr style="background:var(--surface-alt);font-weight:800;">
      <td colspan="3">TOTALI GENERALI DI VERIFICA</td>
      <td class="num">${fmtEur(sumTotD)}</td>
      <td class="num">${fmtEur(sumTotA)}</td>
      <td class="num">${fmtEur(sumEccD)}</td>
      <td class="num">${fmtEur(sumEccA)}</td>
    </tr>
  `;

  const quadra = Math.abs(sumTotD - sumTotA) < 0.01 && Math.abs(sumEccD - sumEccA) < 0.01;
  const qPill = document.getElementById('sit-quadratura-pill');
  if (qPill) {
    qPill.className = quadra ? 'pill pill-ok' : 'pill pill-err';
    qPill.textContent = quadra ? '⚖️ In quadratura' : '⚠️ Sbilancio rilevato';
  }

  document.getElementById('sit-sp-attivo').textContent = fmtEur(spAttivo);
  document.getElementById('sit-sp-passivo').textContent = fmtEur(spPassivo);
  document.getElementById('sit-ce-ricavi').textContent = fmtEur(ceRicavi);
  document.getElementById('sit-ce-costi').textContent = fmtEur(ceCosti);

  const ris = +(ceRicavi - ceCosti).toFixed(2);
  const risEl = document.getElementById('sit-risultato');
  const risLbl = document.getElementById('sit-risultato-lbl');
  risEl.textContent = fmtEur(Math.abs(ris));
  if (ris > 0.005) {
    risEl.style.color = 'var(--success)';
    risLbl.textContent = 'Utile provvisorio di periodo (Ricavi > Costi)';
  } else if (ris < -0.005) {
    risEl.style.color = 'var(--error)';
    risLbl.textContent = 'Perdita provvisoria di periodo (Costi > Ricavi)';
  } else {
    risEl.style.color = 'var(--primary)';
    risLbl.textContent = 'Pareggio economico';
  }
}

function stampaSituazioneContabile() {
  renderSituazioneContabile();
  window.print();
}

// ============================================================================
// LIQUIDAZIONE IVA & F24 (PER AZIENDA ATTIVA)
// ============================================================================
async function changeRegimeIva(val) {
  const az = getActiveAzienda();
  az.periodicita_iva = val;
  saveLocalState();
  renderAziendaSelector();
  renderIvaSection();
  await sbUpsertAzienda(az);
}

function calcIvaSnapshot() {
  const az = getActiveAzienda();
  const mastrini = computeMastrini();
  const mDeb = mastrini.find(m => m.conto === 'IVA ns/debito');
  const mCred = mastrini.find(m => m.conto === 'IVA ns/credito');
  const ivaDeb = mDeb ? Math.max(0, +(mDeb.totA - mDeb.totD).toFixed(2)) : 0;
  const ivaCred = mCred ? Math.max(0, +(mCred.totD - mCred.totA).toFixed(2)) : 0;
  const credPrec = Number(az.credito_iva_iniziale || 0);
  const netto = +(ivaDeb - ivaCred - credPrec).toFixed(2);
  const interessi = (netto > 0 && az.periodicita_iva === 'trimestrale') ? +(netto * 0.01).toFixed(2) : 0;
  return {
    ivaDeb, ivaCred, credPrec, netto, interessi,
    totaleVersare: netto > 0 ? +(netto + interessi).toFixed(2) : 0,
    creditoResiduo: netto < 0 ? Math.abs(netto) : 0
  };
}

function getF24Sezione(codice) {
  const c = String(codice || '').toUpperCase().trim();
  if (c === 'DM10')  return { ordine: 2, nome: 'Sezione INPS' };
  if (c === '3802')  return { ordine: 3, nome: 'Sezione Regioni' };
  if (c === '3848')  return { ordine: 4, nome: 'Sezione IMU e Altri Tributi Locali' };
  if (c === 'INAIL') return { ordine: 5, nome: 'Sezione Altri Enti (INAIL)' };
  return { ordine: 1, nome: 'Sezione Erario' };
}

function getF24ContoMapping(codice) {
  const c = String(codice || '').toUpperCase().trim();
  if (c === '1040') {
    return { conto: 'Debiti per ritenute da versare', causale: 'PG' };
  }
  if (c === '1001' || c === '3802' || c === '3848') {
    return { conto: 'Debiti per ritenute da versare', causale: 'ST' };
  }
  if (c === 'DM10') {
    return { conto: 'Istituti previdenziali (INPS)', causale: 'ST' };
  }
  if (c === 'INAIL') {
    return { conto: 'Debiti v/INAIL', causale: 'ST' };
  }
  return { conto: 'Erario c/IVA (debito)', causale: 'IV' };
}

function renderIvaSection() {
  const az = getActiveAzienda();
  document.getElementById('iva-regime-select').value = az.periodicita_iva || 'mensile';
  const s = calcIvaSnapshot();
  document.getElementById('iva-kpi-deb').textContent = fmtEur(s.ivaDeb);
  document.getElementById('iva-kpi-cred').textContent = fmtEur(s.ivaCred);
  document.getElementById('iva-kpi-prec').textContent = fmtEur(s.credPrec);
  if (s.totaleVersare > 0) {
    document.getElementById('iva-kpi-saldo-lbl').textContent = s.interessi > 0 ? `IVA da versare (+1% int. ${fmtEur(s.interessi)})` : 'Saldo IVA da versare';
    document.getElementById('iva-kpi-saldo').textContent = fmtEur(s.totaleVersare);
  } else {
    document.getElementById('iva-kpi-saldo-lbl').textContent = 'IVA a credito (riporto)';
    document.getElementById('iva-kpi-saldo').textContent = fmtEur(s.creditoResiduo);
  }

  const f24s = getActiveF24();
  const box = document.getElementById('f24-list');
  if (!f24s.length) {
    box.innerHTML = '<div style="font-size:12.5px;color:var(--muted);">Nessun F24 generato per questa azienda. Registra una Liquidazione IVA, una Busta Paga o una Parcella Professionista.</div>';
  } else {
    box.innerHTML = f24s.map(f => {
      const sez = getF24Sezione(f.codice);
      return `
      <div class="row-between" style="padding:10px 12px;border-radius:10px;background:var(--surface-alt);border:1px solid var(--border);">
        <div style="font-size:12.5px;">
          <span class="pill mono" style="margin-right:6px;">Cod. ${escapeHtml(f.codice)}</span>
          <strong>${escapeHtml(f.descrizione)}</strong>
          <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${escapeHtml(sez.nome)} • Scadenza: ${escapeHtml(f.scadenza)}</div>
        </div>
        <div class="row-wrap">
          <strong class="tabular-nums">${fmtEur(f.importo)}</strong>
          ${f.versato
            ? '<span class="pill pill-ok">✓ Versato</span>'
            : `<button class="btn btn-primary btn-sm" onclick="versaF24(${f.id})">Versa via Banca</button>`}
        </div>
      </div>
    `;
    }).join('');
  }
  renderF24Unificato();
}

function renderF24Unificato() {
  const tbody = document.getElementById('f24-uni-tbody');
  const tfoot = document.getElementById('f24-uni-tfoot');
  if (!tbody || !tfoot) return;

  const az = getActiveAzienda();
  const oggi = new Date().toLocaleDateString('it-IT');
  const pendenti = getActiveF24()
    .filter(f => !f.versato)
    .sort((a, b) => getF24Sezione(a.codice).ordine - getF24Sezione(b.codice).ordine || String(a.codice).localeCompare(String(b.codice)));

  const titleEl = document.getElementById('f24-uni-title');
  const metaEl = document.getElementById('f24-uni-meta');
  if (titleEl) titleEl.textContent = `Delega di Pagamento F24 — ${az.ragione_sociale}`;
  if (metaEl) metaEl.textContent = `${az.forma_giuridica} • Classe ${state.classCode} (${state.studentCode}) • Tributi da versare: ${pendenti.length} • Elaborato il ${oggi}`;

  if (!pendenti.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="color:var(--muted);">Nessun tributo F24 pendente da versare. Tutti gli F24 risultano saldati oppure non ancora generati.</td></tr>';
    tfoot.innerHTML = `
      <tr style="background:var(--surface-alt);font-weight:800;">
        <td colspan="4">SALDO FINALE DELEGA F24</td>
        <td class="num">${fmtEur(0)}</td>
      </tr>
    `;
    return;
  }

  let tot = 0;
  tbody.innerHTML = pendenti.map(f => {
    const sez = getF24Sezione(f.codice);
    const imp = +(Number(f.importo) || 0).toFixed(2);
    tot = +(tot + imp).toFixed(2);
    return `
      <tr>
        <td><strong>${escapeHtml(sez.nome)}</strong></td>
        <td class="mono"><span class="pill mono">${escapeHtml(f.codice)}</span></td>
        <td>${escapeHtml(f.descrizione)}</td>
        <td class="mono">${escapeHtml(f.scadenza)}</td>
        <td class="num"><strong>${fmtEur(imp)}</strong></td>
      </tr>
    `;
  }).join('');

  tfoot.innerHTML = `
    <tr style="background:var(--surface-alt);font-weight:800;">
      <td colspan="4">TOTALE DELEGA F24 DA ADDEBITARE IN BANCA</td>
      <td class="num" style="color:var(--primary);font-size:14px;">${fmtEur(tot)}</td>
    </tr>
  `;
}

function toggleF24Unificato() {
  const box = document.getElementById('f24-unificato-box');
  if (!box) return;
  box.classList.toggle('hidden');
  if (!box.classList.contains('hidden')) renderF24Unificato();
}

function stampaF24Unificato() {
  const box = document.getElementById('f24-unificato-box');
  if (box) box.classList.remove('hidden');
  renderF24Unificato();
  window.print();
}

async function versaTuttiF24Pendenti() {
  const az = getActiveAzienda();
  const pendenti = getActiveF24().filter(f => !f.versato);
  if (!pendenti.length) {
    return alert('Non ci sono tributi F24 pendenti da versare per questa azienda.');
  }

  const byConto = {};
  let totale = 0;
  const codici = [];

  for (const f of pendenti) {
    const map = getF24ContoMapping(f.codice);
    const imp = +(Number(f.importo) || 0).toFixed(2);
    if (imp <= 0) continue;
    byConto[map.conto] = +((byConto[map.conto] || 0) + imp).toFixed(2);
    totale = +(totale + imp).toFixed(2);
    if (!codici.includes(f.codice)) codici.push(f.codice);
  }
  if (totale <= 0) return;

  const righe = Object.entries(byConto).map(([conto, val]) => ({ conto, dare: val, avere: 0 }));
  righe.push({ conto: 'Banca X c/c', dare: 0, avere: totale });

  const op = {
    id: Date.now(),
    azienda_id: az.id,
    causale: 'PG',
    data: '2026-04-16',
    desc: `Versamento delega Modello F24 Unificato (cod. ${codici.join(', ')})`,
    doc: 'F24 UNIF.',
    righe
  };
  state.operazioni.push(op);

  for (const f of pendenti) {
    f.versato = true;
    await sbMarkScadenzaVersata(f.id);
  }

  state.xp += 25;
  saveLocalState();
  await sbPushOperazione(op);
  renderAll();
}

async function eseguiLiquidazioneIva() {
  const az = getActiveAzienda();
  const s = calcIvaSnapshot();
  if (s.ivaDeb === 0 && s.ivaCred === 0) {
    return alert('I conti IVA sono già chiusi a zero. Registra nuove fatture in Prima Nota.');
  }
  const righe = [];
  if (s.ivaDeb > 0) righe.push({ conto: 'IVA ns/debito', dare: s.ivaDeb, avere: 0 });
  if (s.ivaCred > 0) righe.push({ conto: 'IVA ns/credito', dare: 0, avere: s.ivaCred });
  if (s.credPrec > 0 && s.ivaDeb > 0) righe.push({ conto: 'Erario c/IVA (credito)', dare: 0, avere: s.credPrec });
  if (s.interessi > 0) righe.push({ conto: 'Interessi passivi IVA', dare: s.interessi, avere: 0 });
  if (s.totaleVersare > 0) righe.push({ conto: 'Erario c/IVA (debito)', dare: 0, avere: s.totaleVersare });
  else if (s.creditoResiduo > 0) righe.push({ conto: 'Erario c/IVA (credito)', dare: s.creditoResiduo, avere: 0 });

  const totD = +(righe.reduce((a, r) => a + r.dare, 0)).toFixed(2);
  const totA = +(righe.reduce((a, r) => a + r.avere, 0)).toFixed(2);
  if (Math.abs(totD - totA) >= 0.01) {
    const d = +(totD - totA).toFixed(2);
    if (d > 0) righe.push({ conto: 'Erario c/IVA (debito)', dare: 0, avere: d });
    else righe.push({ conto: 'Erario c/IVA (credito)', dare: Math.abs(d), avere: 0 });
  }

  const op = {
    id: Date.now(), azienda_id: az.id, causale: 'IV',
    data: '2026-03-31', desc: `Liquidazione IVA (${az.periodicita_iva})`, doc: 'Liq. IVA', righe
  };
  state.operazioni.push(op);
  az.credito_iva_iniziale = s.creditoResiduo;
  await sbPushOperazione(op);
  await sbUpsertAzienda(az);

  if (s.totaleVersare > 0) {
    const f = {
      id: Date.now() + 1, azienda_id: az.id,
      codice: az.periodicita_iva === 'mensile' ? '6003' : (az.periodicita_iva === 'trimestrale' ? '6031' : '6099'),
      descrizione: `Versamento IVA ${az.periodicita_iva}`,
      scadenza: az.periodicita_iva === 'mensile' ? '16/04/2026' : (az.periodicita_iva === 'trimestrale' ? '16/05/2026' : '16/03/2027'),
      regime: az.periodicita_iva,
      importo: s.totaleVersare,
      versato: false
    };
    state.scadenzeF24.unshift(f);
    await sbPushScadenza(f);
  }
  state.xp += 30;
  saveLocalState();
  renderAll();
}

async function versaF24(id) {
  const az = getActiveAzienda();
  const f = state.scadenzeF24.find(x => Number(x.id) === Number(id));
  if (!f || f.versato) return;
  f.versato = true;

  const map = getF24ContoMapping(f.codice);
  const op = {
    id: Date.now(), azienda_id: az.id, causale: map.causale,
    data: '2026-04-16', desc: `Versamento Modello F24 cod. ${f.codice} (${f.descrizione})`, doc: 'F24 ' + f.codice,
    righe: [
      { conto: map.conto, dare: f.importo, avere: 0 },
      { conto: 'Banca X c/c', dare: 0, avere: f.importo }
    ]
  };
  state.operazioni.push(op);
  state.xp += 15;
  saveLocalState();
  await sbPushOperazione(op);
  await sbMarkScadenzaVersata(id);
  renderAll();
}

// ============================================================================
// GESTIONE PERSONALE & LABORATORIO CUNEO FISCALE (CON ADDIZIONALI & INAIL)
// ============================================================================
const CCNL_PRESETS = {
  commercio:      { nome: 'Commercio / Terziario',      mensilita: 14, inpsDip: 0.0919, inpsDat: 0.2898, tfr: 0.0691 },
  metalmeccanico: { nome: 'Metalmeccanico Industria',   mensilita: 13, inpsDip: 0.0919, inpsDat: 0.3000, tfr: 0.0691 },
  turismo:        { nome: 'Turismo / Pubblici Esercizi',mensilita: 14, inpsDip: 0.0919, inpsDat: 0.2848, tfr: 0.0691 },
  studi:          { nome: 'Studi Professionali',        mensilita: 14, inpsDip: 0.0919, inpsDat: 0.2781, tfr: 0.0691 }
};

function calcolaBustaPaga(lordo, ccnlKey, includeRatei, includeAddizionali = true, includeInail = true) {
  const ccnl = CCNL_PRESETS[ccnlKey] || CCNL_PRESETS.commercio;
  const lordoArr = Math.max(500, +(Number(lordo || 2000)).toFixed(2));

  // 1. Contributi INPS a carico del lavoratore (9,19%)
  const inpsDip = +(lordoArr * ccnl.inpsDip).toFixed(2);
  const imponibile = +(lordoArr - inpsDip).toFixed(2);

  // 2. IRPEF annua su 3 scaglioni (23% fino a 28k, 35% 28k-50k, 43% oltre 50k)
  const ral = +(lordoArr * ccnl.mensilita).toFixed(2);
  const impAnnuo = +(imponibile * ccnl.mensilita).toFixed(2);

  let irpefAnnua = 0;
  if (impAnnuo <= 28000) {
    irpefAnnua = impAnnuo * 0.23;
  } else if (impAnnuo <= 50000) {
    irpefAnnua = 28000 * 0.23 + (impAnnuo - 28000) * 0.35;
  } else {
    irpefAnnua = 28000 * 0.23 + 22000 * 0.35 + (impAnnuo - 50000) * 0.43;
  }

  // 3. Detrazioni lavoro dipendente (art. 13 TUIR)
  let detrazioniAnnue = 0;
  if (impAnnuo <= 15000) {
    detrazioniAnnue = 1955;
  } else if (impAnnuo <= 28000) {
    detrazioniAnnue = 1910 + 1190 * ((28000 - impAnnuo) / 13000);
  } else if (impAnnuo <= 50000) {
    detrazioniAnnue = 1910 * ((50000 - impAnnuo) / 22000);
  }

  const irpefLorda = +(irpefAnnua / ccnl.mensilita).toFixed(2);
  const detrazioni = +(detrazioniAnnue / ccnl.mensilita).toFixed(2);
  const irpefNetta = Math.max(0, +(irpefLorda - detrazioni).toFixed(2));

  // 3b. Addizionali IRPEF (Regionale 1,33% cod. 3802 + Comunale 0,80% cod. 3848)
  const addReg = includeAddizionali ? +(imponibile * 0.0133).toFixed(2) : 0;
  const addCom = includeAddizionali ? +(imponibile * 0.0080).toFixed(2) : 0;
  const totRitenuteFiscali = +(irpefNetta + addReg + addCom).toFixed(2);

  // 4. Netto in busta (per differenza esatta così DARE = AVERE)
  const netto = +(lordoArr - inpsDip - totRitenuteFiscali).toFixed(2);

  // 5. Oneri a carico del datore di lavoro (INPS + Premio INAIL 0,8%)
  const inpsDat = +(lordoArr * ccnl.inpsDat).toFixed(2);
  const inailDat = includeInail ? +(lordoArr * 0.008).toFixed(2) : 0;
  const totOneriDat = +(inpsDat + inailDat).toFixed(2);

  const rateo13 = includeRatei ? +(lordoArr / 12).toFixed(2) : 0;
  const rateo14 = (includeRatei && ccnl.mensilita >= 14) ? +(lordoArr / 12).toFixed(2) : 0;
  const quotaTfr = includeRatei ? +(lordoArr * ccnl.tfr).toFixed(2) : 0;
  const totaleDifferito = +(rateo13 + rateo14 + quotaTfr).toFixed(2);

  // 6. Costo totale azienda e Cuneo Fiscale
  const costoTotale = +(lordoArr + totOneriDat + totaleDifferito).toFixed(2);
  const cuneoFiscalePuro = +(inpsDip + totRitenuteFiscali + totOneriDat).toFixed(2);
  const divarioTotale = +(costoTotale - netto).toFixed(2);
  const baseCuneoPuro = lordoArr + totOneriDat;
  const percCuneoPuro = baseCuneoPuro > 0 ? +((cuneoFiscalePuro / baseCuneoPuro) * 100).toFixed(1) : 0;
  const percDivario = costoTotale > 0 ? +((divarioTotale / costoTotale) * 100).toFixed(1) : 0;

  return {
    ccnl, lordo: lordoArr, ral, inpsDip, imponibile, irpefLorda, detrazioni, irpefNetta,
    addReg, addCom, totRitenuteFiscali,
    netto, inpsDat, inailDat, totOneriDat, rateo13, rateo14, quotaTfr, totaleDifferito,
    costoTotale, cuneoFiscalePuro, divarioTotale, percCuneoPuro, percDivario
  };
}

function syncLordoFromInput(val) {
  const sl = document.getElementById('pag-lordo-slider');
  if (sl) sl.value = Math.min(5500, Math.max(1000, Number(val) || 2000));
  updatePersonaleCalc();
}

function syncLordoFromSlider(val) {
  const inp = document.getElementById('pag-lordo');
  if (inp) inp.value = val;
  updatePersonaleCalc();
}

function updatePersonaleCalc() {
  const lordoEl = document.getElementById('pag-lordo');
  if (!lordoEl) return;
  const lordo = parseFloat(lordoEl.value) || 2000;
  const ccnlKey = document.getElementById('pag-ccnl').value || 'commercio';
  const includeRatei = document.getElementById('pag-chk-ratei').checked;
  const includeAddizionali = document.getElementById('pag-chk-addizionali')?.checked ?? true;
  const includeInail = document.getElementById('pag-chk-inail')?.checked ?? true;
  const c = calcolaBustaPaga(lordo, ccnlKey, includeRatei, includeAddizionali, includeInail);

  document.getElementById('pag-ral-badge').textContent = `RAL (${c.ccnl.mensilita} mens.): ${fmtEur(c.ral)}`;
  document.getElementById('pag-kpi-costo').textContent = fmtEur(c.costoTotale);
  document.getElementById('pag-kpi-lordo').textContent = fmtEur(c.lordo);
  document.getElementById('pag-kpi-netto').textContent = fmtEur(c.netto);
  document.getElementById('pag-kpi-cuneo').textContent = fmtEur(c.cuneoFiscalePuro);
  document.getElementById('pag-kpi-cuneo-perc').textContent = `${c.percCuneoPuro}% cuneo fiscale puro (fisco+INPS+INAIL)`;

  // Barra proporzionale sul costo totale azienda
  const tot = c.costoTotale || 1;
  const trattDip = +(c.inpsDip + c.totRitenuteFiscali).toFixed(2);
  const pNetto = +(c.netto / tot * 100).toFixed(1);
  const pDip   = +(trattDip / tot * 100).toFixed(1);
  const pDat   = +(c.totOneriDat / tot * 100).toFixed(1);
  const pTfr   = Math.max(0, +(100 - pNetto - pDip - pDat).toFixed(1));

  const setSeg = (id, pct, label) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.width = pct + '%';
    el.textContent = pct >= 10 ? `${label} ${Math.round(pct)}%` : '';
  };
  setSeg('seg-netto', pNetto, 'Netto');
  setSeg('seg-dip',   pDip,   'Dip.');
  setSeg('seg-dat',   pDat,   'Oneri');
  setSeg('seg-tfr',   pTfr,   'TFR');

  document.getElementById('leg-netto').textContent = fmtEur(c.netto);
  document.getElementById('leg-dip').textContent   = fmtEur(trattDip);
  document.getElementById('leg-dat').textContent   = fmtEur(c.totOneriDat);
  document.getElementById('leg-tfr').textContent   = fmtEur(c.totaleDifferito);

  const su100Netto = Math.round(pNetto);
  const su100Fisco = Math.round(pDip + pDat);
  const su100Tfr   = Math.max(0, 100 - su100Netto - su100Fisco);
  document.getElementById('pag-100-badge').textContent = `Su € 100 spesi: € ${su100Netto} netti • € ${su100Fisco} fisco/INPS/INAIL`;

  document.getElementById('pag-didattica-box').innerHTML =
    `<strong>Cos'è il Cuneo Fiscale?</strong> È la differenza tra quanto costa il lavoratore all'impresa e quanto il lavoratore riceve davvero in tasca. ` +
    `Qui, per far arrivare <strong>${fmtEur(c.netto)}</strong> netti al dipendente, l'azienda sostiene un costo complessivo di <strong>${fmtEur(c.costoTotale)}</strong>: ` +
    `di questi, <strong>${fmtEur(c.cuneoFiscalePuro)}</strong> (${c.percCuneoPuro}% su lordo+oneri) vanno subito a Stato, Enti locali, INPS e INAIL` +
    (includeRatei ? `, mentre <strong>${fmtEur(c.totaleDifferito)}</strong> (€ ${su100Tfr} su € 100) sono retribuzione differita (13ª/14ª e TFR).` : `.`);

  document.getElementById('pag-tbl-dip').innerHTML = `
    <tr><td>Retribuzione Lorda Mensile</td><td class="num"><strong>${fmtEur(c.lordo)}</strong></td></tr>
    <tr><td>− Contributi INPS lavoratore (${(c.ccnl.inpsDip * 100).toFixed(2)}%)</td><td class="num" style="color:var(--error);">− ${fmtEur(c.inpsDip)}</td></tr>
    <tr><td>= Imponibile fiscale IRPEF</td><td class="num">${fmtEur(c.imponibile)}</td></tr>
    <tr><td>− IRPEF lorda (scaglioni 23%/35%/43%)</td><td class="num">− ${fmtEur(c.irpefLorda)}</td></tr>
    <tr><td>+ Detrazioni lavoro dipendente</td><td class="num" style="color:var(--success);">+ ${fmtEur(c.detrazioni)}</td></tr>
    <tr><td>= IRPEF netta trattenuta (F24 cod. 1001)</td><td class="num" style="color:var(--error);">− ${fmtEur(c.irpefNetta)}</td></tr>
    ${c.addReg > 0 ? `<tr><td>− Addizionale Regionale IRPEF ~1,33% (F24 cod. 3802)</td><td class="num" style="color:var(--error);">− ${fmtEur(c.addReg)}</td></tr>` : ''}
    ${c.addCom > 0 ? `<tr><td>− Addizionale Comunale IRPEF ~0,80% (F24 cod. 3848)</td><td class="num" style="color:var(--error);">− ${fmtEur(c.addCom)}</td></tr>` : ''}
    <tr style="background:var(--surface-alt);"><td><strong>NETTO IN BUSTA PAGA</strong></td><td class="num"><strong style="color:var(--success);font-size:14px;">${fmtEur(c.netto)}</strong></td></tr>
  `;

  document.getElementById('pag-tbl-az').innerHTML = `
    <tr><td>Retribuzione Lorda (Salari e stipendi)</td><td class="num">${fmtEur(c.lordo)}</td></tr>
    <tr><td>+ Oneri sociali INPS datore (${(c.ccnl.inpsDat * 100).toFixed(2)}%)</td><td class="num">${fmtEur(c.inpsDat)}</td></tr>
    ${c.inailDat > 0 ? `<tr><td>+ Premio INAIL assicurazione infortuni (0,80%)</td><td class="num">${fmtEur(c.inailDat)}</td></tr>` : ''}
    <tr><td>+ Rateo 13ª mensilità</td><td class="num">${fmtEur(c.rateo13)}</td></tr>
    <tr><td>+ Rateo 14ª mensilità</td><td class="num">${fmtEur(c.rateo14)}</td></tr>
    <tr><td>+ Quota TFR maturata (6,91%)</td><td class="num">${fmtEur(c.quotaTfr)}</td></tr>
    <tr style="background:var(--surface-alt);"><td><strong>COSTO MENSILE TOTALE AZIENDA</strong></td><td class="num"><strong style="font-size:14px;">${fmtEur(c.costoTotale)}</strong></td></tr>
    <tr><td>Totale F24 INPS (dip. + datore, cod. DM10)</td><td class="num"><strong style="color:var(--primary);">${fmtEur(+(c.inpsDip + c.inpsDat).toFixed(2))}</strong></td></tr>
    <tr><td>Totale F24 Ritenute fiscali (1001${c.addReg > 0 ? ' + 3802 + 3848' : ''})</td><td class="num"><strong style="color:var(--primary);">${fmtEur(c.totRitenuteFiscali)}</strong></td></tr>
  `;
}

function speakCuneoExplanation() {
  const txt = document.getElementById('pag-didattica-box')?.textContent || '';
  if (txt) speakText(txt);
}

function askSupermanCuneo() {
  const lordo = parseFloat(document.getElementById('pag-lordo')?.value) || 2000;
  const ccnlKey = document.getElementById('pag-ccnl')?.value || 'commercio';
  const c = calcolaBustaPaga(
    lordo,
    ccnlKey,
    document.getElementById('pag-chk-ratei')?.checked,
    document.getElementById('pag-chk-addizionali')?.checked ?? true,
    document.getElementById('pag-chk-inail')?.checked ?? true
  );
  document.getElementById('tutor-drawer').classList.remove('hidden');
  quickTutor(`Spiegami in modo semplice il cuneo fiscale e i tributi di questa busta paga: lordo ${fmtEur(c.lordo)}, netto ${fmtEur(c.netto)}, ritenute IRPEF+addizionali ${fmtEur(c.totRitenuteFiscali)}, INAIL ${fmtEur(c.inailDat)}, costo azienda ${fmtEur(c.costoTotale)}, e come si registra in Partita Doppia e F24.`);
}

async function registraBustaPagaInContabilita() {
  const az = getActiveAzienda();
  const dip = (document.getElementById('pag-dipendente').value || 'Dipendente').trim();
  const mese = document.getElementById('pag-mese').value || '03';
  const lordo = parseFloat(document.getElementById('pag-lordo').value) || 2000;
  const ccnlKey = document.getElementById('pag-ccnl').value || 'commercio';
  const includeRatei = document.getElementById('pag-chk-ratei').checked;
  const includeAddizionali = document.getElementById('pag-chk-addizionali')?.checked ?? true;
  const includeInail = document.getElementById('pag-chk-inail')?.checked ?? true;
  const pagaSubito = document.getElementById('pag-chk-paga-subito').checked;

  const c = calcolaBustaPaga(lordo, ccnlKey, includeRatei, includeAddizionali, includeInail);
  const dataReg = `2026-${mese}-28`;
  const nextMeseNum = (parseInt(mese, 10) % 12) + 1;
  const nextAnno = mese === '12' ? 2027 : 2026;
  const scadF24 = `16/${String(nextMeseNum).padStart(2, '0')}/${nextAnno}`;
  const baseId = Date.now();

  // 1. Liquidazione retribuzione (IRPEF 1001 + Addizionali 3802/3848 confluiscono in Debiti per ritenute da versare)
  const righeLiq = [{ conto: 'Salari e stipendi', dare: c.lordo, avere: 0 }];
  if (c.totRitenuteFiscali > 0) righeLiq.push({ conto: 'Debiti per ritenute da versare', dare: 0, avere: c.totRitenuteFiscali });
  if (c.inpsDip > 0)            righeLiq.push({ conto: 'Istituti previdenziali (INPS)', dare: 0, avere: c.inpsDip });
  righeLiq.push({ conto: 'Personale c/retribuzioni', dare: 0, avere: c.netto });

  const opsToSave = [
    {
      id: baseId, azienda_id: az.id, causale: 'ST', data: dataReg,
      desc: `Liquidazione busta paga ${dip} (mese ${mese}/2026)`, doc: `BP-${mese}`,
      righe: righeLiq
    },
    {
      id: baseId + 1, azienda_id: az.id, causale: 'ST', data: dataReg,
      desc: `Contributi INPS a carico azienda — ${dip} (${mese}/2026)`, doc: `INPS-${mese}`,
      righe: [
        { conto: 'Oneri sociali', dare: c.inpsDat, avere: 0 },
        { conto: 'Istituti previdenziali (INPS)', dare: 0, avere: c.inpsDat }
      ]
    }
  ];

  // 1b. Premio INAIL a carico azienda
  if (c.inailDat > 0) {
    opsToSave.push({
      id: baseId + 2, azienda_id: az.id, causale: 'ST', data: dataReg,
      desc: `Premio INAIL a carico azienda (0,80%) — ${dip} (${mese}/2026)`, doc: `INAIL-${mese}`,
      righe: [
        { conto: 'Oneri sociali', dare: c.inailDat, avere: 0 },
        { conto: 'Debiti v/INAIL', dare: 0, avere: c.inailDat }
      ]
    });
  }

  // 2. Eventuale pagamento immediato stipendio netto
  if (pagaSubito) {
    opsToSave.push({
      id: baseId + 3, azienda_id: az.id, causale: 'PG', data: dataReg,
      desc: `Bonifico stipendio netto ${dip} (${mese}/2026)`, doc: `BON-${mese}`,
      righe: [
        { conto: 'Personale c/retribuzioni', dare: c.netto, avere: 0 },
        { conto: 'Banca X c/c', dare: 0, avere: c.netto }
      ]
    });
  }

  // 3. Eventuali ratei 13ª/14ª e TFR
  const totRatei = +(c.rateo13 + c.rateo14).toFixed(2);
  if (includeRatei && totRatei > 0) {
    opsToSave.push({
      id: baseId + 4, azienda_id: az.id, causale: 'ST', data: dataReg,
      desc: `Rateo 13ª/14ª mensilità — ${dip} (${mese}/2026)`, doc: `RAT-${mese}`,
      righe: [
        { conto: 'Salari e stipendi', dare: totRatei, avere: 0 },
        { conto: 'Ratei passivi', dare: 0, avere: totRatei }
      ]
    });
  }
  if (includeRatei && c.quotaTfr > 0) {
    opsToSave.push({
      id: baseId + 5, azienda_id: az.id, causale: 'ST', data: dataReg,
      desc: `Accantonamento TFR mensile — ${dip} (${mese}/2026)`, doc: `TFR-${mese}`,
      righe: [
        { conto: 'Trattamento di fine rapporto (TFR)', dare: c.quotaTfr, avere: 0 },
        { conto: 'Debiti per TFR', dare: 0, avere: c.quotaTfr }
      ]
    });
  }

  // 4. Scadenze F24 automatiche: 1001, 3802, 3848, DM10, INAIL
  const f24ToSave = [];
  if (c.irpefNetta > 0) {
    f24ToSave.push({
      id: baseId + 10, azienda_id: az.id, codice: '1001',
      descrizione: `Ritenute IRPEF dipendente (${dip} — ${mese}/2026)`,
      scadenza: scadF24, regime: 'mensile', importo: c.irpefNetta, versato: false
    });
  }
  if (c.addReg > 0) {
    f24ToSave.push({
      id: baseId + 11, azienda_id: az.id, codice: '3802',
      descrizione: `Addizionale Regionale IRPEF (${dip} — ${mese}/2026)`,
      scadenza: scadF24, regime: 'mensile', importo: c.addReg, versato: false
    });
  }
  if (c.addCom > 0) {
    f24ToSave.push({
      id: baseId + 12, azienda_id: az.id, codice: '3848',
      descrizione: `Addizionale Comunale IRPEF (${dip} — ${mese}/2026)`,
      scadenza: scadF24, regime: 'mensile', importo: c.addCom, versato: false
    });
  }
  const totInps = +(c.inpsDip + c.inpsDat).toFixed(2);
  if (totInps > 0) {
    f24ToSave.push({
      id: baseId + 13, azienda_id: az.id, codice: 'DM10',
      descrizione: `Contributi INPS dip. + azienda (${dip} — ${mese}/2026)`,
      scadenza: scadF24, regime: 'mensile', importo: totInps, versato: false
    });
  }
  if (c.inailDat > 0) {
    f24ToSave.push({
      id: baseId + 14, azienda_id: az.id, codice: 'INAIL',
      descrizione: `Premio INAIL azienda (${dip} — ${mese}/2026)`,
      scadenza: scadF24, regime: 'mensile', importo: c.inailDat, versato: false
    });
  }

  for (const op of opsToSave) {
    state.operazioni.push(op);
    await sbPushOperazione(op);
  }
  for (const f of f24ToSave) {
    state.scadenzeF24.unshift(f);
    await sbPushScadenza(f);
  }

  state.xp += 35;
  saveLocalState();
  renderAll();

  const codList = f24ToSave.map(x => x.codice).join(', ');
  const fb = document.getElementById('pag-feedback');
  fb.classList.remove('hidden');
  fb.style.background = 'var(--success-soft)';
  fb.style.color = 'var(--success)';
  fb.textContent = `✅ Registrate ${opsToSave.length} scritture contabili e generati ${f24ToSave.length} tributi F24 (${codList}) in "IVA & Modello F24" (+35 XP)!`;
}

// ============================================================================
// PALESTRA FATTI DI GESTIONE
// ============================================================================
function getFilteredExercises() {
  return state.palFilter === 'tutti' ? ESERCIZI_PALESTRA : ESERCIZI_PALESTRA.filter(e => e.livello === state.palFilter);
}
function filterPalestra(f) {
  state.palFilter = f; state.palIndex = 0;
  ['tutti','base','avanzato'].forEach(k => {
    document.getElementById('pal-f-' + k).className = k === f ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  });
  renderPalestra();
}
function renderPalestra() {
  const list = getFilteredExercises();
  const ex = list[state.palIndex % list.length];
  document.getElementById('pal-badge-lvl').textContent = ex.livello.toUpperCase();
  document.getElementById('pal-counter').textContent = `Esercizio ${(state.palIndex % list.length) + 1} di ${list.length}`;
  document.getElementById('pal-text').textContent = ex.testo;
  document.getElementById('pal-hint-box').textContent = '💡 ' + ex.hint;
  document.getElementById('pal-hint-box').classList.add('hidden');
  document.getElementById('pal-result').classList.add('hidden');

  const opts = [['VF+','VF+ (Dare)'],['VF-','VF- (Avere)'],['VE-','VE- (Dare)'],['VE+','VE+ (Avere)']];
  document.getElementById('pal-choices').innerHTML = ex.conti.map((c, idx) => `
    <div class="row-between" style="padding:11px;border-radius:10px;background:var(--surface-alt);border:1px solid var(--border);">
      <strong>${escapeHtml(c.nome)}</strong>
      <div class="row-wrap">
        ${opts.map(([v, l]) => `
          <label style="cursor:pointer;">
            <input type="radio" name="pal-q-${idx}" value="${v}" style="margin-right:4px;" />
            <span style="font-size:12.5px;font-weight:600;">${l}</span>
          </label>
        `).join('')}
      </div>
    </div>
  `).join('');
}
function togglePalHint() { document.getElementById('pal-hint-box').classList.toggle('hidden'); }
function speakCurrentExercise() { const l = getFilteredExercises(); speakText(l[state.palIndex % l.length].testo); }
function prevExercise() { const l = getFilteredExercises(); state.palIndex = (state.palIndex - 1 + l.length) % l.length; renderPalestra(); }
function nextExercise() { const l = getFilteredExercises(); state.palIndex = (state.palIndex + 1) % l.length; renderPalestra(); }

function verifyExercise() {
  const list = getFilteredExercises();
  const ex = list[state.palIndex % list.length];
  let ok = true, missing = false;
  ex.conti.forEach((c, i) => {
    const ch = document.querySelector(`input[name="pal-q-${i}"]:checked`);
    if (!ch) { missing = true; ok = false; }
    else if (ch.value !== c.atteso) ok = false;
  });
  const res = document.getElementById('pal-result');
  res.classList.remove('hidden');
  if (missing) {
    res.style.background = 'var(--warning-soft)'; res.style.color = 'var(--warning)';
    res.textContent = 'Seleziona una variazione per tutti i conti prima di verificare.';
    return;
  }
  if (ok) {
    if (!state.completedExercises.includes(ex.id)) {
      state.completedExercises.push(ex.id);
      state.xp += 25;
      saveLocalState();
      renderStats();
    }
    res.style.background = 'var(--success-soft)'; res.style.color = 'var(--success)';
    res.innerHTML = `<strong>✅ Esatto! (+25 XP)</strong><br/><span style="color:var(--text);">${escapeHtml(ex.spiegazione)}</span>`;
  } else {
    res.style.background = 'var(--error-soft)'; res.style.color = 'var(--error)';
    res.innerHTML = `<strong>❌ Riprova!</strong> <span style="color:var(--text);">Guarda il suggerimento oppure chiedi a Superman.</span>`;
  }
}

// ============================================================================
// CONSOLE DOCENTE — MONITORAGGIO, SCATOLA NERA (AUDIT LOG) & PIN STUDENTI
// ============================================================================
async function unlockDocenteGate() {
  const cls = (document.getElementById('doc-gate-class')?.value || state.classCode || 'DEVITI-3A').trim().toUpperCase();
  const pin = (document.getElementById('doc-gate-pin')?.value || '').trim();
  const errEl = document.getElementById('doc-gate-err');
  if (errEl) errEl.classList.add('hidden');
  if (!pin) {
    if (errEl) { errEl.textContent = 'Inserisci il PIN Docente (predefinito: 2026).'; errEl.classList.remove('hidden'); }
    return;
  }
  try {
    if (state.supabase.connected) {
      await apiDbPost({ action: 'teacher_auth', codice_classe: cls, teacher_pin: pin });
    }
    state.classCode = cls;
    state.teacherPin = pin;
    const inp = document.getElementById('doc-class-input');
    if (inp) inp.value = cls;
    await loadClassProgress();
  } catch (err) {
    if (errEl) { errEl.textContent = err.message || 'PIN Docente non valido.'; errEl.classList.remove('hidden'); }
  }
}

async function switchDocenteClass() {
  const inp = document.getElementById('doc-class-input');
  const cls = (inp?.value || state.classCode || 'DEVITI-3A').trim().toUpperCase();
  if (!cls) return;
  state.classCode = cls;
  if (inp) inp.value = cls;
  const siglaMatch = cls.split('-').pop();
  const siglaInp = document.getElementById('doc-sigla');
  if (siglaInp && siglaMatch) siglaInp.value = siglaMatch;
  await loadClassProgress();
}

function renderDocCloudClasses() {
  const box = document.getElementById('doc-cloud-classes-chips');
  if (!box) return;
  const list = state.docenteData.classi_presenti || [];
  if (!list.length) {
    box.innerHTML = '<span style="font-size:12px;color:var(--muted);">Nessuna classe trovata ancora sul Cloud.</span>';
    return;
  }
  box.innerHTML = list.map(c => {
    const isCur = c === state.classCode;
    return `<button type="button" class="btn btn-sm ${isCur ? 'btn-primary' : ''}" style="font-family:monospace;font-size:11.5px;padding:3px 8px;" onclick="docSelectCloudClass('${escapeHtml(c)}')">${escapeHtml(c)}</button>`;
  }).join('');
}

async function docSelectCloudClass(cls) {
  const inp = document.getElementById('doc-class-input');
  if (inp) inp.value = cls;
  await switchDocenteClass();
}

async function docFindStudentAnywhere() {
  const inp = document.getElementById('doc-find-stud-input');
  const out = document.getElementById('doc-find-stud-result');
  if (!inp || !out) return;
  const needle = (inp.value || '').trim().toUpperCase();
  if (!needle) {
    out.classList.add('hidden');
    return;
  }
  out.classList.remove('hidden');
  out.innerHTML = `<span style="color:var(--muted);">🔎 Ricerca di <strong>${escapeHtml(needle)}</strong> su tutte le classi Supabase...</span>`;
  try {
    const res = await apiDbPost({
      action: 'teacher_find_student',
      codice_studente: needle,
      teacher_pin: state.teacherPin
    });
    const hits = res.hits || [];
    if (!hits.length) {
      out.innerHTML = `<div style="color:#b45309;"><strong>⚠️ Nessuna traccia di <code>${escapeHtml(needle)}</code> su Supabase (in nessuna classe).</strong><br/>Questo significa che lo studente ha registrato l'operazione solo in <em>Demo Locale</em> sul proprio PC oppure non ha inserito il PIN a 4 cifre al login. Digli di aggiornare (<code>Ctrl+F5</code>) e rientrare con <strong>Codice Classe + Codice Studente + PIN</strong>: la sua scrittura si sincronizzerà automaticamente!</div>`;
      return;
    }
    out.innerHTML = `
      <div style="font-weight:700;color:#0f766e;margin-bottom:6px;">✅ Trovato <code>${escapeHtml(needle)}</code> su Supabase (${hits.length} occorrenz${hits.length === 1 ? 'a' : 'e'}):</div>
      <div class="stack" style="gap:6px;">
        ${hits.map(h => {
          const sameCls = h.codice_classe === state.classCode;
          return `<div class="row-between" style="flex-wrap:wrap;gap:8px;padding:6px 10px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
            <div>
              Classe <strong class="mono" style="color:var(--primary);">${escapeHtml(h.codice_classe)}</strong> ·
              ${fmtStudHtml(h.codice_studente, h.codice_classe)} ·
              <strong>${h.scritture}</strong> scritture · ${h.aziende} aziende · ${h.has_pin ? '🔒 PIN attivo' : 'Aperto'} ·
              <span style="color:var(--muted);">${escapeHtml(fmtDateTimeIt(h.ultima_attivita))}</span>
            </div>
            <div class="row-wrap" style="gap:5px;">
              ${!sameCls ? `<button class="btn btn-sm" onclick="docSelectCloudClass('${escapeHtml(h.codice_classe)}')">📂 Apri classe ${escapeHtml(h.codice_classe)}</button>` : '<span class="pill pill-ok">Classe attuale</span>'}
              ${!sameCls && (h.scritture > 0 || h.aziende > 0 || h.f24 > 0) ? `<button class="btn btn-primary btn-sm" onclick="docMoveStudentToCurrentClass('${escapeHtml(h.codice_classe)}','${escapeHtml(h.codice_studente)}')">➡️ Sposta in ${escapeHtml(state.classCode)}</button>` : ''}
            </div>
          </div>`;
        }).join('')}
      </div>
    `;
  } catch (err) {
    out.innerHTML = `<span style="color:var(--error);">Errore ricerca: ${escapeHtml(err.message)}</span>`;
  }
}

async function docMoveStudentToCurrentClass(fromCls, studCode) {
  const toCls = state.classCode;
  if (!fromCls || !toCls || fromCls === toCls) return;
  if (!confirm(`Spostare tutte le scritture, aziende e anagrafiche di ${studCode} dalla classe errata "${fromCls}" alla classe "${toCls}"?`)) return;
  try {
    const res = await apiDbPost({
      action: 'teacher_move_student_class',
      from_classe: fromCls,
      to_classe: toCls,
      codice_studente: studCode,
      teacher_pin: state.teacherPin
    });
    const m = res.moved || {};
    alert(`✅ Spostati i dati di ${studCode} da ${fromCls} → ${toCls}:\n• ${m.scritture || 0} scritture\n• ${m.aziende || 0} aziende\n• ${m.f24 || 0} F24\n• ${m.anagrafiche || 0} anagrafiche`);
    await loadClassProgress();
    await docFindStudentAnywhere();
  } catch (err) {
    alert('Errore spostamento: ' + err.message);
  }
}

function renderDocPinsTable() {
  const tbody = document.getElementById('doc-pins-tbody');
  if (!tbody) return;
  const pins = state.docenteData.pins || [];
  if (!pins.length) {
    tbody.innerHTML = '<tr><td colspan="3" style="color:var(--muted);">Nessun PIN attivo per questa classe (accesso libero finché non li generi).</td></tr>';
    return;
  }
  tbody.innerHTML = pins.map(p => `
    <tr>
      <td class="mono">${fmtStudHtml(p.codice_studente)}</td>
      <td class="mono"><span class="pill pill-ok">🔐 ${escapeHtml(p.pin_code)}</span></td>
      <td class="row-wrap" style="gap:4px;">
        <button class="btn btn-sm" style="padding:3px 7px;font-size:11px;" onclick="docRegenPin('${escapeHtml(p.codice_studente)}')" title="Rigenera un nuovo PIN casuale">🎲 Rigenera</button>
        <button class="btn btn-sm" style="padding:3px 7px;font-size:11px;" onclick="docDeletePin('${escapeHtml(p.codice_studente)}')" title="Rimuovi PIN (accesso libero)">🔓 Rimuovi</button>
      </td>
    </tr>
  `).join('');
}

async function generateClassCodesAndPins(overwrite = false) {
  const sigla = (document.getElementById('doc-sigla')?.value || '3A').trim().toUpperCase();
  const n = Math.max(1, Math.min(35, parseInt(document.getElementById('doc-num')?.value, 10) || 25));
  const codes = Array.from({ length: n }, (_, i) => `${sigla}-${String(i + 1).padStart(2, '0')}`);
  state.classCodes = codes;
  if (overwrite && !confirm(`Vuoi davvero RIGENERARE tutti i ${n} PIN della classe ${state.classCode}? I vecchi PIN non funzioneranno più.`)) {
    return;
  }
  if (!state.supabase.connected || !state.teacherPin) {
    alert('Connessione Cloud e PIN Docente richiesti per salvare i PIN.');
    return;
  }
  try {
    const res = await apiDbPost({
      action: 'teacher_pins_generate_batch',
      codice_classe: state.classCode,
      codici_studenti: codes,
      overwrite,
      teacher_pin: state.teacherPin
    });
    state.docenteData.pins = res.pins || [];
    renderDocPinsTable();
    await loadClassProgress();
    alert(`✅ PIN salvati su Cloud per ${state.classCode}: ${res.created} nuovi, ${res.updated} rigenerati.\nOra puoi scaricare la "CSV Legenda Privata" sul tuo PC!`);
  } catch (err) {
    alert('Errore salvataggio PIN (hai eseguito schema_audit_pin.sql su Supabase?): ' + err.message);
  }
}

async function docAddSinglePin() {
  const studInp = document.getElementById('doc-single-stud');
  const pinInp = document.getElementById('doc-single-pin');
  const stud = (studInp?.value || '').trim().toUpperCase();
  const pin = (pinInp?.value || '').replace(/\D/g, '').trim();
  if (!stud) { alert('Inserisci il Codice Studente (es. 3A-07).'); return; }
  if (pin && pin.length < 4) { alert('Il codice segreto deve avere almeno 4 cifre (oppure lascialo vuoto per generarlo automaticamente).'); return; }
  try {
    await apiDbPost({
      action: 'teacher_pin_set',
      codice_classe: state.classCode,
      codice_studente: stud,
      pin_code: pin,
      teacher_pin: state.teacherPin
    });
    if (studInp) studInp.value = '';
    if (pinInp) pinInp.value = '';
    await loadClassProgress();
  } catch (err) {
    alert('Errore salvataggio PIN: ' + err.message);
  }
}

async function docRegenPin(stud) {
  if (!confirm(`Rigenerare un nuovo PIN casuale a 4 cifre per ${stud}?`)) return;
  try {
    const res = await apiDbPost({
      action: 'teacher_pin_set',
      codice_classe: state.classCode,
      codice_studente: stud,
      pin_code: '',
      teacher_pin: state.teacherPin
    });
    await loadClassProgress();
    if (res.saved?.pin_code) alert(`✅ Nuovo PIN per ${stud}: ${res.saved.pin_code}`);
  } catch (err) {
    alert('Errore rigenerazione PIN: ' + err.message);
  }
}

async function docDeletePin(stud) {
  if (!confirm(`Rimuovere il blocco PIN per ${stud}? Lo studente potrà entrare senza codice segreto.`)) return;
  try {
    await apiDbPost({
      action: 'teacher_pin_delete',
      codice_classe: state.classCode,
      codice_studente: stud,
      teacher_pin: state.teacherPin
    });
    await loadClassProgress();
  } catch (err) {
    alert('Errore rimozione PIN: ' + err.message);
  }
}

// ---- LEGENDA LOCALE NOMI DOCENTE (100% GDPR: SOLO localStorage DEL BROWSER) ----
const DOC_LEGENDA_STORAGE_KEY = 'docente_legenda_nomi_v1';

function getDocActiveClassCode() {
  const inp = document.getElementById('doc-class-input');
  return String((inp && inp.value) || state.classCode || 'DEVITI-3A').trim().toUpperCase() || 'DEVITI-3A';
}

function getAllLocalLegende() {
  try { return JSON.parse(localStorage.getItem(DOC_LEGENDA_STORAGE_KEY) || '{}') || {}; }
  catch (_) { return {}; }
}

function getLocalLegendaMap(cls) {
  const key = String(cls || getDocActiveClassCode()).trim().toUpperCase();
  const all = getAllLocalLegende();
  return (all && all[key]) ? all[key] : {};
}

function getTotalLocalLegendaCount() {
  const all = getAllLocalLegende();
  return Object.values(all).reduce((sum, m) => sum + (m && typeof m === 'object' ? Object.keys(m).length : 0), 0);
}

function getLocalStudName(code, cls) {
  const k = String(code || '').trim().toUpperCase();
  if (!k) return '';
  const map = getLocalLegendaMap(cls);
  if (map[k]) return map[k];
  // Fallback multi-classe locale (cerca anche nelle altre classi salvate su questo PC)
  const all = getAllLocalLegende();
  for (const otherCls of Object.keys(all)) {
    if (all[otherCls] && all[otherCls][k]) return all[otherCls][k];
  }
  return '';
}

function fmtStudHtml(code, cls) {
  const name = getLocalStudName(code, cls);
  return name
    ? `<strong>${escapeHtml(code)}</strong> <span style="color:#0f766e;font-weight:600;font-family:sans-serif;">· ${escapeHtml(name)}</span>`
    : `<strong>${escapeHtml(code)}</strong>`;
}

function fmtStudPlain(code, cls) {
  const name = getLocalStudName(code, cls);
  return name ? `${code} · ${name}` : String(code || '');
}

function updateDocLegendaButton() {
  const btn = document.getElementById('btn-doc-legenda-local');
  if (!btn) return;
  const clsCount = Object.keys(getLocalLegendaMap(getDocActiveClassCode())).length;
  const totCount = getTotalLocalLegendaCount();
  if (totCount > clsCount) {
    btn.textContent = `📋 Nomi PC (${clsCount} · tot ${totCount})`;
  } else if (clsCount) {
    btn.textContent = `📋 Nomi PC (${clsCount})`;
  } else {
    btn.textContent = '📋 Abbina Nomi (Solo PC)';
  }
  btn.style.borderColor = totCount ? '#16a34a' : '';
  btn.style.color = totCount ? '#15803d' : '';
}

function parseLegendaEntries(text, defaultPrefix, fallbackClass) {
  const byClass = {};
  const targetFallback = String(fallbackClass || getDocActiveClassCode()).trim().toUpperCase() || 'DEVITI-3A';
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let seq = 1;
  const pref = String(defaultPrefix || '3A').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || '3A';
  const put = (clsKey, code, name) => {
    if (!code || !name) return;
    const cKey = String(clsKey || targetFallback).trim().toUpperCase() || targetFallback;
    if (!byClass[cKey]) byClass[cKey] = {};
    byClass[cKey][String(code).trim().toUpperCase()] = name;
  };
  for (const rawLine of lines) {
    if (/^(codice_classe|codice_studente|cognome|n\.?\s*;)/i.test(rawLine)) continue;
    const cleanLine = rawLine.replace(/^"+|"+$/g, '');
    const parts = cleanLine.split(/[;,\t=]+/).map(p => p.trim().replace(/^"+|"+$/g, '')).filter(Boolean);
    if (parts.length >= 4 && /^[A-Z0-9_-]{3,}$/i.test(parts[0]) && /^[A-Z0-9_-]{2,}$/i.test(parts[1])) {
      // Formato CSV Legenda Privata: Classe;Codice_Studente;PIN;Cognome_Nome
      const rowCls = parts[0].toUpperCase();
      const code = parts[1].toUpperCase();
      const name = parts.slice(3).join(' ').trim();
      if (name && !/^\(non attivo\)$/i.test(name)) put(rowCls, code, name);
    } else if (parts.length >= 2 && /^[A-Z0-9]{1,8}[-_][0-9]{1,3}$/i.test(parts[0])) {
      const code = parts[0].toUpperCase();
      const name = parts.slice(1).join(' ').trim();
      if (name) put(targetFallback, code, name);
    } else if (parts.length >= 2 && /^[0-9]{1,2}$/.test(parts[0])) {
      const code = `${pref}-${String(Number(parts[0])).padStart(2, '0')}`;
      const name = parts.slice(1).join(' ').trim();
      if (name) put(targetFallback, code, name);
    } else {
      // Elenco alfabetico puro dal Registro Elettronico (solo Cognome Nome, una riga per alunno)
      const nameOnly = cleanLine.replace(/^\d+[\.\)\-\s]+/, '').trim();
      if (nameOnly) {
        const code = `${pref}-${String(seq).padStart(2, '0')}`;
        put(targetFallback, code, nameOnly);
        seq += 1;
      }
    }
  }
  return byClass;
}

function renderDocLegendaClassChips(activeCls) {
  const bar = document.getElementById('leg-saved-classes-bar');
  const chips = document.getElementById('leg-saved-classes-chips');
  if (!bar || !chips) return;
  const all = getAllLocalLegende();
  const keys = Object.keys(all).filter(k => all[k] && Object.keys(all[k]).length > 0).sort();
  if (!keys.length) {
    bar.classList.add('hidden');
    chips.innerHTML = '';
    return;
  }
  bar.classList.remove('hidden');
  chips.innerHTML = keys.map(k => {
    const cnt = Object.keys(all[k]).length;
    const isCur = k === activeCls;
    return `<button type="button" class="btn btn-sm ${isCur ? 'btn-primary' : ''}" style="font-family:monospace;font-size:11.5px;padding:4px 8px;" onclick="openDocLegendaModal('${escapeHtml(k)}')">${escapeHtml(k)} (${cnt})</button>`;
  }).join('');
}

function openDocLegendaModal(initialCls) {
  const modal = document.getElementById('modal-doc-legenda');
  if (!modal) return;
  const cls = String(initialCls || getDocActiveClassCode()).trim().toUpperCase() || 'DEVITI-3A';
  const lbl = document.getElementById('leg-cls-lbl');
  if (lbl) lbl.textContent = cls;
  const clsInp = document.getElementById('leg-cls-input');
  if (clsInp) clsInp.value = cls;
  const prefEl = document.getElementById('leg-prefix');
  if (prefEl) prefEl.value = cls.split('-').pop() || '3A';
  const map = getLocalLegendaMap(cls);
  const ta = document.getElementById('leg-textarea');
  if (ta) {
    ta.value = Object.entries(map)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, v]) => `${k};${v}`)
      .join('\n');
  }
  renderDocLegendaClassChips(cls);
  modal.classList.remove('hidden');
}

function onDocLegendaClassInputChange() {
  const clsInp = document.getElementById('leg-cls-input');
  if (!clsInp) return;
  const nextCls = String(clsInp.value || '').trim().toUpperCase();
  if (!nextCls) return;
  clsInp.value = nextCls;
  const lbl = document.getElementById('leg-cls-lbl');
  if (lbl) lbl.textContent = nextCls;
  const prefEl = document.getElementById('leg-prefix');
  if (prefEl) prefEl.value = nextCls.split('-').pop() || '3A';
  const ta = document.getElementById('leg-textarea');
  const existing = getLocalLegendaMap(nextCls);
  if (ta && !ta.value.trim() && Object.keys(existing).length) {
    ta.value = Object.entries(existing)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, v]) => `${k};${v}`)
      .join('\n');
  }
  renderDocLegendaClassChips(nextCls);
}

function closeDocLegendaModal() {
  const modal = document.getElementById('modal-doc-legenda');
  if (modal) modal.classList.add('hidden');
}

function importDocLegendaCsvFile(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const ta = document.getElementById('leg-textarea');
    const clsInp = document.getElementById('leg-cls-input');
    const prefEl = document.getElementById('leg-prefix');
    const lbl = document.getElementById('leg-cls-lbl');
    if (!ta) return;
    const content = String(reader.result || '').trim();
    const curCls = String((clsInp && clsInp.value) || getDocActiveClassCode()).trim().toUpperCase();
    const preview = parseLegendaEntries(content, prefEl?.value || '3A', curCls);
    const clsKeys = Object.keys(preview);
    if (clsKeys.length === 1 && clsKeys[0] !== curCls) {
      if (clsInp) clsInp.value = clsKeys[0];
      if (lbl) lbl.textContent = clsKeys[0];
      if (prefEl) prefEl.value = clsKeys[0].split('-').pop() || prefEl.value;
      ta.value = content;
      renderDocLegendaClassChips(clsKeys[0]);
    } else {
      ta.value = ta.value.trim() ? `${ta.value.trim()}\n${content}` : content;
    }
  };
  reader.readAsText(file, 'UTF-8');
  input.value = '';
}

function saveDocLegendaFromModal(mode) {
  const clsInp = document.getElementById('leg-cls-input');
  const targetCls = String((clsInp && clsInp.value) || getDocActiveClassCode()).trim().toUpperCase() || 'DEVITI-3A';
  const pref = document.getElementById('leg-prefix')?.value || targetCls.split('-').pop() || '3A';
  const text = document.getElementById('leg-textarea')?.value || '';
  const byClass = parseLegendaEntries(text, pref, targetCls);
  const all = getAllLocalLegende();
  const touchedClasses = Object.keys(byClass);
  let savedCount = 0;

  if (mode === 'replace') {
    const prevCount = all[targetCls] ? Object.keys(all[targetCls]).length : 0;
    const newMap = byClass[targetCls] || {};
    const newCount = Object.keys(newMap).length;
    if (prevCount > newCount && !confirm(`Sostituire l'elenco di ${targetCls} (${prevCount} → ${newCount} nomi)? Le altre classi salvate su questo PC NON verranno toccate.`)) {
      return;
    }
    all[targetCls] = newMap;
    savedCount = newCount;
    touchedClasses.filter(c => c !== targetCls).forEach(c => {
      all[c] = { ...(all[c] || {}), ...byClass[c] };
      savedCount += Object.keys(byClass[c]).length;
    });
  } else {
    // Modalità sicura MERGE: aggiunge/aggiorna senza mai azzerare gli altri nomi o le altre classi
    touchedClasses.forEach(c => {
      all[c] = { ...(all[c] || {}), ...byClass[c] };
      savedCount += Object.keys(byClass[c]).length;
    });
  }

  try { localStorage.setItem(DOC_LEGENDA_STORAGE_KEY, JSON.stringify(all)); } catch (_) {}
  closeDocLegendaModal();
  updateDocLegendaButton();
  loadClassProgress();
  const totNow = getTotalLocalLegendaCount();
  const clsNow = Object.keys(all).filter(k => all[k] && Object.keys(all[k]).length > 0).length;
  alert(`✅ Salvati ${savedCount} nominativi SOLO sul browser di questo PC (0 byte inviati al cloud).\nTotale in memoria locale: ${totNow} studenti su ${clsNow} classi.`);
}

function clearDocLegendaLocal() {
  const clsInp = document.getElementById('leg-cls-input');
  const targetCls = String((clsInp && clsInp.value) || getDocActiveClassCode()).trim().toUpperCase() || 'DEVITI-3A';
  if (!confirm(`Cancellare i nominativi salvati localmente SOLO per la classe ${targetCls}? Le altre classi resteranno intatte.`)) return;
  const all = getAllLocalLegende();
  delete all[targetCls];
  try { localStorage.setItem(DOC_LEGENDA_STORAGE_KEY, JSON.stringify(all)); } catch (_) {}
  closeDocLegendaModal();
  updateDocLegendaButton();
  loadClassProgress();
}

function downloadCsvLegenda() {
  const pins = state.docenteData.pins || [];
  const lines = ['Codice_Classe;Codice_Studente;PIN_Segreto_4_Cifre;Cognome_Nome_SOLO_REGISTRO_PRIVATO'];
  if (pins.length) {
    pins.forEach(p => lines.push(`${state.classCode};${p.codice_studente};${p.pin_code};${getLocalStudName(p.codice_studente)}`));
  } else {
    state.classCodes.forEach(c => lines.push(`${state.classCode};${c};(non attivo);${getLocalStudName(c)}`));
  }
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `Legenda_Privata_PIN_${state.classCode}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function populateDocAuditStudentFilter() {
  const sel = document.getElementById('doc-log-filter-stud');
  if (!sel) return;
  const cur = sel.value;
  const codes = Array.from(new Set((state.docenteData.audit_log || []).map(r => r.codice_studente).filter(Boolean))).sort();
  sel.innerHTML = '<option value="">Tutti gli studenti</option>' +
    codes.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(fmtStudPlain(c))}</option>`).join('');
  if (codes.includes(cur)) sel.value = cur;
}

function getFilteredDocAudit() {
  const rows = state.docenteData.audit_log || [];
  const fStud = document.getElementById('doc-log-filter-stud')?.value || '';
  const fCat = document.getElementById('doc-log-filter-cat')?.value || '';
  const fPer = document.getElementById('doc-log-filter-period')?.value || 'all';
  const now = Date.now();
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  return rows.filter(r => {
    if (fStud && r.codice_studente !== fStud) return false;
    if (fCat && r.categoria !== fCat) return false;
    if (fPer !== 'all' && r.created_at) {
      const ts = new Date(r.created_at).getTime();
      if (!isNaN(ts)) {
        if (fPer === 'today' && ts < todayStart.getTime()) return false;
        if (fPer === '7d' && ts < now - 7 * 86400000) return false;
        if (fPer === '30d' && ts < now - 30 * 86400000) return false;
      }
    }
    return true;
  });
}

function renderDocAuditLog() {
  const spaTbody = document.getElementById('doc-spa-tbody');
  const spaCnt = document.getElementById('doc-spa-count');
  if (spaTbody) {
    const LAB_ACTIONS = new Set([
      'LAB_SPA_K_CONSEGNA',
      'LAB_ATTO_DIVIDENDI_CONSEGNA',
      'LAB_GRANPREMIO_SPA_CONSEGNA',
      'LAB_RECUPERO_PD_CONSEGNA',
      'LAB_MAINCOURANTE_RACE',
      'LAB_CICLO_TURISMO_CONSEGNA',
      'LAB_CICLO_SPA_CONSEGNA',
      'LAB_MISSIONE_3AT_CONSEGNA',
      'LAB_SFIDA_NATALE_GRANT',
      'LAB_VARIAZIONI_SOCIETA_GAME',
      'LAB_PERCORSO_SPA_4AFM',
      'LAB_PERCORSO_TURISMO_3TUR'
    ]);
    const spaRows = (state.docenteData.audit_log || []).filter(r => LAB_ACTIONS.has(r.azione));
    if (spaCnt) spaCnt.textContent = `${spaRows.length} consegn${spaRows.length === 1 ? 'a' : 'e'}`;
    if (!spaRows.length) {
      spaTbody.innerHTML = '<tr><td colspan="3" style="color:var(--muted);">Nessuna consegna Laboratori (Sfida Natale Grant +1, Missione 3ª TUR, Main Courante, Cicli Animati, Gran Premio, Recupero PD) per questa classe.</td></tr>';
    } else {
      spaTbody.innerHTML = spaRows.map(r => `
        <tr>
          <td style="white-space:nowrap;font-size:11.5px;color:var(--muted);">${escapeHtml(fmtDateTimeIt(r.created_at))}</td>
          <td class="mono">${fmtStudHtml(r.codice_studente)}</td>
          <td style="font-size:12.5px;">${escapeHtml(r.descrizione)}</td>
        </tr>
      `).join('');
    }
  }

  const tbody = document.getElementById('doc-audit-tbody');
  const cnt = document.getElementById('doc-log-count');
  if (!tbody) return;
  const rows = getFilteredDocAudit();
  if (cnt) cnt.textContent = `${rows.length} eventi`;
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="color:var(--muted);">Nessun evento trovato con i filtri selezionati.</td></tr>';
    return;
  }
  const catStyle = {
    CREA: 'background:#dcfce7;color:#166534;',
    MODIFICA: 'background:#dbeafe;color:#1e40af;',
    ELIMINA: 'background:#fee2e2;color:#991b1b;font-weight:700;',
    DOCENTE: 'background:#f3e8ff;color:#6b21a8;'
  };
  tbody.innerHTML = rows.slice(0, 250).map(r => {
    const isDel = r.categoria === 'ELIMINA';
    return `
      <tr style="${isDel ? 'background:#fef2f2;' : ''}">
        <td style="white-space:nowrap;font-size:11.5px;color:var(--muted);">${escapeHtml(fmtDateTimeIt(r.created_at))}</td>
        <td class="mono">${fmtStudHtml(r.codice_studente)}</td>
        <td style="font-size:12px;color:var(--muted);">${escapeHtml(r.azienda_nome || '—')}</td>
        <td><span class="pill" style="${catStyle[r.categoria] || ''}">${isDel ? '⚠️ ' : ''}${escapeHtml(r.azione)}</span></td>
        <td style="font-size:12px;">${escapeHtml(r.descrizione)}</td>
        <td>
          ${r.restorable ? `<button class="btn btn-sm" style="padding:3px 8px;font-size:11px;border-color:#16a34a;color:#166534;" onclick="docRestoreAudit(${Number(r.id)})">↩️ Ripristina</button>` : '<span style="color:var(--muted);font-size:11px;">—</span>'}
        </td>
      </tr>
    `;
  }).join('');
}

async function docRestoreAudit(auditId) {
  if (!confirm('Vuoi ripristinare questo dato eliminato nel database dello studente?')) return;
  try {
    await apiDbPost({
      action: 'teacher_restore_audit',
      audit_id: auditId,
      codice_classe: state.classCode,
      teacher_pin: state.teacherPin
    });
    alert('✅ Dato ripristinato con successo!');
    await loadClassProgress();
  } catch (err) {
    alert('Errore ripristino: ' + err.message);
  }
}

let docInspectCache = { studCode: '', ops: [], azMap: {}, scadenzeCount: 0 };

async function openDocStudentDetail(studCode) {
  const modal = document.getElementById('modal-doc-student');
  const title = document.getElementById('doc-modal-title');
  const body = document.getElementById('doc-modal-body');
  if (!modal || !body) return;
  title.textContent = `👁️ Gestione Scritture Docente — ${fmtStudPlain(studCode)} (${state.classCode})`;
  body.innerHTML = '<div style="color:var(--muted);">Caricamento scritture dal Cloud...</div>';
  modal.classList.remove('hidden');
  try {
    const data = await apiDbPost({
      action: 'teacher_student_detail',
      codice_classe: state.classCode,
      codice_studente: studCode,
      teacher_pin: state.teacherPin
    });
    const ops = data.operazioni || [];
    const azMap = {};
    (data.aziende || []).forEach(a => { azMap[a.id] = a.ragione_sociale; });
    docInspectCache = { studCode, ops, azMap, scadenzeCount: (data.scadenze || []).length };
    renderDocStudentDetailList();
  } catch (err) {
    body.innerHTML = `<div style="color:var(--error);">Errore caricamento: ${escapeHtml(err.message)}</div>`;
  }
}

function renderDocStudentDetailList() {
  const body = document.getElementById('doc-modal-body');
  if (!body) return;
  const { studCode, ops, azMap, scadenzeCount } = docInspectCache;
  if (!ops.length) {
    body.innerHTML = '<div style="color:var(--muted);padding:12px;">Nessuna scrittura in Prima Nota salvata ancora da questo studente.</div>';
    return;
  }
  body.innerHTML = `
    <div style="font-size:12.5px;color:var(--muted);">Trovate <strong>${ops.length}</strong> scritture in Prima Nota e <strong>${scadenzeCount}</strong> F24. Puoi <strong>modificare</strong> o <strong>eliminare</strong> qualsiasi scrittura come docente (tracciato nella Scatola Nera).</div>
    <div id="doc-op-editor-wrap" class="hidden"></div>
    <div class="table-wrap">
      <table class="tbl" style="font-size:12px;">
        <thead><tr><th>Salvata il</th><th>Data Op.</th><th>Azienda</th><th>Caus.</th><th>Descrizione &amp; Righe Dare/Avere</th><th>Azioni Docente</th></tr></thead>
        <tbody>
          ${ops.map(op => {
            const righe = Array.isArray(op.righe) ? op.righe : [];
            const rHtml = righe.map(r => `<div>${Number(r.dare) > 0 ? '<strong style="color:#1e40af;">D</strong>' : '<strong style="color:#0f766e;">A</strong>'} ${escapeHtml(r.conto)} — <strong>${fmtEur(Number(r.dare) || Number(r.avere) || 0)}</strong></div>`).join('');
            return `<tr>
              <td style="white-space:nowrap;color:var(--muted);">${escapeHtml(fmtDateTimeIt(op.created_at))}</td>
              <td class="mono">${escapeHtml(op.data_operazione || '')}</td>
              <td>${escapeHtml(azMap[op.azienda_id] || 'Base')}</td>
              <td class="mono">${escapeHtml(op.causale || 'VR')}</td>
              <td><strong>${escapeHtml(op.descrizione)}</strong>${op.documento ? ` <span class="pill" style="font-size:10.5px;">${escapeHtml(op.documento)}</span>` : ''}<div style="margin-top:4px;font-size:11.5px;color:var(--muted);">${rHtml}</div></td>
              <td style="white-space:nowrap;">
                <button class="btn btn-sm" style="padding:4px 8px;font-size:11.5px;" onclick="openDocEditOp(${Number(op.id)})">✏️ Modifica</button>
                <button class="btn btn-sm" style="padding:4px 8px;font-size:11.5px;color:var(--error);border-color:#fca5a5;" onclick="docDeleteStudentOp(${Number(op.id)})" title="Elimina scrittura (ripristinabile dalla Scatola Nera)">🗑️</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function openDocEditOp(opId) {
  const wrap = document.getElementById('doc-op-editor-wrap');
  const op = (docInspectCache.ops || []).find(o => Number(o.id) === Number(opId));
  if (!wrap || !op) return;
  const righe = Array.isArray(op.righe) && op.righe.length ? op.righe : [{ conto: '', dare: 0, avere: 0 }, { conto: '', dare: 0, avere: 0 }];
  const contiOpts = (state.conti || []).map(c => `<option value="${escapeHtml(c.nome)}"></option>`).join('');
  wrap.classList.remove('hidden');
  wrap.innerHTML = `
    <div class="card stack" style="background:#eff6ff;border:2px solid var(--primary);padding:14px;margin-bottom:10px;">
      <div class="row-between">
        <strong style="color:var(--primary);">✏️ Modifica Scrittura #${op.id} (${escapeHtml(docInspectCache.studCode)})</strong>
        <button type="button" class="btn btn-sm" onclick="closeDocEditOp()">Annulla</button>
      </div>
      <datalist id="doc-edit-conti-list">${contiOpts}</datalist>
      <div class="row-wrap" style="gap:8px;">
        <div style="width:140px;"><label class="label" style="font-size:11px;">Data Operazione</label><input id="de-data" type="date" class="input mono" value="${escapeHtml(op.data_operazione || '2026-03-18')}" style="padding:5px 7px;" /></div>
        <div style="width:95px;"><label class="label" style="font-size:11px;">Causale</label><input id="de-caus" class="input mono" value="${escapeHtml(op.causale || 'VR')}" style="padding:5px 7px;" /></div>
        <div style="width:140px;"><label class="label" style="font-size:11px;">Documento</label><input id="de-doc" class="input" value="${escapeHtml(op.documento || '')}" placeholder="es. Fatt. n. 5" style="padding:5px 7px;" /></div>
        <div style="flex:1;min-width:200px;"><label class="label" style="font-size:11px;">Descrizione</label><input id="de-desc" class="input" value="${escapeHtml(op.descrizione || '')}" style="padding:5px 7px;" /></div>
      </div>
      <div class="stack" style="gap:6px;" id="de-rows"></div>
      <div class="row-between" style="flex-wrap:wrap;gap:8px;">
        <button type="button" class="btn btn-sm" onclick="addDocEditOpRow('',0,0)">➕ Aggiungi riga</button>
        <div id="de-balance" style="font-size:12.5px;font-weight:700;"></div>
        <button type="button" class="btn btn-primary btn-sm" onclick="saveDocEditOp(${Number(op.id)})">💾 Salva Modifica su Cloud</button>
      </div>
    </div>
  `;
  righe.forEach(r => addDocEditOpRow(r.conto || '', Number(r.dare) || 0, Number(r.avere) || 0));
  updateDocEditOpBalance();
  wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function addDocEditOpRow(conto, dare, avere) {
  const box = document.getElementById('de-rows');
  if (!box) return;
  const row = document.createElement('div');
  row.className = 'row-wrap de-row';
  row.style.cssText = 'gap:6px;align-items:center;';
  row.innerHTML = `
    <input class="input de-conto" list="doc-edit-conti-list" value="${escapeHtml(conto)}" placeholder="Nome conto..." style="flex:1;min-width:190px;padding:5px 8px;" />
    <input class="input mono de-dare" type="number" step="0.01" min="0" value="${dare > 0 ? dare : ''}" placeholder="Dare €" style="width:115px;padding:5px 8px;text-align:right;" oninput="updateDocEditOpBalance()" />
    <input class="input mono de-avere" type="number" step="0.01" min="0" value="${avere > 0 ? avere : ''}" placeholder="Avere €" style="width:115px;padding:5px 8px;text-align:right;" oninput="updateDocEditOpBalance()" />
    <button type="button" class="btn btn-sm" style="padding:4px 8px;color:var(--error);" onclick="this.parentElement.remove();updateDocEditOpBalance();">✕</button>
  `;
  box.appendChild(row);
}

function updateDocEditOpBalance() {
  const el = document.getElementById('de-balance');
  if (!el) return;
  let d = 0, a = 0;
  document.querySelectorAll('#de-rows .de-row').forEach(r => {
    d += Number(r.querySelector('.de-dare')?.value) || 0;
    a += Number(r.querySelector('.de-avere')?.value) || 0;
  });
  d = Math.round(d * 100) / 100;
  a = Math.round(a * 100) / 100;
  const ok = d > 0 && Math.abs(d - a) <= 0.01;
  el.style.color = ok ? 'var(--success)' : 'var(--error)';
  el.textContent = ok
    ? `✅ Quadra: Dare ${fmtEur(d)} = Avere ${fmtEur(a)}`
    : `⚠️ Sbilancio: Dare ${fmtEur(d)} ≠ Avere ${fmtEur(a)}`;
}

function closeDocEditOp() {
  const wrap = document.getElementById('doc-op-editor-wrap');
  if (wrap) { wrap.classList.add('hidden'); wrap.innerHTML = ''; }
}

async function saveDocEditOp(opId) {
  const righe = [];
  document.querySelectorAll('#de-rows .de-row').forEach(r => {
    const conto = (r.querySelector('.de-conto')?.value || '').trim();
    const dare = Math.round((Number(r.querySelector('.de-dare')?.value) || 0) * 100) / 100;
    const avere = Math.round((Number(r.querySelector('.de-avere')?.value) || 0) * 100) / 100;
    if (conto && (dare > 0 || avere > 0)) righe.push({ conto, dare, avere });
  });
  const totD = Math.round(righe.reduce((s, r) => s + r.dare, 0) * 100) / 100;
  const totA = Math.round(righe.reduce((s, r) => s + r.avere, 0) * 100) / 100;
  if (righe.length < 2 || totD <= 0 || Math.abs(totD - totA) > 0.01) {
    return alert(`La scrittura deve avere almeno 2 righe e quadrare (Dare ${fmtEur(totD)} vs Avere ${fmtEur(totA)}).`);
  }
  const opPrev = (docInspectCache.ops || []).find(o => Number(o.id) === Number(opId));
  try {
    await apiDbPost({
      action: 'teacher_update_operazione',
      codice_classe: state.classCode,
      codice_studente: docInspectCache.studCode,
      azienda_nome: (opPrev && docInspectCache.azMap[opPrev.azienda_id]) || '',
      teacher_pin: state.teacherPin,
      op: {
        id: opId,
        data_operazione: document.getElementById('de-data')?.value || '2026-03-18',
        causale: document.getElementById('de-caus')?.value || 'VR',
        documento: document.getElementById('de-doc')?.value || '',
        descrizione: document.getElementById('de-desc')?.value || 'Scrittura',
        righe
      }
    });
    alert('✅ Scrittura modificata su Supabase! Quando la studentessa ricarica la pagina vedrà subito la versione aggiornata.');
    await openDocStudentDetail(docInspectCache.studCode);
    await loadClassProgress();
  } catch (err) {
    alert('Errore modifica: ' + err.message);
  }
}

async function docDeleteStudentOp(opId) {
  const op = (docInspectCache.ops || []).find(o => Number(o.id) === Number(opId));
  if (!confirm(`Eliminare la scrittura "${op ? op.descrizione : opId}" di ${docInspectCache.studCode}? (Resterà comunque ripristinabile dalla Scatola Nera).`)) return;
  try {
    await apiDbPost({
      action: 'teacher_delete_operazione',
      codice_classe: state.classCode,
      codice_studente: docInspectCache.studCode,
      azienda_nome: (op && docInspectCache.azMap[op.azienda_id]) || '',
      id: opId,
      teacher_pin: state.teacherPin
    });
    await openDocStudentDetail(docInspectCache.studCode);
    await loadClassProgress();
  } catch (err) {
    alert('Errore eliminazione: ' + err.message);
  }
}

function closeDocStudentModal() {
  const modal = document.getElementById('modal-doc-student');
  if (modal) modal.classList.add('hidden');
}

function exportDocProgressCsv() {
  const list = state.docenteData.studenti || [];
  if (!list.length) { alert('Nessun dato da esportare.'); return; }
  const headers = ['Codice_Classe', 'Codice_Studente', 'Nominativo_Locale', 'PIN_Attivo', 'Aziende', 'N_Scritture', 'F24_Totali', 'F24_Versati', 'Ultima_Attivita'];
  const rows = list.map(s => [
    state.classCode, s.codice, getLocalStudName(s.codice), s.has_pin ? 'SI' : 'NO', (s.aziende || []).join(' | '),
    s.scritture, s.f24_totali, s.f24_versati, fmtDateTimeIt(s.ultima_attivita)
  ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'));
  const blob = new Blob(['\uFEFF' + [headers.join(';'), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `Riepilogo_ContaScuola_${state.classCode}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function exportDocAuditCsv() {
  const rows = getFilteredDocAudit();
  if (!rows.length) { alert('Nessun evento da esportare.'); return; }
  const headers = ['Data_Ora_Server', 'Classe', 'Studente', 'Nominativo_Locale', 'Azienda', 'Categoria', 'Azione', 'Dettaglio'];
  const lines = rows.map(r => [
    fmtDateTimeIt(r.created_at), state.classCode, r.codice_studente, getLocalStudName(r.codice_studente), r.azienda_nome || '',
    r.categoria, r.azione, r.descrizione
  ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'));
  const blob = new Blob(['\uFEFF' + [headers.join(';'), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `AuditLog_ContaScuola_${state.classCode}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function renderDocente() {
  updateCloudBadges();
  updateDocLegendaButton();
  if (state.currentView === 'docente') loadClassProgress();
}

// ============================================================================
// TUTOR SUPERMAN — CHIAMA /api/tutor (GEMINI) CON FALLBACK OFFLINE
// ============================================================================
function toggleTutorDrawer() { document.getElementById('tutor-drawer').classList.toggle('hidden'); }
function setTutorStyle(st) {
  state.tutorStyle = st;
  ['semplice','esempio','schema'].forEach(k => {
    document.getElementById('st-' + k).className = k === st ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  });
}
function initTutorWelcome() {
  const box = document.getElementById('tutor-messages');
  if (box.children.length) return;
  appendTutorBubble('bot', 'Ciao! Sono Superman, il tuo tutor di Partita Doppia. Chiedimi qualsiasi dubbio su Causali, Dare/Avere, IVA, F24 o Situazione Contabile!');
}
function appendTutorBubble(who, text) {
  const box = document.getElementById('tutor-messages');
  const div = document.createElement('div');
  div.className = who === 'user' ? 'bubble-user' : 'bubble-bot';
  const span = document.createElement('div');
  span.textContent = text;
  div.appendChild(span);
  if (who === 'bot') {
    const b = document.createElement('button');
    b.className = 'btn btn-sm';
    b.style.marginTop = '8px';
    b.textContent = '🔊 Ascolta';
    b.onclick = () => speakText(text, b);
    div.appendChild(b);
  }
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return div;
}

function buildLiveContext() {
  const az = getActiveAzienda();
  const causale = document.getElementById('pn-causale')?.value || 'VR';
  const righe = readPnRows().filter(r => r.conto || r.dare > 0 || r.avere > 0);
  const lines = [
    `Azienda simulata: ${az.ragione_sociale} (${az.forma_giuridica}, IVA ${az.periodicita_iva})`,
    `Vista attiva: ${state.currentView} • Causale selezionata: ${causale}`
  ];
  if (state.active3dObject) {
    lines.push(`Oggetto 3D Delightex attivo: ${state.active3dObject}`);
  }
  if (righe.length) {
    lines.push('Righe attualmente nel modulo Prima Nota:');
    righe.forEach(r => lines.push(`- ${r.conto || '(vuoto)'}: Dare ${r.dare}, Avere ${r.avere}`));
  }
  return lines.join('\n');
}

function offlineTutorReply(q) {
  const low = q.toLowerCase();
  if (low.includes('ritenut') || low.includes('parcell') || low.includes('1040') || low.includes('professionist')) {
    return 'Parcella Professionista & Ritenuta 20% (F24 cod. 1040):\n1. La Cassa previdenziale (4%) entra nella base imponibile IVA 22%, ma NON nella base della ritenuta.\n2. La ritenuta d\'acconto 20% si calcola SOLO sull\'onorario (mai su cassa o spese art. 15) e nasce al momento del pagamento (principio di cassa).\n\nAl pagamento:\nDARE: Debiti v/fornitori (totale parcella)\nAVERE: Debiti per ritenute da versare (20% onorario, F24 1040)\nAVERE: Banca X c/c (netto bonificato)';
  }
  if (low.includes('banca') || low.includes('cassa') || low.includes('denaro')) {
    return 'Regola Cassa e Banca:\n1. Denaro che ENTRA → DARE (VF+).\n2. Denaro che ESCE → AVERE (VF-).\nEsempio: paghi un fornitore € 500 con bonifico → Banca X c/c in AVERE € 500, Debiti v/fornitori in DARE € 500.';
  }
  if (low.includes('acquisto') || low.includes('fattura')) {
    return 'Schema Acquisto Merci € 1.000 + IVA 22%:\n\nDARE:\n- Merci c/acquisti: € 1.000,00\n- IVA ns/credito: € 220,00\nAVERE:\n- Debiti v/fornitori: € 1.220,00';
  }
  if (low.includes('cuneo') || low.includes('busta') || low.includes('stipend') || low.includes('personale') || low.includes('inail') || low.includes('addizional')) {
    return 'Il Cuneo Fiscale è la differenza tra il costo sostenuto dall\'azienda e lo stipendio netto che arriva al lavoratore (IRPEF 1001 + Addizionali 3802/3848 + INPS DM10 + INAIL).\n\nIn Partita Doppia:\nDARE: Salari e stipendi (lordo) + Oneri sociali (INPS + INAIL azienda)\nAVERE: Personale c/retribuzioni (netto), Debiti per ritenute da versare (1001+3802+3848), Istituti previdenziali INPS (DM10), Debiti v/INAIL.';
  }
  if (low.includes('iva') || low.includes('f24')) {
    return 'Liquidazione IVA & F24 Unificato:\n1. Confronti IVA ns/debito (vendite) con IVA ns/credito (acquisti) e il credito precedente.\n2. Se resta debito → Erario c/IVA (debito) in AVERE (+1% se trimestrale) e generi F24.\n3. Puoi versare singolarmente ogni tributo o tutta la delega F24 Unificata in un solo click!';
  }
  return 'Controlla sempre 3 cose:\n1. Denaro che entra = DARE, denaro che esce = AVERE.\n2. Costi = DARE, Ricavi = AVERE.\n3. Totale DARE deve sempre uguagliare Totale AVERE.';
}

function quickTutor(q) { document.getElementById('tutor-input').value = q; sendTutorMsg(); }

function askSupermanUnbalanced() {
  const righe = readPnRows();
  const totD = +(righe.reduce((s, r) => s + r.dare, 0)).toFixed(2);
  const totA = +(righe.reduce((s, r) => s + r.avere, 0)).toFixed(2);
  document.getElementById('tutor-drawer').classList.remove('hidden');
  quickTutor(`La mia scrittura in Prima Nota non quadra: Totale DARE ${fmtEur(totD)} e Totale AVERE ${fmtEur(totA)}. Mi aiuti a capire cosa manca?`);
}

async function sendTutorMsg() {
  const inp = document.getElementById('tutor-input');
  const btn = document.getElementById('tutor-send-btn');
  const text = inp.value.trim();
  if (!text) return;
  inp.value = '';
  appendTutorBubble('user', text);
  state.tutorHistory.push({ role: 'user', content: text });

  if (!state.geminiCloudReady) {
    const reply = offlineTutorReply(text);
    state.tutorHistory.push({ role: 'assistant', content: reply });
    appendTutorBubble('bot', reply);
    return;
  }

  btn.disabled = true;
  const loadingEl = appendTutorBubble('bot', 'Superman sta ragionando con Gemini...');
  try {
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: state.tutorHistory.slice(-8),
        stile: state.tutorStyle,
        contesto: buildLiveContext()
      })
    });
    const data = await res.json();
    loadingEl.remove();
    if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
    state.tutorHistory.push({ role: 'assistant', content: data.risposta });
    appendTutorBubble('bot', data.risposta);
  } catch (err) {
    loadingEl.remove();
    const fallback = offlineTutorReply(text) + `\n\n(Nota tecnica: ${err.message})`;
    appendTutorBubble('bot', fallback);
  } finally {
    btn.disabled = false;
  }
}

// ============================================================================
// BOOT & PWA INSTALL
// ============================================================================
function renderStats() {
  document.getElementById('sidebar-xp').textContent = `${state.xp} XP`;
  document.getElementById('sidebar-xp-bar').style.width = Math.min(100, Math.round(state.xp / 2)) + '%';
  document.getElementById('sidebar-stats').textContent = `${getActiveOps().length} scritture • ${state.completedExercises.length}/5 esercizi`;
}

function renderAll() {
  renderAziendaSelector();
  renderStats();
  renderPmsInbox();
  if (typeof renderAnagraficheView === 'function') renderAnagraficheView();
  renderMastriniAndGiornale();
  renderIvaSection();
  updatePersonaleCalc();
  if (typeof renderAllModuliOperativi === 'function') renderAllModuliOperativi();
  renderPianoContiView();
  renderPalestra();
  renderDocente();
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  document.getElementById('btn-install-pwa')?.classList.remove('hidden');
});

async function installPwa() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  document.getElementById('btn-install-pwa')?.classList.add('hidden');
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// ============================================================================
// AGENTE IA: REVISORE CONTABILE (STUDENTE) & AUDIT DIDATTICO (DOCENTE)
// ============================================================================
let lastClassAuditReport = null;

async function runStudentAuditorAgent() {
  const card = document.getElementById('auditor-student-card');
  const btn = document.getElementById('btn-auditor-student');
  if (!card) return;
  const az = (state.aziende || []).find((a) => a.id === state.activeAziendaId) || { nome: 'Azienda Attiva' };
  const ops = getActiveOps();
  const pendingPms = (state.pmsDocs || []).filter((d) => !d.contabilizzato);

  card.classList.remove('hidden');
  card.innerHTML = `<div style="font-size:13px;color:#3730a3;font-weight:700;">⏳ L'Agente Revisore sta ispezionando ${ops.length} scritture in Prima Nota, ${pendingPms.length} documenti in Coda PMS/SimulaMarket e le partite aperte di "${escapeHtml(az.nome)}"...</div>`;
  if (btn) btn.disabled = true;

  try {
    const res = await fetch('/api/auditor_agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'student_audit',
        azienda_nome: az.nome,
        operazioni: ops,
        pms_pending: pendingPms.map((d) => ({ numero: d.numero_documento, controparte: d.controparte, totale: d.totale_documento, direzione: d.direzione }))
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Errore Agente Revisore');
    const r = data.report || {};
    const k = data.kpi || {};
    const badgeColor = r.stato_generale === 'CRITICO' ? 'background:#fee2e2;color:#991b1b;' : (r.stato_generale === 'ATTENZIONE' ? 'background:#fef3c7;color:#92400e;' : 'background:#dcfce7;color:#166534;');
    const sevStyle = {
      ALTA: 'border-left:4px solid #dc2626;background:#fef2f2;',
      MEDIA: 'border-left:4px solid #f59e0b;background:#fffbeb;',
      INFO: 'border-left:4px solid #3b82f6;background:#eff6ff;'
    };

    card.innerHTML = `
      <div class="row-between" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:14.5px;color:#312e81;">🕵️‍♂️ Parere dell'Agente Revisore — ${escapeHtml(az.nome)}</strong>
          <span class="pill" style="${badgeColor}font-weight:800;">${escapeHtml(r.stato_generale || 'VERIFICATO')} · Qualità ${Number(r.punteggio_qualita || 0)}/100</span>
        </div>
        <button class="btn btn-sm" onclick="document.getElementById('auditor-student-card').classList.add('hidden')">✕ Chiudi</button>
      </div>
      <p style="margin:0 0 10px;font-size:13px;color:#1e293b;">${escapeHtml(r.sintesi || '')}</p>
      <div class="grid-4" style="margin-bottom:10px;font-size:12px;">
        <div style="background:#fff;border:1px solid var(--border);border-radius:9px;padding:7px;text-align:center;"><div style="color:var(--muted);">Scritture</div><strong>${k.tot_scritture || 0}</strong></div>
        <div style="background:#fff;border:1px solid var(--border);border-radius:9px;padding:7px;text-align:center;"><div style="color:var(--muted);">Coda PMS/Market</div><strong>${k.coda_pms_da_registrare || 0} da reg.</strong></div>
        <div style="background:#fff;border:1px solid var(--border);border-radius:9px;padding:7px;text-align:center;"><div style="color:var(--muted);">Debiti Forn. Aperti</div><strong>€ ${Number(k.debiti_fornitori_aperti || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</strong></div>
        <div style="background:#fff;border:1px solid var(--border);border-radius:9px;padding:7px;text-align:center;"><div style="color:var(--muted);">Saldo IVA</div><strong>€ ${Number(k.saldo_iva || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</strong></div>
      </div>
      <div class="stack" style="gap:6px;margin-bottom:9px;">
        ${(r.rilievi || []).map((f) => `
          <div style="${sevStyle[f.gravita] || sevStyle.INFO}padding:8px 10px;border-radius:8px;font-size:12.5px;">
            <strong>[${escapeHtml(f.gravita || 'INFO')}] ${escapeHtml(f.titolo || '')}</strong><br/>
            <span>${escapeHtml(f.consiglio || '')}</span>
          </div>
        `).join('')}
      </div>
      <div style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:9px;padding:8px 11px;font-size:12.5px;color:#312e81;">
        <strong>🎯 Prossimo passo consigliato:</strong> ${escapeHtml(r.prossimo_passo || '')}
      </div>
    `;
  } catch (err) {
    card.innerHTML = `<div style="color:var(--error);font-size:13px;font-weight:700;">❌ ${escapeHtml(err.message)}</div>`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function runClassAuditorAgent() {
  const card = document.getElementById('auditor-class-card');
  const btn = document.getElementById('btn-auditor-class');
  if (!card) return;
  const cls = (document.getElementById('doc-class-input')?.value || state.cloud.codiceClasse || 'CLASSE').trim().toUpperCase();
  const logs = (state.docenteData && Array.isArray(state.docenteData.audit_log)) ? state.docenteData.audit_log : [];

  card.classList.remove('hidden');
  card.innerHTML = `<div style="font-size:13px;color:#3730a3;font-weight:700;">⏳ L'Agente Co-Docente sta analizzando ${logs.length} eventi anonimi della classe ${escapeHtml(cls)} (100% GDPR Privacy-by-Design, zero nomi reali inviati)...</div>`;
  if (btn) btn.disabled = true;

  try {
    const res = await fetch('/api/auditor_agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'class_audit',
        codice_classe: cls,
        logs: logs.slice(0, 120).map((l) => ({
          codice_studente: l.codice_studente,
          azione: l.azione,
          categoria: l.categoria,
          descrizione: l.descrizione,
          created_at: l.created_at
        }))
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Errore Audit IA Classe');
    lastClassAuditReport = { cls, ...data };
    const r = data.report || {};
    const s = data.stats || {};

    card.innerHTML = `
      <div class="row-between" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:14.5px;color:#312e81;">🤖 Report Audit Didattico IA — Classe ${escapeHtml(cls)}</strong>
          <span class="pill pill-ok">${s.studenti_attivi || 0} codici attivi · ${s.tot_eventi || 0} eventi${s.voto_medio_lab ? ` · Media Lab ${s.voto_medio_lab}/10` : ''}</span>
        </div>
        <div class="row-wrap" style="gap:6px;">
          <button class="btn btn-sm" onclick="downloadClassAuditDoc()">📄 Scarica Report (.doc)</button>
          <button class="btn btn-sm" onclick="document.getElementById('auditor-class-card').classList.add('hidden')">✕ Chiudi</button>
        </div>
      </div>
      <p style="margin:0 0 10px;font-size:13px;color:#1e293b;">${escapeHtml(r.sintesi_classe || '')}</p>
      <div class="grid-2" style="gap:10px;font-size:12.5px;margin-bottom:10px;">
        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:9px 11px;">
          <strong style="color:#166534;">✅ Punti di Forza rilevati</strong>
          <ul style="margin:5px 0 0;padding-left:18px;">${(r.punti_forza || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
        </div>
        <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:9px 11px;">
          <strong style="color:#92400e;">⚠️ Top Criticità su cui intervenire</strong>
          <ul style="margin:5px 0 0;padding-left:18px;">${(r.top_criticita || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
        </div>
      </div>
      <div class="grid-2" style="gap:10px;font-size:12.5px;">
        <div style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:10px;padding:9px 11px;">
          <strong style="color:#312e81;">📚 Piano Lezione di Recupero Consigliato</strong>
          <ul style="margin:5px 0 0;padding-left:18px;">${(r.piano_lezione_recupero || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
        </div>
        <div style="background:#fff;border:1px solid var(--border);border-radius:10px;padding:9px 11px;">
          <strong style="color:#334155;">🔎 Codici Anonimi da Monitorare</strong>
          <div style="margin-top:5px;">${(r.attenzione_codici || []).length ? (r.attenzione_codici || []).map((c) => `<span class="pill" style="margin:2px;">${escapeHtml(c)}</span>`).join('') : '<span style="color:var(--muted);">Nessun codice critico segnalato.</span>'}</div>
        </div>
      </div>
    `;
  } catch (err) {
    card.innerHTML = `<div style="color:var(--error);font-size:13px;font-weight:700;">❌ ${escapeHtml(err.message)}</div>`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

function downloadClassAuditDoc() {
  if (!lastClassAuditReport) return;
  const { cls, stats, report } = lastClassAuditReport;
  const today = new Date().toLocaleDateString('it-IT');
  const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="it"><head><meta charset="UTF-8" /><style>body{font-family:Georgia,serif;margin:24px;color:#111827;line-height:1.55;}h1{color:#1e3a8a;border-bottom:2px solid #1e3a8a;padding-bottom:6px;}h2{color:#0f766e;margin-top:14px;}</style></head><body>
    <h1>Report Audit Didattico IA — Classe ${escapeHtml(cls)}</h1>
    <p><strong>Data:</strong> ${today} · <strong>Codici Studente Attivi:</strong> ${stats.studenti_attivi || 0} · <strong>Eventi Analizzati:</strong> ${stats.tot_eventi || 0} · <strong>GDPR:</strong> Dati 100% pseudonimizzati</p>
    <h2>1. Sintesi Andamento Classe</h2><p>${escapeHtml(report.sintesi_classe || '')}</p>
    <h2>2. Punti di Forza</h2><ul>${(report.punti_forza || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
    <h2>3. Principali Criticità Contabili / Operative</h2><ul>${(report.top_criticita || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
    <h2>4. Piano Lezione di Recupero Consigliato</h2><ul>${(report.piano_lezione_recupero || []).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
    <h2>5. Codici Anonimi da Supportare</h2><p>${(report.attenzione_codici || []).join(', ') || 'Nessuno'}</p>
  </body></html>`;
  const blob = new Blob(['\ufeff' + html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `Report_Audit_Classe_${cls}.doc`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

window.addEventListener('DOMContentLoaded', () => {
  loadUdlPrefs();
  checkCloudHealth();
  checkGeminiHealth();
});
