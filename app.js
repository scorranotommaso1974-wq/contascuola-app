// ============================================================================
// ContaScuola App v2 — Motore Applicativo PWA
// - Piano dei Conti ITE (~78 conti) con ricerca istantanea + navigazione tastiera
// - Persistenza automatica localStorage + Connettore reale Supabase REST
// - Tutor AI "Superman" collegato a /api/tutor (Google Gemini) + fallback offline
// ============================================================================

const STORAGE_DATA_KEY = 'contascuola_pwa_v2_data';
const STORAGE_SB_KEY   = 'contascuola_pwa_v2_supabase';
const STORAGE_UDL_KEY  = 'contascuola_pwa_v2_udl';

const SCENARIOS = [
  {
    data: '2026-03-10',
    desc: 'Ricevuta fattura n. 14 per acquisto merci (+ IVA 22%)',
    doc: 'Fatt. n. 14',
    righe: [
      { conto: 'Merci c/acquisti', dare: 1000, avere: 0 },
      { conto: 'IVA ns/credito', dare: 220, avere: 0 },
      { conto: 'Debiti v/fornitori', dare: 0, avere: 1220 }
    ]
  },
  {
    data: '2026-03-14',
    desc: 'Emessa fattura n. 21 per vendita merci (+ IVA 22%)',
    doc: 'Fatt. n. 21',
    righe: [
      { conto: 'Crediti v/clienti', dare: 3050, avere: 0 },
      { conto: 'Merci c/vendite', dare: 0, avere: 2500 },
      { conto: 'IVA ns/debito', dare: 0, avere: 550 }
    ]
  },
  {
    data: '2026-03-18',
    desc: 'Pagata fattura n. 14 al fornitore con bonifico bancario',
    doc: 'Bonifico #402',
    righe: [
      { conto: 'Debiti v/fornitori', dare: 1220, avere: 0 },
      { conto: 'Banca X c/c', dare: 0, avere: 1220 }
    ]
  },
  {
    data: '2026-03-20',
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

const DEFAULT_OPS = [
  {
    id: 1001, data: '2026-03-02', desc: 'Costituzione società e versamento iniziale', doc: 'Atto cost.',
    righe: [
      { conto: 'Banca X c/c', dare: 25000, avere: 0 },
      { conto: 'Capitale sociale', dare: 0, avere: 25000 }
    ]
  },
  {
    id: 1002, data: '2026-03-05', desc: 'Vendita merci fatt. n. 10 (+ IVA 22%)', doc: 'Fatt. n. 10',
    righe: [
      { conto: 'Crediti v/clienti', dare: 2440, avere: 0 },
      { conto: 'Merci c/vendite', dare: 0, avere: 2000 },
      { conto: 'IVA ns/debito', dare: 0, avere: 440 }
    ]
  },
  {
    id: 1003, data: '2026-03-08', desc: 'Acquisto merci fatt. n. 5 (+ IVA 22%)', doc: 'Fatt. n. 5',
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
  studentCode: '3A-07',
  schoolName: 'I.T.E. "A. De Viti De Marco" — Casarano (LE)',
  regimeIva: 'mensile',
  creditoIvaPrec: 80,
  xp: 40,
  completedExercises: [],
  conti: [...(window.PIANO_CONTI_ITE || [])],
  operazioni: [...DEFAULT_OPS],
  scadenzeF24: [],
  classCodes: ['3A-01','3A-02','3A-03','3A-04','3A-05','3A-06','3A-07','3A-08'],
  tutorStyle: 'semplice',
  tutorHistory: [],
  geminiCloudReady: false,
  geminiModel: 'gemini-2.5-flash',
  supabase: { url: '', key: '', connected: false },
  currentView: 'primanota',
  palFilter: 'tutti',
  palIndex: 0
};

let deferredInstallPrompt = null;

// ============================================================================
// UTILITY & PERSISTENZA LOCALE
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
function speakText(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'it-IT';
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}
function stopTTS() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function saveLocalState() {
  try {
    const payload = {
      regimeIva: state.regimeIva,
      creditoIvaPrec: state.creditoIvaPrec,
      xp: state.xp,
      completedExercises: state.completedExercises,
      operazioni: state.operazioni,
      scadenzeF24: state.scadenzeF24,
      customConti: state.conti.filter(c => c.custom),
      classCodes: state.classCodes
    };
    localStorage.setItem(STORAGE_DATA_KEY + '_' + state.classCode + '_' + state.studentCode, JSON.stringify(payload));
  } catch (_) {}
}

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_DATA_KEY + '_' + state.classCode + '_' + state.studentCode);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (d.regimeIva) state.regimeIva = d.regimeIva;
    if (typeof d.creditoIvaPrec === 'number') state.creditoIvaPrec = d.creditoIvaPrec;
    if (typeof d.xp === 'number') state.xp = d.xp;
    if (Array.isArray(d.completedExercises)) state.completedExercises = d.completedExercises;
    if (Array.isArray(d.operazioni) && d.operazioni.length) state.operazioni = d.operazioni;
    if (Array.isArray(d.scadenzeF24)) state.scadenzeF24 = d.scadenzeF24;
    if (Array.isArray(d.classCodes) && d.classCodes.length) state.classCodes = d.classCodes;
    if (Array.isArray(d.customConti)) {
      d.customConti.forEach(cc => {
        if (!state.conti.some(x => x.nome.toLowerCase() === cc.nome.toLowerCase())) state.conti.push(cc);
      });
    }
  } catch (_) {}
}

// ============================================================================
// CONNETTORE REALE SUPABASE (REST API — SCHEMA contascuola_app)
// ============================================================================
function sbHeaders(extra = {}) {
  return Object.assign({
    'Content-Type': 'application/json',
    'apikey': state.supabase.key,
    'Authorization': 'Bearer ' + state.supabase.key,
    'Accept-Profile': 'contascuola_app',
    'Content-Profile': 'contascuola_app',
    'Prefer': 'return=representation'
  }, extra);
}

async function sbRequest(table, method = 'GET', query = '', body = null) {
  const base = state.supabase.url.replace(/\/+$/, '');
  const url = `${base}/rest/v1/${table}${query ? '?' + query : ''}`;
  const res = await fetch(url, {
    method,
    headers: sbHeaders(),
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Supabase ${res.status}: ${txt.slice(0, 180)}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : [];
}

function loadSavedSupabaseConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_SB_KEY);
    if (!raw) return;
    const cfg = JSON.parse(raw);
    if (cfg.url && cfg.key) {
      state.supabase = { url: cfg.url, key: cfg.key, connected: true };
      const uEl = document.getElementById('sb-url');
      const kEl = document.getElementById('sb-key');
      if (uEl) uEl.value = cfg.url;
      if (kEl) kEl.value = cfg.key;
    }
  } catch (_) {}
  updateCloudBadges();
}

function updateCloudBadges() {
  const ok = state.supabase.connected;
  const txt = ok ? 'Cloud Supabase ✓' : 'Demo Locale';
  const cls = ok ? 'pill pill-ok' : 'pill';
  ['login-cloud-pill', 'hdr-sync-badge', 'doc-cloud-status'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.textContent = txt; el.className = cls; }
  });
}

async function connectSupabase() {
  const url = (document.getElementById('sb-url').value || '').trim().replace(/\/+$/, '');
  const key = (document.getElementById('sb-key').value || '').trim();
  const fb = document.getElementById('sb-feedback');
  fb.classList.remove('hidden');

  if (!url || !key) {
    fb.style.background = 'var(--error-soft)'; fb.style.color = 'var(--error)';
    fb.textContent = 'Inserisci sia Supabase URL sia la Anon Key pubblica.';
    return;
  }

  state.supabase = { url, key, connected: false };
  fb.style.background = 'var(--primary-soft)'; fb.style.color = 'var(--primary)';
  fb.textContent = 'Verifica connessione allo schema contascuola_app...';

  try {
    await sbRequest('operazioni', 'GET', 'select=id&limit=1');
    state.supabase.connected = true;
    localStorage.setItem(STORAGE_SB_KEY, JSON.stringify({ url, key }));
    updateCloudBadges();
    await syncFromSupabase();
    fb.style.background = 'var(--success-soft)'; fb.style.color = 'var(--success)';
    fb.textContent = '✅ Connesso a Supabase (schema contascuola_app)! Dati sincronizzati.';
  } catch (err) {
    state.supabase.connected = false;
    updateCloudBadges();
    fb.style.background = 'var(--error-soft)'; fb.style.color = 'var(--error)';
    fb.textContent = '❌ Connessione fallita: ' + err.message + ' — Controlla Exposed Schemas = contascuola_app.';
  }
}

function disconnectSupabase() {
  state.supabase = { url: '', key: '', connected: false };
  localStorage.removeItem(STORAGE_SB_KEY);
  updateCloudBadges();
  const fb = document.getElementById('sb-feedback');
  fb.classList.remove('hidden');
  fb.style.background = 'var(--surface-alt)'; fb.style.color = 'var(--muted)';
  fb.textContent = 'Modalità Demo Locale ripristinata.';
}

async function syncFromSupabase() {
  if (!state.supabase.connected) return;
  try {
    const q = `codice_classe=eq.${encodeURIComponent(state.classCode)}&codice_studente=eq.${encodeURIComponent(state.studentCode)}&order=data_operazione.asc,id.asc`;
    const [ops, f24s, contiDb] = await Promise.all([
      sbRequest('operazioni', 'GET', q),
      sbRequest('scadenze_fiscali', 'GET', `codice_classe=eq.${encodeURIComponent(state.classCode)}&codice_studente=eq.${encodeURIComponent(state.studentCode)}&order=id.desc`),
      sbRequest('conti', 'GET', `or=(codice_classe.eq.STANDARD,codice_classe.eq.${encodeURIComponent(state.classCode)})`)
    ]);
    if (Array.isArray(ops) && ops.length) {
      state.operazioni = ops.map(o => ({
        id: o.id, data: o.data_operazione, desc: o.descrizione, doc: o.documento || '', righe: o.righe || []
      }));
    }
    if (Array.isArray(f24s)) {
      state.scadenzeF24 = f24s.map(f => ({
        id: f.id, codice: f.codice_tributo, descrizione: f.descrizione, scadenza: f.scadenza,
        regime: f.regime, importo: Number(f.importo), versato: Boolean(f.versato)
      }));
    }
    if (Array.isArray(contiDb)) {
      contiDb.forEach(c => {
        if (!state.conti.some(x => x.nome.toLowerCase() === c.nome.toLowerCase())) {
          state.conti.push({ codice: c.codice, nome: c.nome, nat: c.nat, sez: c.sez, gruppo: c.gruppo || 'Scuola', custom: true });
        }
      });
    }
    renderAll();
  } catch (err) {
    console.warn('[ContaScuola] syncFromSupabase warning:', err.message);
  }
}

async function sbPushOperazione(op) {
  if (!state.supabase.connected) return;
  try {
    await sbRequest('operazioni', 'POST', '', {
      id: op.id,
      codice_classe: state.classCode,
      codice_studente: state.studentCode,
      data_operazione: op.data,
      descrizione: op.desc,
      documento: op.doc || null,
      righe: op.righe
    });
  } catch (err) { console.warn('[ContaScuola] sbPushOperazione:', err.message); }
}

async function sbPushScadenza(f) {
  if (!state.supabase.connected) return;
  try {
    await sbRequest('scadenze_fiscali', 'POST', '', {
      id: f.id,
      codice_classe: state.classCode,
      codice_studente: state.studentCode,
      codice_tributo: f.codice,
      descrizione: f.descrizione,
      scadenza: f.scadenza,
      regime: f.regime,
      importo: f.importo,
      versato: f.versato
    });
  } catch (err) { console.warn('[ContaScuola] sbPushScadenza:', err.message); }
}

async function sbMarkScadenzaVersata(id) {
  if (!state.supabase.connected) return;
  try {
    await sbRequest('scadenze_fiscali', 'PATCH', `id=eq.${id}`, { versato: true });
  } catch (err) { console.warn('[ContaScuola] sbMarkScadenzaVersata:', err.message); }
}

async function sbPushConto(c) {
  if (!state.supabase.connected) return;
  try {
    await sbRequest('conti', 'POST', '', {
      codice_classe: state.classCode,
      codice: c.codice,
      nome: c.nome,
      nat: c.nat,
      sez: c.sez,
      gruppo: c.gruppo || 'Personalizzato'
    });
  } catch (err) { console.warn('[ContaScuola] sbPushConto:', err.message); }
}

// ============================================================================
// CHECK GEMINI /api/tutor SU VERCEL
// ============================================================================
async function checkGeminiHealth() {
  const loginPill = document.getElementById('login-ai-pill');
  const docStatus = document.getElementById('doc-ai-status');
  const engineLbl = document.getElementById('tutor-engine-lbl');
  try {
    const res = await fetch('/api/tutor', { method: 'GET' });
    if (res.ok) {
      const data = await res.json();
      if (data.configured) {
        state.geminiCloudReady = true;
        state.geminiModel = data.model || 'gemini-2.5-flash';
        if (loginPill) { loginPill.textContent = 'Gemini Cloud ✓'; loginPill.className = 'pill pill-ok'; }
        if (docStatus) { docStatus.textContent = `Attivo (${state.geminiModel})`; docStatus.className = 'pill pill-ok'; }
        if (engineLbl) engineLbl.textContent = `Gemini (${state.geminiModel}) • Regole IT`;
        return;
      }
    }
  } catch (_) {}
  state.geminiCloudReady = false;
  if (loginPill) { loginPill.textContent = 'Tutor Offline (aggiungi GEMINI_API_KEY su Vercel)'; loginPill.className = 'pill'; }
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
  state.role = role;
  if (role === 'studente') {
    state.classCode = (document.getElementById('inp-class-code').value || 'DEVITI-3A').trim().toUpperCase();
    state.studentCode = (document.getElementById('inp-student-code').value || '3A-07').trim().toUpperCase();
    document.getElementById('hdr-role-badge').textContent = state.studentCode;
  } else {
    state.schoolName = (document.getElementById('inp-school-name').value || 'Istituto Scolastico').trim();
    state.classCode = (document.getElementById('inp-teacher-class').value || 'DEVITI-3A').trim().toUpperCase();
    document.getElementById('hdr-role-badge').textContent = 'DOCENTE';
  }
  loadLocalState();
  document.getElementById('screen-login').classList.add('hidden');
  document.getElementById('screen-app').classList.remove('hidden');
  updateCompanyHeader();
  initPrimaNotaRows();
  renderAll();
  switchView(role === 'docente' ? 'docente' : 'primanota');
  initTutorWelcome();
  if (state.supabase.connected) await syncFromSupabase();
}

function logoutToLogin() {
  stopTTS();
  document.getElementById('screen-app').classList.add('hidden');
  document.getElementById('screen-login').classList.remove('hidden');
  document.getElementById('tutor-drawer').classList.add('hidden');
}

function updateCompanyHeader() {
  const regLabel = state.regimeIva === 'mensile' ? 'Mensile' : (state.regimeIva === 'trimestrale' ? 'Trimestrale (+1%)' : 'Annuale');
  document.getElementById('hdr-company').textContent = `Salento Tech S.r.l. • Classe ${state.classCode} • IVA ${regLabel}`;
}

function switchView(view) {
  state.currentView = view;
  ['primanota','mastrini','iva','conti','palestra','docente'].forEach(v => {
    document.getElementById('view-' + v).classList.toggle('hidden', v !== view);
  });
  document.querySelectorAll('.nav-btn, .mob-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.nav === view);
  });
  if (view === 'mastrini') renderMastriniAndGiornale();
  if (view === 'iva') renderIvaSection();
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

// ============================================================================
// PRIMA NOTA + AUTOCOMPLETE PIANO DEI CONTI + CALCOLATRICE IVA
// ============================================================================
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
  addPnRow({ conto: 'Merci c/acquisti' });
  addPnRow({ conto: 'Debiti v/fornitori' });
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
    <div>
      <span class="pn-badge nat-badge nat-${meta.nat}">${meta.nat} · ${meta.sez}</span>
    </div>
    <input type="number" step="0.01" min="0" placeholder="Dare" value="${prefill.dare || ''}" class="input pn-dare tabular-nums" style="text-align:right;" oninput="updateBalance()" />
    <input type="number" step="0.01" min="0" placeholder="Avere" value="${prefill.avere || ''}" class="input pn-avere tabular-nums" style="text-align:right;" oninput="updateBalance()" />
    <button type="button" class="btn btn-sm" style="padding:6px;" onclick="removePnRow(this)" title="Rimuovi riga">✕</button>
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
    currentMatches = state.conti.filter(c =>
      !q || c.nome.toLowerCase().includes(q) || c.codice.toLowerCase().includes(q) || (c.gruppo || '').toLowerCase().includes(q)
    ).slice(0, 12);

    if (!currentMatches.length) {
      list.innerHTML = '<div class="ac-item" style="color:var(--muted);cursor:default;">Nessun conto trovato (puoi aggiungerlo in Piano dei Conti)</div>';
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
      el.addEventListener('mousedown', (e) => {
        e.preventDefault();
        pick(Number(el.dataset.idx));
      });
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
  inp.addEventListener('blur', () => setTimeout(() => list.classList.add('hidden'), 140));
  inp.addEventListener('keydown', (e) => {
    if (list.classList.contains('hidden')) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIdx = Math.min(currentMatches.length - 1, activeIdx + 1);
      highlight();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIdx = Math.max(0, activeIdx - 1);
      highlight();
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      pick(activeIdx);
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
    dare: parseFloat(r.querySelector('.pn-dare').value) || 0,
    avere: parseFloat(r.querySelector('.pn-avere').value) || 0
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
  document.getElementById('pn-desc').value = sc.desc;
  document.getElementById('pn-doc').value = sc.doc;
  const box = document.getElementById('pn-rows');
  box.innerHTML = '';
  sc.righe.forEach(r => addPnRow(r));
  showPnFeedback('Scenario caricato! Verifica conti e bilancia, poi clicca "Registra in Prima Nota".', 'info');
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
  const data = document.getElementById('pn-data').value || '2026-03-18';
  const desc = (document.getElementById('pn-desc').value || '').trim();
  const doc = (document.getElementById('pn-doc').value || '').trim();
  const righe = readPnRows().filter(r => r.conto && (r.dare > 0 || r.avere > 0));
  const totD = +(righe.reduce((s, r) => s + r.dare, 0)).toFixed(2);
  const totA = +(righe.reduce((s, r) => s + r.avere, 0)).toFixed(2);

  if (!desc) return showPnFeedback('Inserisci la descrizione dell\'operazione.', 'err');
  if (righe.length < 2) return showPnFeedback('Servono almeno 2 righe con conto e importo.', 'err');
  if (Math.abs(totD - totA) >= 0.01) return showPnFeedback('La scrittura non quadra: Totale DARE deve uguagliare Totale AVERE.', 'err');

  const op = { id: Date.now(), data, desc, doc, righe };
  state.operazioni.push(op);
  state.xp += 20;
  saveLocalState();
  await sbPushOperazione(op);

  document.getElementById('pn-desc').value = '';
  document.getElementById('pn-doc').value = '';
  initPrimaNotaRows();
  renderAll();
  showPnFeedback(state.supabase.connected ? '✅ Registrata e salvata su Supabase (+20 XP).' : '✅ Scrittura registrata in locale (+20 XP).', 'ok');
}

// ============================================================================
// PIANO DEI CONTI VIEW & CUSTOM ACCOUNTS
// ============================================================================
function renderPianoContiView() {
  const q = (document.getElementById('conti-search')?.value || '').trim().toLowerCase();
  const filtered = state.conti.filter(c =>
    !q || c.codice.toLowerCase().includes(q) || c.nome.toLowerCase().includes(q) || (c.gruppo || '').toLowerCase().includes(q)
  );
  document.getElementById('conti-count-subtitle').textContent = `${filtered.length} di ${state.conti.length} conti disponibili per la ricerca istantanea in Prima Nota.`;
  document.getElementById('conti-tbody').innerHTML = filtered.map(c => `
    <tr>
      <td class="mono">${escapeHtml(c.codice)}</td>
      <td><strong>${escapeHtml(c.nome)}</strong></td>
      <td style="color:var(--muted);">${escapeHtml(c.gruppo || 'Personalizzato')}</td>
      <td><span class="nat-badge nat-${c.nat}">${c.nat} · ${c.sez}</span></td>
    </tr>
  `).join('');
}

async function addCustomConto() {
  const codice = (document.getElementById('new-conto-codice').value || '').trim() || '99.01';
  const nome = (document.getElementById('new-conto-nome').value || '').trim();
  const [nat, sez] = (document.getElementById('new-conto-nat').value || 'COSTO|D').split('|');
  if (!nome) return alert('Inserisci il nome del nuovo conto.');
  if (state.conti.some(c => c.nome.toLowerCase() === nome.toLowerCase())) {
    return alert('Questo conto esiste già nel Piano dei Conti.');
  }
  const c = { codice, nome, nat, sez, gruppo: 'Personalizzato', custom: true };
  state.conti.push(c);
  state.conti.sort((a, b) => a.codice.localeCompare(b.codice));
  saveLocalState();
  await sbPushConto(c);
  document.getElementById('new-conto-codice').value = '';
  document.getElementById('new-conto-nome').value = '';
  renderPianoContiView();
}

// ============================================================================
// MASTRINI T-ACCOUNT & GIORNALE
// ============================================================================
function setMastroSub(sub) {
  const isT = sub === 'taccount';
  document.getElementById('mastro-taccount-grid').classList.toggle('hidden', !isT);
  document.getElementById('mastro-giornale-box').classList.toggle('hidden', isT);
  document.getElementById('sub-taccount').className = isT ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  document.getElementById('sub-giornale').className = !isT ? 'btn btn-primary btn-sm' : 'btn btn-sm';
}

function computeMastrini() {
  const map = {};
  state.operazioni.forEach(op => {
    op.righe.forEach(r => {
      if (!map[r.conto]) map[r.conto] = { conto: r.conto, dare: [], avere: [], totD: 0, totA: 0 };
      if (r.dare > 0) { map[r.conto].dare.push({ data: op.data, val: r.dare }); map[r.conto].totD += r.dare; }
      if (r.avere > 0) { map[r.conto].avere.push({ data: op.data, val: r.avere }); map[r.conto].totA += r.avere; }
    });
  });
  return Object.values(map);
}

function renderMastriniAndGiornale() {
  const mastrini = computeMastrini();
  document.getElementById('mastro-taccount-grid').innerHTML = mastrini.map(m => {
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
          <span style="color:var(--muted);">Sez. normale: ${meta.sez}</span>
          <strong class="tabular-nums" style="color:var(--primary);">${saldoTxt}</strong>
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('giornale-tbody').innerHTML = state.operazioni.flatMap(op => op.righe.map((r, i) => `
    <tr>
      <td>${i === 0 ? escapeHtml(op.data) : ''}</td>
      <td><strong>${escapeHtml(r.conto)}</strong></td>
      <td style="color:var(--muted);">${i === 0 ? escapeHtml(op.desc) : ''}</td>
      <td class="num">${r.dare > 0 ? fmtEur(r.dare) : ''}</td>
      <td class="num">${r.avere > 0 ? fmtEur(r.avere) : ''}</td>
    </tr>
  `)).join('');
}

// ============================================================================
// LIQUIDAZIONE IVA & F24
// ============================================================================
function changeRegimeIva(val) {
  state.regimeIva = val;
  saveLocalState();
  updateCompanyHeader();
  renderIvaSection();
}

function calcIvaSnapshot() {
  const mastrini = computeMastrini();
  const mDeb = mastrini.find(m => m.conto === 'IVA ns/debito');
  const mCred = mastrini.find(m => m.conto === 'IVA ns/credito');
  const ivaDeb = mDeb ? Math.max(0, +(mDeb.totA - mDeb.totD).toFixed(2)) : 0;
  const ivaCred = mCred ? Math.max(0, +(mCred.totD - mCred.totA).toFixed(2)) : 0;
  const credPrec = state.creditoIvaPrec;
  const netto = +(ivaDeb - ivaCred - credPrec).toFixed(2);
  const interessi = (netto > 0 && state.regimeIva === 'trimestrale') ? +(netto * 0.01).toFixed(2) : 0;
  return {
    ivaDeb, ivaCred, credPrec, netto, interessi,
    totaleVersare: netto > 0 ? +(netto + interessi).toFixed(2) : 0,
    creditoResiduo: netto < 0 ? Math.abs(netto) : 0
  };
}

function renderIvaSection() {
  document.getElementById('iva-regime-select').value = state.regimeIva;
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

  const box = document.getElementById('f24-list');
  if (!state.scadenzeF24.length) {
    box.innerHTML = '<div style="font-size:12.5px;color:var(--muted);">Nessun F24 generato. Registra la liquidazione IVA sopra.</div>';
  } else {
    box.innerHTML = state.scadenzeF24.map(f => `
      <div class="row-between" style="padding:10px 12px;border-radius:10px;background:var(--surface-alt);border:1px solid var(--border);">
        <div style="font-size:12.5px;">
          <span class="pill mono" style="margin-right:6px;">Cod. ${escapeHtml(f.codice)}</span>
          <strong>${escapeHtml(f.descrizione)}</strong>
          <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">Scadenza: ${escapeHtml(f.scadenza)} • Regime ${escapeHtml(f.regime)}</div>
        </div>
        <div class="row-wrap">
          <strong class="tabular-nums">${fmtEur(f.importo)}</strong>
          ${f.versato
            ? '<span class="pill pill-ok">✓ Versato</span>'
            : `<button class="btn btn-primary btn-sm" onclick="versaF24(${f.id})">Versa via Banca</button>`}
        </div>
      </div>
    `).join('');
  }
}

async function eseguiLiquidazioneIva() {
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

  const op = { id: Date.now(), data: '2026-03-31', desc: `Liquidazione IVA (${state.regimeIva})`, doc: 'Liq. IVA', righe };
  state.operazioni.push(op);
  state.creditoIvaPrec = s.creditoResiduo;
  await sbPushOperazione(op);

  if (s.totaleVersare > 0) {
    const f = {
      id: Date.now() + 1,
      codice: state.regimeIva === 'mensile' ? '6003' : (state.regimeIva === 'trimestrale' ? '6031' : '6099'),
      descrizione: `Versamento IVA ${state.regimeIva}`,
      scadenza: state.regimeIva === 'mensile' ? '16/04/2026' : (state.regimeIva === 'trimestrale' ? '16/05/2026' : '16/03/2027'),
      regime: state.regimeIva,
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
  const f = state.scadenzeF24.find(x => x.id === id);
  if (!f || f.versato) return;
  f.versato = true;
  const op = {
    id: Date.now(), data: '2026-04-16', desc: `Versamento Modello F24 cod. ${f.codice}`, doc: 'F24 ' + f.codice,
    righe: [
      { conto: 'Erario c/IVA (debito)', dare: f.importo, avere: 0 },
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
// CONSOLE DOCENTE (CODICI ANONIMI + CSV)
// ============================================================================
function generateClassCodes() {
  const sigla = (document.getElementById('doc-sigla').value || '3A').trim().toUpperCase();
  const n = Math.max(2, Math.min(35, parseInt(document.getElementById('doc-num').value) || 8));
  state.classCode = 'DEVITI-' + sigla;
  state.classCodes = Array.from({ length: n }, (_, i) => `${sigla}-${String(i + 1).padStart(2, '0')}`);
  saveLocalState();
  updateCompanyHeader();
  renderDocente();
}

function downloadCsvLegenda() {
  const lines = ['Codice_Classe;Codice_Studente;Cognome_Nome_SOLO_REGISTRO_LOCALE'];
  state.classCodes.forEach(c => lines.push(`${state.classCode};${c};`));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `Legenda_Privata_${state.classCode}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function renderDocente() {
  document.getElementById('doc-codes-preview').innerHTML = state.classCodes
    .map(c => `<span class="pill mono">${escapeHtml(c)}</span>`).join('');
  updateCloudBadges();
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
  appendTutorBubble('bot', 'Ciao! Sono Superman, il tuo tutor di Partita Doppia. Chiedimi qualsiasi dubbio su Dare/Avere, IVA, F24 o sulla scrittura che stai compilando!');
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
    b.onclick = () => speakText(text);
    div.appendChild(b);
  }
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return div;
}

function buildLiveContext() {
  const righe = readPnRows().filter(r => r.conto || r.dare > 0 || r.avere > 0);
  const lines = [`Vista attiva: ${state.currentView}`, `Regime IVA: ${state.regimeIva}`];
  if (righe.length) {
    lines.push('Righe attualmente nel modulo Prima Nota:');
    righe.forEach(r => lines.push(`- ${r.conto || '(vuoto)'}: Dare ${r.dare}, Avere ${r.avere}`));
  }
  return lines.join('\n');
}

function offlineTutorReply(q) {
  const low = q.toLowerCase();
  if (low.includes('banca') || low.includes('cassa') || low.includes('denaro')) {
    return 'Regola Cassa e Banca:\n1. Denaro che ENTRA → DARE (VF+).\n2. Denaro che ESCE → AVERE (VF-).\nEsempio: paghi un fornitore € 500 con bonifico → Banca X c/c in AVERE € 500, Debiti v/fornitori in DARE € 500.';
  }
  if (low.includes('acquisto') || low.includes('fattura')) {
    return 'Schema Acquisto Merci € 1.000 + IVA 22%:\n\nDARE:\n- Merci c/acquisti: € 1.000,00\n- IVA ns/credito: € 220,00\nAVERE:\n- Debiti v/fornitori: € 1.220,00';
  }
  if (low.includes('iva') || low.includes('f24')) {
    return 'Liquidazione IVA:\n1. Confronti IVA ns/debito (vendite) con IVA ns/credito (acquisti) e il credito precedente.\n2. Se resta debito → Erario c/IVA (debito) in AVERE (+1% se trimestrale) e generi F24.\n3. Al pagamento F24: Erario c/IVA (debito) in DARE, Banca X c/c in AVERE.';
  }
  return 'Controlla sempre 3 cose:\n1. Denaro che entra = DARE, denaro che esce = AVERE.\n2. Costi = DARE, Ricavi = AVERE.\n3. Totale DARE deve sempre uguagliare Totale AVERE.\n(Attiva GEMINI_API_KEY su Vercel per risposte complete con Gemini 2.5 Flash!)';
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
  document.getElementById('sidebar-stats').textContent = `${state.operazioni.length} scritture • ${state.completedExercises.length}/5 esercizi`;
}

function renderAll() {
  renderStats();
  renderMastriniAndGiornale();
  renderIvaSection();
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

window.addEventListener('DOMContentLoaded', () => {
  loadUdlPrefs();
  loadSavedSupabaseConfig();
  checkGeminiHealth();
});
