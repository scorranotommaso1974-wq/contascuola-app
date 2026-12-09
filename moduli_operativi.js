// ============================================================================
// ContaScuola App v6 — Moduli Operativi:
// 1) Cespiti & Ammortamenti (Registro beni strumentali + Piano + Scritture AM/AC)
// 2) Magazzino (Scheda movimenti Carico/Scarico + Confronto FIFO / LIFO / CMP)
// 3) Prototipo Fatturazione Elettronica (SDI XML FatturaPA v1.2 + Contabilizzazione)
// ============================================================================

const STORAGE_OPS_MOD_KEY = 'contascuola_pwa_v6_moduli';

const CATEGORIE_CESPITI = {
  impianti:   { label: 'Impianti e macchinari', aliq: 15, bene: 'Impianti e macchinari', amm: 'Ammortamento impianti e macchinari', fondo: 'Fondo amm.to impianti e macchinari' },
  ufficio:    { label: 'Macchine d\'ufficio',   aliq: 20, bene: 'Macchine d\'ufficio',   amm: 'Ammortamento macchine d\'ufficio',   fondo: 'Fondo amm.to macchine d\'ufficio' },
  automezzi:  { label: 'Automezzi',             aliq: 25, bene: 'Automezzi',             amm: 'Ammortamento automezzi',             fondo: 'Fondo amm.to automezzi' },
  arredamento:{ label: 'Arredamento',           aliq: 12, bene: 'Arredamento',           amm: 'Ammortamento arredamento',           fondo: 'Fondo amm.to arredamento' },
  fabbricati: { label: 'Fabbricati',            aliq: 3,  bene: 'Fabbricati',            amm: 'Ammortamento fabbricati',            fondo: 'Fondo amm.to fabbricati' },
  software:   { label: 'Software',              aliq: 20, bene: 'Software',              amm: 'Ammortamento software',              fondo: 'Software' }
};

function getModStorageKey() {
  const az = typeof getActiveAzienda === 'function' ? getActiveAzienda() : { id: 1 };
  return `${STORAGE_OPS_MOD_KEY}_${state.classCode}_${state.studentCode}_${az.id}`;
}

function defaultModData() {
  const azId = Number(getActiveAzienda().id);
  const isDemoAz = azId === 1;
  return {
    cespiti: isDemoAz ? [
      { id: 101, descrizione: 'Server e 4 PC ufficio', categoria: 'ufficio', dataAcquisto: '2025-01-15', costo: 4000, aliquota: 20, fondo: 800 },
      { id: 102, descrizione: 'Furgone consegne aziendale', categoria: 'automezzi', dataAcquisto: '2025-03-01', costo: 18000, aliquota: 25, fondo: 4500 }
    ] : [],
    magArticoli: isDemoAz ? [
      {
        id: 201, codice: 'ART-01', nome: 'Kit Componenti Smart',
        movimenti: [
          { id: 1, data: '2026-01-10', tipo: 'carico',  qta: 100, prezzo: 10.00, doc: 'Fatt. n. 1' },
          { id: 2, data: '2026-02-05', tipo: 'carico',  qta: 100, prezzo: 14.00, doc: 'Fatt. n. 9' },
          { id: 3, data: '2026-03-01', tipo: 'scarico', qta: 120, prezzo: 22.00, doc: 'Vend. n. 12' }
        ]
      }
    ] : [],
    activeArtId: isDemoAz ? 201 : null,
    fatture: []
  };
}

let modData = null;
let selectedCespitePianoId = null;

function loadModData() {
  try {
    const raw = localStorage.getItem(getModStorageKey());
    if (raw) {
      modData = JSON.parse(raw);
      return modData;
    }
  } catch (_) {}
  modData = defaultModData();
  return modData;
}

function saveModData() {
  try {
    localStorage.setItem(getModStorageKey(), JSON.stringify(modData));
  } catch (_) {}
}

// ============================================================================
// 1. CESPITI & AMMORTAMENTI
// ============================================================================
function onCespiteCatChange(catKey) {
  const c = CATEGORIE_CESPITI[catKey];
  if (!c) return;
  const al = document.getElementById('cesp-aliquota');
  if (al) al.value = c.aliq;
}

async function addCespite() {
  loadModData();
  const desc = (document.getElementById('cesp-desc').value || '').trim();
  const catKey = document.getElementById('cesp-cat').value || 'ufficio';
  const dataAcq = document.getElementById('cesp-data').value || '2026-03-18';
  const costo = parseFloat(document.getElementById('cesp-costo').value) || 0;
  const aliquota = parseFloat(document.getElementById('cesp-aliquota').value) || 20;
  const regAcquisto = document.getElementById('cesp-reg-acq').checked;

  if (!desc || costo <= 0) return alert('Inserisci descrizione e costo storico del cespite.');

  const cespite = {
    id: Date.now(),
    descrizione: desc,
    categoria: catKey,
    dataAcquisto: dataAcq,
    costo: +costo.toFixed(2),
    aliquota: +aliquota.toFixed(2),
    fondo: 0
  };
  modData.cespiti.push(cespite);
  saveModData();

  if (regAcquisto) {
    const az = getActiveAzienda();
    const cat = CATEGORIE_CESPITI[catKey] || CATEGORIE_CESPITI.ufficio;
    const iva = +(costo * 0.22).toFixed(2);
    const tot = +(costo + iva).toFixed(2);
    const op = {
      id: Date.now() + 1, azienda_id: az.id, causale: 'AC', data: dataAcq,
      desc: `Acquisto cespite: ${desc} (+ IVA 22%)`, doc: 'Fatt. Cespite',
      righe: [
        { conto: cat.bene, dare: +costo.toFixed(2), avere: 0 },
        { conto: 'IVA ns/credito', dare: iva, avere: 0 },
        { conto: 'Debiti v/fornitori', dare: 0, avere: tot }
      ]
    };
    state.operazioni.push(op);
    state.xp += 20;
    saveLocalState();
    await sbPushOperazione(op);
  }

  document.getElementById('cesp-desc').value = '';
  document.getElementById('cesp-costo').value = '';
  renderAll();
  renderCespitiView();
}

async function registraAmmortamentoCespite(id) {
  loadModData();
  const c = modData.cespiti.find(x => Number(x.id) === Number(id));
  if (!c) return;
  const vnc = +(c.costo - c.fondo).toFixed(2);
  if (vnc <= 0.01) return alert('Questo cespite è già interamente ammortizzato (VNC = € 0,00).');

  const quotaTeorica = +(c.costo * c.aliquota / 100).toFixed(2);
  const quota = Math.min(vnc, quotaTeorica);
  c.fondo = +(c.fondo + quota).toFixed(2);
  saveModData();

  const az = getActiveAzienda();
  const cat = CATEGORIE_CESPITI[c.categoria] || CATEGORIE_CESPITI.ufficio;
  const op = {
    id: Date.now(), azienda_id: az.id, causale: 'AM', data: '2026-12-31',
    desc: `Ammortamento annuo (${c.aliquota}%) — ${c.descrizione}`, doc: 'AMM-2026',
    righe: [
      { conto: cat.amm, dare: quota, avere: 0 },
      { conto: cat.fondo, dare: 0, avere: quota }
    ]
  };
  state.operazioni.push(op);
  state.xp += 20;
  saveLocalState();
  await sbPushOperazione(op);
  renderAll();
  renderCespitiView();
  showCespiteFeedback(`✅ Ammortamento di ${fmtEur(quota)} registrato in Prima Nota (${cat.amm} → ${cat.fondo}). Nuovo VNC: ${fmtEur(c.costo - c.fondo)}.`);
}

function showCespiteFeedback(msg) {
  const el = document.getElementById('cesp-feedback');
  if (!el) return;
  el.classList.remove('hidden');
  el.style.background = 'var(--success-soft)';
  el.style.color = 'var(--success)';
  el.textContent = msg;
}

function showPianoAmmortamento(id) {
  selectedCespitePianoId = Number(id);
  renderCespitiView();
}

function renderCespitiView() {
  const tbody = document.getElementById('cesp-tbody');
  if (!tbody) return;
  loadModData();

  let totCosto = 0, totFondo = 0, totQuota = 0;
  modData.cespiti.forEach(c => {
    const vnc = Math.max(0, +(c.costo - c.fondo).toFixed(2));
    const q = Math.min(vnc, +(c.costo * c.aliquota / 100).toFixed(2));
    totCosto += c.costo; totFondo += c.fondo; totQuota += q;
  });

  document.getElementById('cesp-kpi-costo').textContent = fmtEur(totCosto);
  document.getElementById('cesp-kpi-fondo').textContent = fmtEur(totFondo);
  document.getElementById('cesp-kpi-vnc').textContent   = fmtEur(Math.max(0, totCosto - totFondo));
  document.getElementById('cesp-kpi-quota').textContent = fmtEur(totQuota);

  if (!modData.cespiti.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="color:var(--muted);">Nessun cespite inserito per questa azienda. Aggiungi il primo bene strumentale sopra.</td></tr>';
  } else {
    tbody.innerHTML = modData.cespiti.map(c => {
      const cat = CATEGORIE_CESPITI[c.categoria] || CATEGORIE_CESPITI.ufficio;
      const vnc = Math.max(0, +(c.costo - c.fondo).toFixed(2));
      const quota = Math.min(vnc, +(c.costo * c.aliquota / 100).toFixed(2));
      return `
        <tr>
          <td><strong>${escapeHtml(c.descrizione)}</strong><div style="font-size:11px;color:var(--muted);">${escapeHtml(cat.label)} • ${escapeHtml(c.dataAcquisto)}</div></td>
          <td class="num">${fmtEur(c.costo)}</td>
          <td class="num">${c.aliquota}%</td>
          <td class="num">${fmtEur(quota)}</td>
          <td class="num">${fmtEur(c.fondo)}</td>
          <td class="num"><strong>${fmtEur(vnc)}</strong></td>
          <td style="text-align:right;white-space:nowrap;">
            <button class="btn btn-sm" onclick="showPianoAmmortamento(${c.id})">📅 Piano</button>
            ${vnc > 0.01
              ? `<button class="btn btn-primary btn-sm" onclick="registraAmmortamentoCespite(${c.id})">Ammortizza</button>`
              : '<span class="pill pill-ok">Estinto</span>'}
          </td>
        </tr>
      `;
    }).join('');
  }

  // Piano di ammortamento pluriennale del cespite selezionato
  const pianoBox = document.getElementById('cesp-piano-box');
  const sel = modData.cespiti.find(x => Number(x.id) === Number(selectedCespitePianoId));
  if (!sel) {
    pianoBox.classList.add('hidden');
  } else {
    pianoBox.classList.remove('hidden');
    document.getElementById('cesp-piano-title').textContent = `Piano di Ammortamento — ${sel.descrizione} (${sel.aliquota}% annuo)`;
    const rows = [];
    let fondoSim = 0;
    let annoStart = parseInt((sel.dataAcquisto || '2026').slice(0, 4), 10) || 2026;
    const quotaStd = +(sel.costo * sel.aliquota / 100).toFixed(2);
    for (let i = 0; i < 40 && fondoSim < sel.costo - 0.01; i++) {
      const residuo = +(sel.costo - fondoSim).toFixed(2);
      const q = Math.min(residuo, quotaStd);
      fondoSim = +(fondoSim + q).toFixed(2);
      const vncAnno = Math.max(0, +(sel.costo - fondoSim).toFixed(2));
      rows.push(`
        <tr>
          <td class="mono">${annoStart + i}</td>
          <td class="num">${fmtEur(q)}</td>
          <td class="num">${fmtEur(fondoSim)}</td>
          <td class="num"><strong>${fmtEur(vncAnno)}</strong></td>
        </tr>
      `);
    }
    document.getElementById('cesp-piano-tbody').innerHTML = rows.join('');
  }
}

// ============================================================================
// 2. MAGAZZINO (SCHEDA MOVIMENTI + CONFRONTO FIFO / LIFO / CMP)
// ============================================================================
function calcolaValutazioneMagazzino(movimenti) {
  const sorted = [...(movimenti || [])].sort((a, b) => (a.data || '').localeCompare(b.data || '') || a.id - b.id);

  // FIFO: consuma sempre i lotti più vecchi
  const lottiFifo = [];
  // LIFO: consuma sempre i lotti più recenti
  const lottiLifo = [];
  // CMP (Costo Medio Ponderato per movimento)
  let cmpQta = 0, cmpVal = 0;

  sorted.forEach(m => {
    const q = Number(m.qta) || 0;
    const p = Number(m.prezzo) || 0;
    if (m.tipo === 'carico') {
      lottiFifo.push({ qta: q, prezzo: p });
      lottiLifo.push({ qta: q, prezzo: p });
      cmpQta += q;
      cmpVal = +(cmpVal + q * p).toFixed(4);
    } else {
      // Scarico FIFO
      let remF = q;
      while (remF > 0 && lottiFifo.length) {
        const take = Math.min(remF, lottiFifo[0].qta);
        lottiFifo[0].qta -= take;
        remF -= take;
        if (lottiFifo[0].qta <= 0) lottiFifo.shift();
      }
      // Scarico LIFO
      let remL = q;
      while (remL > 0 && lottiLifo.length) {
        const last = lottiLifo[lottiLifo.length - 1];
        const take = Math.min(remL, last.qta);
        last.qta -= take;
        remL -= take;
        if (last.qta <= 0) lottiLifo.pop();
      }
      // Scarico CMP
      const costoMedio = cmpQta > 0 ? (cmpVal / cmpQta) : 0;
      const takeC = Math.min(q, cmpQta);
      cmpQta -= takeC;
      cmpVal = Math.max(0, +(cmpVal - takeC * costoMedio).toFixed(4));
    }
  });

  const valFifo = +(lottiFifo.reduce((s, l) => s + l.qta * l.prezzo, 0)).toFixed(2);
  const valLifo = +(lottiLifo.reduce((s, l) => s + l.qta * l.prezzo, 0)).toFixed(2);
  const valCmp  = +cmpVal.toFixed(2);
  const qtaResidua = lottiFifo.reduce((s, l) => s + l.qta, 0);

  return { qtaResidua, valFifo, valLifo, valCmp };
}

function getActiveArticolo() {
  loadModData();
  let art = modData.magArticoli.find(a => Number(a.id) === Number(modData.activeArtId));
  if (!art && modData.magArticoli.length) {
    art = modData.magArticoli[0];
    modData.activeArtId = art.id;
  }
  return art || null;
}

function switchArticoloMag(id) {
  loadModData();
  modData.activeArtId = Number(id);
  saveModData();
  renderMagazzinoView();
}

function addArticoloMagazzino() {
  loadModData();
  const cod = (document.getElementById('mag-new-cod').value || '').trim().toUpperCase() || `ART-0${modData.magArticoli.length + 1}`;
  const nome = (document.getElementById('mag-new-nome').value || '').trim();
  if (!nome) return alert('Inserisci il nome del nuovo articolo di magazzino.');
  const art = { id: Date.now(), codice: cod, nome, movimenti: [] };
  modData.magArticoli.push(art);
  modData.activeArtId = art.id;
  saveModData();
  document.getElementById('mag-new-cod').value = '';
  document.getElementById('mag-new-nome').value = '';
  renderMagazzinoView();
}

function addMovimentoMagazzino() {
  const art = getActiveArticolo();
  if (!art) return alert('Crea prima un articolo di magazzino.');
  const data = document.getElementById('mag-mov-data').value || '2026-03-18';
  const tipo = document.getElementById('mag-mov-tipo').value || 'carico';
  const qta  = parseFloat(document.getElementById('mag-mov-qta').value) || 0;
  const prezzo = parseFloat(document.getElementById('mag-mov-prezzo').value) || 0;
  const doc  = (document.getElementById('mag-mov-doc').value || '').trim() || (tipo === 'carico' ? 'DDT Acq.' : 'DDT Vend.');

  if (qta <= 0 || prezzo < 0) return alert('Inserisci quantità positiva e prezzo unitario.');
  if (tipo === 'scarico') {
    const val = calcolaValutazioneMagazzino(art.movimenti);
    if (qta > val.qtaResidua) {
      return alert(`Giacenza insufficiente! Disponibili in magazzino: ${val.qtaResidua} pezzi.`);
    }
  }
  art.movimenti.push({ id: Date.now(), data, tipo, qta, prezzo: +prezzo.toFixed(2), doc });
  saveModData();
  document.getElementById('mag-mov-qta').value = '';
  document.getElementById('mag-mov-prezzo').value = '';
  document.getElementById('mag-mov-doc').value = '';
  renderMagazzinoView();
}

async function importaScorteDaPms() {
  const fb = document.getElementById('mag-feedback');
  if (!state.supabase?.connected) {
    alert('Connettiti al Cloud Istituto per importare le scorte dal Magazzino di HotelScuola PMS.');
    return;
  }
  if (fb) {
    fb.classList.remove('hidden');
    fb.style.background = 'var(--surface-alt)';
    fb.style.color = 'var(--text)';
    fb.textContent = '🏨 Lettura magazzino reparti da HotelScuola PMS in corso...';
  }
  try {
    const res = await apiDbPost({
      action: 'pms_fetch_scorte',
      codice_classe: state.classCode,
      codice_studente: state.studentCode
    });
    const scorte = res.scorte || [];
    if (!scorte.length) {
      if (fb) {
        fb.style.background = '#fef3c7';
        fb.style.color = '#92400e';
        fb.textContent = 'Nessuna scorta trovata su HotelScuola PMS per il tuo codice studente. Carica prima i 18 articoli in HotelScuola → Economato & Magazzino!';
      }
      return;
    }
    loadModData();
    const today = new Date().toISOString().slice(0, 10);
    let importati = 0;
    let scaduti = 0;
    let valoreTot = 0;
    let lastArtId = null;

    scorte.forEach((s, idx) => {
      const qta = Number(s.giacenza || 0);
      const costo = Number(s.costo_unitario || 0);
      const isScaduto = Boolean(s.deperibile && s.data_scadenza && String(s.data_scadenza) < today);
      if (isScaduto) { scaduti += 1; return; }
      if (qta <= 0) return;

      const cod = `PMS-${s.codice || (idx + 1)}`;
      const nome = `${s.nome} [${s.reparto || 'Resort'}]`;
      const mov = {
        id: Date.now() + idx,
        data: today,
        tipo: 'carico',
        qta,
        prezzo: +costo.toFixed(2),
        doc: `INV-PMS (${s.resort_nome || 'Resort'})`
      };
      const existing = modData.magArticoli.find(a => a.codice === cod);
      if (existing) {
        existing.nome = nome;
        existing.fromPms = true;
        existing.reparto = s.reparto || '';
        existing.unita = s.unita || 'pz';
        // Aggiorna/sostituisce il movimento di importazione PMS precedente evitando duplicati
        const prevIdx = existing.movimenti.findIndex(m => String(m.doc || '').startsWith('INV-PMS'));
        if (prevIdx >= 0) existing.movimenti[prevIdx] = mov;
        else existing.movimenti.push(mov);
        lastArtId = existing.id;
      } else {
        const newArt = {
          id: Date.now() + idx * 10 + 1,
          codice: cod,
          nome,
          fromPms: true,
          reparto: s.reparto || '',
          unita: s.unita || 'pz',
          movimenti: [mov]
        };
        modData.magArticoli.push(newArt);
        lastArtId = newArt.id;
      }
      importati += 1;
      valoreTot += qta * costo;
    });

    if (lastArtId) modData.activeArtId = lastArtId;
    saveModData();
    renderMagazzinoView();

    if (fb) {
      fb.style.background = 'var(--success-soft)';
      fb.style.color = 'var(--success)';
      fb.innerHTML = `✅ Importati <strong>${importati} articoli</strong> dal Magazzino HotelScuola PMS • Valore complessivo rimanenze valide: <strong>${fmtEur(valoreTot)}</strong>` +
        (scaduti > 0 ? ` • <span style="color:#b91c1c;">⚠️ ${scaduti} lotti deperibili scaduti esclusi per prudenza (OIC 13 — valore € 0,00)</span>` : '') +
        ` <button class="btn btn-primary btn-sm" style="margin-left:8px;" onclick="registraTutteRimanenzePms()">📒 Registra Totale Rimanenze PMS al 31/12 (${fmtEur(valoreTot)})</button>`;
    }
  } catch (err) {
    if (fb) {
      fb.style.background = '#fef2f2';
      fb.style.color = '#b91c1c';
      fb.textContent = 'Errore importazione scorte PMS: ' + err.message;
    }
  }
}

async function registraTutteRimanenzePms() {
  loadModData();
  const metodo = document.getElementById('mag-metodo-reg')?.value || 'fifo';
  const pmsArts = (modData.magArticoli || []).filter(a => a.fromPms);
  if (!pmsArts.length) return alert('Importa prima le scorte dal PMS!');
  let tot = 0;
  pmsArts.forEach(a => {
    const v = calcolaValutazioneMagazzino(a.movimenti);
    tot += metodo === 'fifo' ? v.valFifo : (metodo === 'lifo' ? v.valLifo : v.valCmp);
  });
  tot = Math.round(tot * 100) / 100;
  if (tot <= 0) return alert('Il valore complessivo delle rimanenze PMS è € 0,00.');

  const az = getActiveAzienda();
  const op = {
    id: Date.now(),
    azienda_id: az.id,
    causale: 'AS',
    data: `${state.activeAnno || '2026'}-12-31`,
    desc: `Assestamento 31/12 — Rimanenze finali magazzino PMS (${pmsArts.length} articoli · metodo ${metodo.toUpperCase()})`,
    doc: 'INV-PMS-31/12',
    righe: [
      { conto: 'Derrate alimentari e materiali di consumo', dare: tot, avere: 0 },
      { conto: 'Derrate e materiali c/rimanenze finali', dare: 0, avere: tot }
    ]
  };
  state.operazioni.push(op);
  state.xp += 30;
  saveLocalState();
  await sbPushOperazione(op);
  renderAll();
  const fb = document.getElementById('mag-feedback');
  if (fb) {
    fb.classList.remove('hidden');
    fb.style.background = 'var(--success-soft)';
    fb.style.color = 'var(--success)';
    fb.textContent = `✅ Registrata in Prima Nota la scrittura di assestamento al 31/12 per tutte le rimanenze PMS (${fmtEur(tot)} — Derrate alimentari e materiali di consumo → Derrate e materiali c/rimanenze finali)!`;
  }
}

async function registraRimanenzeFinali() {
  const art = getActiveArticolo();
  if (!art) return alert('Nessun articolo presente.');
  const metodo = document.getElementById('mag-metodo-reg').value || 'fifo';
  const v = calcolaValutazioneMagazzino(art.movimenti);
  const importo = metodo === 'fifo' ? v.valFifo : (metodo === 'lifo' ? v.valLifo : v.valCmp);
  if (importo <= 0) return alert('Il valore delle rimanenze finali è € 0,00.');

  const az = getActiveAzienda();
  const contoDare = art.fromPms ? 'Derrate alimentari e materiali di consumo' : 'Merci';
  const contoAvere = art.fromPms ? 'Derrate e materiali c/rimanenze finali' : 'Merci c/rimanenze finali';
  const op = {
    id: Date.now(), azienda_id: az.id, causale: 'AS', data: `${state.activeAnno || '2026'}-12-31`,
    desc: `Rimanenze finali ${art.nome} (${v.qtaResidua} ${art.unita || 'pz'} — metodo ${metodo.toUpperCase()})`,
    doc: 'INV-31/12',
    righe: [
      { conto: contoDare, dare: importo, avere: 0 },
      { conto: contoAvere, dare: 0, avere: importo }
    ]
  };
  state.operazioni.push(op);
  state.xp += 25;
  saveLocalState();
  await sbPushOperazione(op);
  renderAll();
  const fb = document.getElementById('mag-feedback');
  fb.classList.remove('hidden');
  fb.style.background = 'var(--success-soft)';
  fb.style.color = 'var(--success)';
  fb.textContent = `✅ Rimanenze finali di ${fmtEur(importo)} (metodo ${metodo.toUpperCase()}) registrate in Prima Nota (${contoDare} → ${contoAvere})!`;
}

function renderMagazzinoView() {
  const sel = document.getElementById('mag-art-select');
  if (!sel) return;
  loadModData();
  const art = getActiveArticolo();

  sel.innerHTML = modData.magArticoli.length
    ? modData.magArticoli.map(a => `<option value="${a.id}" ${art && Number(a.id) === Number(art.id) ? 'selected' : ''}>${escapeHtml(a.codice)} — ${escapeHtml(a.nome)}</option>`).join('')
    : '<option value="">Nessun articolo</option>';

  const v = art ? calcolaValutazioneMagazzino(art.movimenti) : { qtaResidua: 0, valFifo: 0, valLifo: 0, valCmp: 0 };
  document.getElementById('mag-kpi-qta').textContent  = `${v.qtaResidua} pz`;
  document.getElementById('mag-kpi-fifo').textContent = fmtEur(v.valFifo);
  document.getElementById('mag-kpi-lifo').textContent = fmtEur(v.valLifo);
  document.getElementById('mag-kpi-cmp').textContent  = fmtEur(v.valCmp);

  const tbody = document.getElementById('mag-mov-tbody');
  if (!art || !art.movimenti.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="color:var(--muted);">Nessun movimento registrato per questo articolo.</td></tr>';
  } else {
    let prog = 0;
    const sorted = [...art.movimenti].sort((a, b) => (a.data || '').localeCompare(b.data || '') || a.id - b.id);
    tbody.innerHTML = sorted.map(m => {
      prog += (m.tipo === 'carico' ? m.qta : -m.qta);
      const badge = m.tipo === 'carico'
        ? '<span class="pill pill-ok">+ CARICO</span>'
        : '<span class="pill pill-warn">− SCARICO</span>';
      return `
        <tr>
          <td>${escapeHtml(m.data)}</td>
          <td>${badge}</td>
          <td style="color:var(--muted);">${escapeHtml(m.doc)}</td>
          <td class="num">${m.qta} pz</td>
          <td class="num">${fmtEur(m.prezzo)}</td>
          <td class="num"><strong>${prog} pz</strong></td>
        </tr>
      `;
    }).join('');
  }
}

// ============================================================================
// 3. PROTOTIPO FATTURAZIONE ELETTRONICA (SDI XML FatturaPA v1.2)
// ============================================================================
function initFatturaRows() {
  const box = document.getElementById('fe-rows');
  if (!box) return;
  box.innerHTML = '';
  addFatturaRow({ desc: 'Fornitura merci come da ordine', qta: 10, prezzo: 120, iva: 22 });
  updateFatturaTotals();
}

function addFatturaRow(prefill = {}) {
  const box = document.getElementById('fe-rows');
  if (!box) return;
  const row = document.createElement('div');
  row.className = 'fe-row grid-4';
  row.style.cssText = 'gap:8px;align-items:center;padding:8px;border-radius:10px;background:var(--surface-alt);border:1px solid var(--border);';
  row.innerHTML = `
    <input type="text" class="input fe-desc" placeholder="Descrizione bene/servizio" value="${escapeHtml(prefill.desc || '')}" oninput="updateFatturaTotals()" />
    <input type="number" step="1" min="1" class="input fe-qta tabular-nums" placeholder="Q.tà" value="${prefill.qta || 1}" oninput="updateFatturaTotals()" />
    <input type="number" step="0.01" min="0" class="input fe-prezzo tabular-nums" placeholder="Prezzo €" value="${prefill.prezzo || ''}" oninput="updateFatturaTotals()" />
    <div style="display:flex;gap:6px;align-items:center;">
      <select class="select fe-iva" onchange="updateFatturaTotals()">
        <option value="22" ${(prefill.iva || 22) == 22 ? 'selected' : ''}>IVA 22%</option>
        <option value="10" ${prefill.iva == 10 ? 'selected' : ''}>IVA 10%</option>
        <option value="4"  ${prefill.iva == 4  ? 'selected' : ''}>IVA 4%</option>
        <option value="0"  ${prefill.iva == 0  ? 'selected' : ''}>Esente 0%</option>
      </select>
      <button type="button" class="btn btn-sm" onclick="removeFatturaRow(this)" title="Rimuovi riga">✕</button>
    </div>
  `;
  box.appendChild(row);
  updateFatturaTotals();
}

function removeFatturaRow(btn) {
  if (document.querySelectorAll('.fe-row').length <= 1) return;
  btn.closest('.fe-row').remove();
  updateFatturaTotals();
}

function readFatturaForm() {
  const az = getActiveAzienda();
  const righe = Array.from(document.querySelectorAll('.fe-row')).map((r, i) => {
    const desc = (r.querySelector('.fe-desc').value || '').trim() || `Articolo ${i + 1}`;
    const qta = parseFloat(r.querySelector('.fe-qta').value) || 0;
    const prezzo = parseFloat(r.querySelector('.fe-prezzo').value) || 0;
    const ivaAliq = parseFloat(r.querySelector('.fe-iva').value) || 0;
    const imponibile = +(qta * prezzo).toFixed(2);
    const imposta = +(imponibile * ivaAliq / 100).toFixed(2);
    return { num: i + 1, desc, qta, prezzo, ivaAliq, imponibile, imposta };
  }).filter(r => r.qta > 0 && r.prezzo >= 0);

  const totImp = +(righe.reduce((s, r) => s + r.imponibile, 0)).toFixed(2);
  const totIva = +(righe.reduce((s, r) => s + r.imposta, 0)).toFixed(2);
  const totDoc = +(totImp + totIva).toFixed(2);

  return {
    direzione: document.getElementById('fe-dir')?.value || 'vendita',
    tipoDoc: document.getElementById('fe-td')?.value || 'TD01',
    numero: (document.getElementById('fe-num')?.value || '1/2026').trim(),
    data: document.getElementById('fe-data')?.value || '2026-03-18',
    controparte: (document.getElementById('fe-controparte')?.value || 'Cliente Esempio S.r.l.').trim(),
    piva: (document.getElementById('fe-piva')?.value || '01234567890').trim(),
    sdi: (document.getElementById('fe-sdi')?.value || 'M5UXCR1').trim().toUpperCase(),
    pagamento: document.getElementById('fe-pag')?.value || 'MP05',
    azienda: az.ragione_sociale,
    righe, totImp, totIva, totDoc
  };
}

function updateFatturaTotals() {
  if (!document.getElementById('fe-tot-imp')) return;
  const f = readFatturaForm();
  document.getElementById('fe-tot-imp').textContent = fmtEur(f.totImp);
  document.getElementById('fe-tot-iva').textContent = fmtEur(f.totIva);
  document.getElementById('fe-tot-doc').textContent = fmtEur(f.totDoc);
  const xmlBox = document.getElementById('fe-xml-preview');
  if (xmlBox && !xmlBox.classList.contains('hidden')) {
    document.getElementById('fe-xml-code').textContent = buildFatturaPAXml(f);
  }
}

function xmlEsc(s) {
  return String(s || '').replace(/[<>&'"]/g, c => ({ '<':'&lt;','>':'&gt;','&':'&amp;',"'":'&apos;','"':'&quot;' }[c]));
}

function buildFatturaPAXml(f) {
  const cedente = f.direzione === 'vendita' ? f.azienda : f.controparte;
  const cessionario = f.direzione === 'vendita' ? f.controparte : f.azienda;
  const pivaCed = f.direzione === 'vendita' ? '09876543210' : f.piva;
  const pivaCes = f.direzione === 'vendita' ? f.piva : '09876543210';

  // Riepilogo IVA raggruppato per aliquota
  const riepilogoMap = {};
  f.righe.forEach(r => {
    const k = r.ivaAliq.toFixed(2);
    if (!riepilogoMap[k]) riepilogoMap[k] = { aliq: k, imp: 0, iva: 0 };
    riepilogoMap[k].imp = +(riepilogoMap[k].imp + r.imponibile).toFixed(2);
    riepilogoMap[k].iva = +(riepilogoMap[k].iva + r.imposta).toFixed(2);
  });

  const lineeXml = f.righe.map(r => `      <DettaglioLinee>
        <NumeroLinea>${r.num}</NumeroLinea>
        <Descrizione>${xmlEsc(r.desc)}</Descrizione>
        <Quantita>${r.qta.toFixed(2)}</Quantita>
        <PrezzoUnitario>${r.prezzo.toFixed(2)}</PrezzoUnitario>
        <PrezzoTotale>${r.imponibile.toFixed(2)}</PrezzoTotale>
        <AliquotaIVA>${r.ivaAliq.toFixed(2)}</AliquotaIVA>
      </DettaglioLinee>`).join('\n');

  const riepXml = Object.values(riepilogoMap).map(g => `      <DatiRiepilogo>
        <AliquotaIVA>${g.aliq}</AliquotaIVA>
        <ImponibileImporto>${g.imp.toFixed(2)}</ImponibileImporto>
        <Imposta>${g.iva.toFixed(2)}</Imposta>
        <EsigibilitaIVA>I</EsigibilitaIVA>
      </DatiRiepilogo>`).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- SIMULAZIONE DIDATTICA CONTASCUOLA — NON VALIDA AI FINI FISCALI -->
<p:FatturaElettronica versione="FPR12" xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2">
  <FatturaElettronicaHeader>
    <DatiTrasmissione>
      <IdTrasmittente><IdPaese>IT</IdPaese><IdCodice>${xmlEsc(pivaCed)}</IdCodice></IdTrasmittente>
      <ProgressivoInvio>${xmlEsc(f.numero.replace(/[^A-Za-z0-9]/g, '').slice(0, 10) || '00001')}</ProgressivoInvio>
      <FormatoTrasmissione>FPR12</FormatoTrasmissione>
      <CodiceDestinatario>${xmlEsc(f.sdi || '0000000')}</CodiceDestinatario>
    </DatiTrasmissione>
    <CedentePrestatore>
      <DatiAnagrafici>
        <IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>${xmlEsc(pivaCed)}</IdCodice></IdFiscaleIVA>
        <Anagrafica><Denominazione>${xmlEsc(cedente)}</Denominazione></Anagrafica>
        <RegimeFiscale>RF01</RegimeFiscale>
      </DatiAnagrafici>
    </CedentePrestatore>
    <CessionarioCommittente>
      <DatiAnagrafici>
        <IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>${xmlEsc(pivaCes)}</IdCodice></IdFiscaleIVA>
        <Anagrafica><Denominazione>${xmlEsc(cessionario)}</Denominazione></Anagrafica>
      </DatiAnagrafici>
    </CessionarioCommittente>
  </FatturaElettronicaHeader>
  <FatturaElettronicaBody>
    <DatiGenerali>
      <DatiGeneraliDocumento>
        <TipoDocumento>${xmlEsc(f.tipoDoc)}</TipoDocumento>
        <Divisa>EUR</Divisa>
        <Data>${xmlEsc(f.data)}</Data>
        <Numero>${xmlEsc(f.numero)}</Numero>
        <ImportoTotaleDocumento>${f.totDoc.toFixed(2)}</ImportoTotaleDocumento>
      </DatiGeneraliDocumento>
    </DatiGenerali>
    <DatiBeniServizi>
${lineeXml}
${riepXml}
    </DatiBeniServizi>
    <DatiPagamento>
      <CondizioniPagamento>TP02</CondizioniPagamento>
      <DettaglioPagamento>
        <ModalitaPagamento>${xmlEsc(f.pagamento)}</ModalitaPagamento>
        <ImportoPagamento>${f.totDoc.toFixed(2)}</ImportoPagamento>
      </DettaglioPagamento>
    </DatiPagamento>
  </FatturaElettronicaBody>
</p:FatturaElettronica>`;
}

function toggleXmlPreview() {
  const box = document.getElementById('fe-xml-preview');
  box.classList.toggle('hidden');
  if (!box.classList.contains('hidden')) {
    document.getElementById('fe-xml-code').textContent = buildFatturaPAXml(readFatturaForm());
  }
}

function scaricaFatturaXml() {
  const f = readFatturaForm();
  const xml = buildFatturaPAXml(f);
  const safeNum = f.numero.replace(/[^A-Za-z0-9]/g, '_') || '001';
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `IT09876543210_${safeNum}_FatturaPA_SIMULATA.xml`;
  a.click();
  URL.revokeObjectURL(url);
}

async function contabilizzaFatturaElettronica() {
  const f = readFatturaForm();
  if (f.totDoc <= 0) return alert('Inserisci almeno una riga con importo maggiore di zero.');

  const az = getActiveAzienda();
  const isVendita = f.direzione === 'vendita';
  const isNotaCred = f.tipoDoc === 'TD04';
  const causale = isVendita ? 'FV' : 'FA';
  let righe = [];

  if (isVendita && !isNotaCred) {
    righe.push({ conto: 'Crediti v/clienti', dare: f.totDoc, avere: 0 });
    righe.push({ conto: 'Merci c/vendite', dare: 0, avere: f.totImp });
    if (f.totIva > 0) righe.push({ conto: 'IVA ns/debito', dare: 0, avere: f.totIva });
  } else if (isVendita && isNotaCred) {
    righe.push({ conto: 'Resi su vendite', dare: f.totImp, avere: 0 });
    if (f.totIva > 0) righe.push({ conto: 'IVA ns/debito', dare: f.totIva, avere: 0 });
    righe.push({ conto: 'Crediti v/clienti', dare: 0, avere: f.totDoc });
  } else if (!isVendita && !isNotaCred) {
    righe.push({ conto: 'Merci c/acquisti', dare: f.totImp, avere: 0 });
    if (f.totIva > 0) righe.push({ conto: 'IVA ns/credito', dare: f.totIva, avere: 0 });
    righe.push({ conto: 'Debiti v/fornitori', dare: 0, avere: f.totDoc });
  } else {
    righe.push({ conto: 'Debiti v/fornitori', dare: f.totDoc, avere: 0 });
    righe.push({ conto: 'Resi su acquisti', dare: 0, avere: f.totImp });
    if (f.totIva > 0) righe.push({ conto: 'IVA ns/credito', dare: 0, avere: f.totIva });
  }

  const labelDoc = isNotaCred ? 'Nota di credito' : (isVendita ? 'Fattura emessa' : 'Fattura ricevuta');
  const op = {
    id: Date.now(), azienda_id: az.id, causale, data: f.data,
    desc: `${labelDoc} n. ${f.numero} — ${f.controparte} (SDI ${f.sdi})`,
    doc: `${f.tipoDoc} ${f.numero}`,
    righe
  };

  state.operazioni.push(op);
  state.xp += 25;
  saveLocalState();
  await sbPushOperazione(op);

  loadModData();
  modData.fatture.unshift({
    id: op.id, direzione: f.direzione, tipoDoc: f.tipoDoc, numero: f.numero,
    data: f.data, controparte: f.controparte, sdi: f.sdi, totDoc: f.totDoc, stato: 'Consegnata SDI (simulata)'
  });
  saveModData();
  renderAll();
  renderFattureView();

  const fb = document.getElementById('fe-feedback');
  fb.classList.remove('hidden');
  fb.style.background = 'var(--success-soft)';
  fb.style.color = 'var(--success)';
  fb.textContent = `✅ ${labelDoc} n. ${f.numero} (${fmtEur(f.totDoc)}) contabilizzata in Prima Nota e archiviata (+25 XP)!`;
}

function renderFattureView() {
  const tbody = document.getElementById('fe-archivio-tbody');
  if (!tbody) return;
  loadModData();
  if (!document.querySelectorAll('.fe-row').length) initFatturaRows();
  updateFatturaTotals();
  updateParcellaCalc();

  if (!modData.fatture.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="color:var(--muted);">Nessuna fattura elettronica ancora contabilizzata per questa azienda.</td></tr>';
  } else {
    tbody.innerHTML = modData.fatture.map(f => `
      <tr>
        <td>${escapeHtml(f.data)}</td>
        <td class="mono">${escapeHtml(f.tipoDoc)} ${escapeHtml(f.numero)}</td>
        <td><span class="pill ${f.direzione === 'vendita' ? 'pill-ok' : 'pill-primary'}">${f.direzione === 'vendita' ? 'Emessa' : 'Ricevuta'}</span></td>
        <td><strong>${escapeHtml(f.controparte)}</strong> <span class="mono" style="font-size:11px;color:var(--muted);">(${escapeHtml(f.sdi)})</span></td>
        <td class="num"><strong>${fmtEur(f.totDoc)}</strong></td>
        <td><span class="pill pill-ok">✓ ${escapeHtml(f.stato)}</span></td>
      </tr>
    `).join('');
  }
}

// ============================================================================
// 3B. PARCELLA PROFESSIONISTA & RITENUTA D'ACCONTO 20% (F24 COD. 1040)
// ============================================================================
function setFattureSub(sub) {
  const isParc = sub === 'parcella';
  document.getElementById('fe-sub-sdi')?.classList.toggle('hidden', isParc);
  document.getElementById('fe-sub-parcella')?.classList.toggle('hidden', !isParc);
  const bSdi = document.getElementById('fe-tab-sdi');
  const bParc = document.getElementById('fe-tab-parcella');
  if (bSdi)  bSdi.className  = !isParc ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  if (bParc) bParc.className =  isParc ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  if (isParc) updateParcellaCalc();
}

function calcScadenza16MeseSuccessivo(dataIso) {
  const m = String(dataIso || '2026-03-18').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let anno = m ? parseInt(m[1], 10) : 2026;
  let mese = m ? parseInt(m[2], 10) : 3;
  mese += 1;
  if (mese > 12) { mese = 1; anno += 1; }
  return `16/${String(mese).padStart(2, '0')}/${anno}`;
}

function calcolaParcellaProfessionista(onorario, aliqCassa, speseArt15, regime) {
  const onor = Math.max(0, +(Number(onorario) || 0).toFixed(2));
  const cassaPct = Math.max(0, Number(aliqCassa) || 0);
  const cassa = +(onor * cassaPct / 100).toFixed(2);
  const art15 = Math.max(0, +(Number(speseArt15) || 0).toFixed(2));
  const imponibile = +(onor + cassa).toFixed(2);
  const isForf = regime === 'forfettario';

  const iva = isForf ? 0 : +(imponibile * 0.22).toFixed(2);
  const bollo = (isForf && (imponibile + art15) > 77.47) ? 2.00 : 0;
  const ritenuta = isForf ? 0 : +(onor * 0.20).toFixed(2);

  // Costo rilevato in "Consulenze professionali" (Onorario + Cassa + eventuali spese art. 15 / bollo)
  const costoServizio = +(onor + cassa + art15 + bollo).toFixed(2);
  const totParcella = +(costoServizio + iva).toFixed(2);
  const nettoPagare = +(totParcella - ritenuta).toFixed(2);

  return {
    regime: isForf ? 'forfettario' : 'ordinario',
    onorario: onor,
    cassaPct,
    cassa,
    art15,
    imponibile,
    iva,
    bollo,
    ritenuta,
    costoServizio,
    totParcella,
    nettoPagare
  };
}

function readParcellaForm() {
  const nome = (document.getElementById('parc-nome')?.value || 'Professionista').trim();
  const num = (document.getElementById('parc-num')?.value || '1/2026').trim();
  const data = document.getElementById('parc-data')?.value || '2026-03-18';
  const regime = document.getElementById('parc-regime')?.value || 'ordinario';
  const onorario = parseFloat(document.getElementById('parc-onorario')?.value) || 0;
  const aliqCassa = parseFloat(document.getElementById('parc-cassa')?.value) || 0;
  const art15 = parseFloat(document.getElementById('parc-art15')?.value) || 0;
  const pagaSubito = document.getElementById('parc-paga-subito')?.checked ?? true;
  const calc = calcolaParcellaProfessionista(onorario, aliqCassa, art15, regime);
  return { nome, num, data, pagaSubito, ...calc };
}

function updateParcellaCalc() {
  if (!document.getElementById('parc-onorario')) return;
  const p = readParcellaForm();
  const scad1040 = calcScadenza16MeseSuccessivo(p.data);

  document.getElementById('parc-kpi-imp').textContent   = fmtEur(p.imponibile);
  document.getElementById('parc-kpi-tot').textContent   = fmtEur(p.totParcella);
  document.getElementById('parc-kpi-rit').textContent   = fmtEur(p.ritenuta);
  document.getElementById('parc-kpi-netto').textContent = fmtEur(p.nettoPagare);

  const tbl = document.getElementById('parc-tbl-body');
  if (tbl) {
    tbl.innerHTML = `
      <tr><td>Onorario / Compenso professionale</td><td class="num"><strong>${fmtEur(p.onorario)}</strong></td></tr>
      <tr><td>+ Contributo Cassa Previdenziale (${p.cassaPct}%) <span style="font-size:11px;color:var(--muted);">(entra in base IVA, NO ritenuta)</span></td><td class="num">${fmtEur(p.cassa)}</td></tr>
      <tr style="background:var(--surface-alt);"><td><strong>= Base Imponibile IVA</strong></td><td class="num"><strong>${fmtEur(p.imponibile)}</strong></td></tr>
      <tr><td>+ IVA ${p.regime === 'forfettario' ? '0% (Regime Forfettario)' : '22%'}</td><td class="num">${fmtEur(p.iva)}</td></tr>
      ${p.art15 > 0 ? `<tr><td>+ Spese anticipate in nome/conto ex art. 15 DPR 633/72 (esenti)</td><td class="num">${fmtEur(p.art15)}</td></tr>` : ''}
      ${p.bollo > 0 ? `<tr><td>+ Imposta di bollo su fattura forfettaria (&gt; € 77,47)</td><td class="num">${fmtEur(p.bollo)}</td></tr>` : ''}
      <tr style="background:var(--surface-alt);"><td><strong>= TOTALE PARCELLA (Debito v/fornitore)</strong></td><td class="num"><strong>${fmtEur(p.totParcella)}</strong></td></tr>
      <tr><td>− Ritenuta d'acconto 20% ${p.regime === 'forfettario' ? '(esonerato in forfettario)' : '(solo su Onorario · F24 cod. 1040)'}</td><td class="num" style="color:var(--error);">− ${fmtEur(p.ritenuta)}</td></tr>
      <tr style="background:var(--surface-alt);"><td><strong>= NETTO DA BONIFICARE AL PROFESSIONISTA</strong></td><td class="num"><strong style="color:var(--success);font-size:14px;">${fmtEur(p.nettoPagare)}</strong></td></tr>
    `;
  }

  const prev = document.getElementById('parc-scritture-preview');
  if (prev) {
    let html = `
      <div style="margin-bottom:8px;">
        <strong>1. Ricevimento Parcella (Causale <span class="mono">SR</span>):</strong><br/>
        • <span class="mono">DARE</span> Consulenze professionali: <strong>${fmtEur(p.costoServizio)}</strong><br/>
        ${p.iva > 0 ? `• <span class="mono">DARE</span> IVA ns/credito: <strong>${fmtEur(p.iva)}</strong><br/>` : ''}
        • <span class="mono">AVERE</span> Debiti v/fornitori: <strong>${fmtEur(p.totParcella)}</strong>
      </div>
    `;
    if (p.pagaSubito) {
      html += `
        <div style="margin-bottom:8px;">
          <strong>2. Pagamento Parcella — Principio di Cassa (Causale <span class="mono">PG</span>):</strong><br/>
          • <span class="mono">DARE</span> Debiti v/fornitori: <strong>${fmtEur(p.totParcella)}</strong><br/>
          ${p.ritenuta > 0 ? `• <span class="mono">AVERE</span> Debiti per ritenute da versare: <strong>${fmtEur(p.ritenuta)}</strong><br/>` : ''}
          • <span class="mono">AVERE</span> Banca X c/c: <strong>${fmtEur(p.nettoPagare)}</strong>
        </div>
      `;
      if (p.ritenuta > 0) {
        html += `<div style="padding:7px 9px;border-radius:8px;background:var(--primary-soft);color:var(--primary);font-size:12px;">📅 Genera automaticamente <strong>Modello F24 cod. 1040</strong> di <strong>${fmtEur(p.ritenuta)}</strong> con scadenza <strong>${scad1040}</strong>.</div>`;
      } else {
        html += `<div style="padding:7px 9px;border-radius:8px;background:var(--surface-alt);color:var(--muted);font-size:12px;">ℹ️ Regime forfettario: nessuna ritenuta d'acconto da versare in F24.</div>`;
      }
    } else {
      html += `<div style="padding:7px 9px;border-radius:8px;background:var(--surface-alt);color:var(--muted);font-size:12px;">ℹ️ Senza pagamento immediato viene registrato solo il ricevimento parcella: per il principio di cassa la ritenuta 1040 nasce solo quando si paga il professionista.</div>`;
    }
    prev.innerHTML = html;
  }
}

function askSupermanParcella() {
  const p = readParcellaForm();
  document.getElementById('tutor-drawer').classList.remove('hidden');
  quickTutor(
    `Spiegami in modo semplice questa parcella di un professionista (${p.regime}): onorario ${fmtEur(p.onorario)}, cassa ${p.cassaPct}% (${fmtEur(p.cassa)}), IVA ${fmtEur(p.iva)}, spese art. 15 ${fmtEur(p.art15)}, ritenuta 20% ${fmtEur(p.ritenuta)} (cod. 1040), netto ${fmtEur(p.nettoPagare)}. Perché la ritenuta non si calcola sulla cassa previdenziale?`
  );
}

async function registraParcellaProfessionista() {
  const p = readParcellaForm();
  if (p.onorario <= 0 || p.totParcella <= 0) {
    return alert('Inserisci un onorario maggiore di zero.');
  }

  const az = getActiveAzienda();
  const baseId = Date.now();
  const opsToSave = [];

  // 1. Ricevimento parcella (SR)
  const righeRic = [{ conto: 'Consulenze professionali', dare: p.costoServizio, avere: 0 }];
  if (p.iva > 0) righeRic.push({ conto: 'IVA ns/credito', dare: p.iva, avere: 0 });
  righeRic.push({ conto: 'Debiti v/fornitori', dare: 0, avere: p.totParcella });

  opsToSave.push({
    id: baseId,
    azienda_id: az.id,
    causale: 'SR',
    data: p.data,
    desc: `Ricevuta parcella n. ${p.num} — ${p.nome}${p.regime === 'forfettario' ? ' (Forfettario)' : ''}`,
    doc: `PARC ${p.num}`,
    righe: righeRic
  });

  // 2. Eventuale pagamento immediato con trattenuta 20% (PG)
  let f24Created = null;
  if (p.pagaSubito) {
    const righePag = [{ conto: 'Debiti v/fornitori', dare: p.totParcella, avere: 0 }];
    if (p.ritenuta > 0) righePag.push({ conto: 'Debiti per ritenute da versare', dare: 0, avere: p.ritenuta });
    righePag.push({ conto: 'Banca X c/c', dare: 0, avere: p.nettoPagare });

    opsToSave.push({
      id: baseId + 1,
      azienda_id: az.id,
      causale: 'PG',
      data: p.data,
      desc: `Pagamento parcella n. ${p.num} — ${p.nome}${p.ritenuta > 0 ? ' (al netto rit. 20%)' : ''}`,
      doc: `BON PARC ${p.num}`,
      righe: righePag
    });

    if (p.ritenuta > 0) {
      f24Created = {
        id: baseId + 10,
        azienda_id: az.id,
        codice: '1040',
        descrizione: `Ritenuta d'acconto 20% lavoro autonomo (${p.nome} — Parc. ${p.num})`,
        scadenza: calcScadenza16MeseSuccessivo(p.data),
        regime: 'mensile',
        importo: p.ritenuta,
        versato: false
      };
    }
  }

  for (const op of opsToSave) {
    state.operazioni.push(op);
    await sbPushOperazione(op);
  }
  if (f24Created) {
    state.scadenzeF24.unshift(f24Created);
    await sbPushScadenza(f24Created);
  }

  state.xp += 30;
  saveLocalState();
  renderAll();

  const fb = document.getElementById('parc-feedback');
  if (fb) {
    fb.classList.remove('hidden');
    fb.style.background = 'var(--success-soft)';
    fb.style.color = 'var(--success)';
    fb.textContent = f24Created
      ? `✅ Parcella n. ${p.num} registrata e pagata! Generato F24 cod. 1040 di ${fmtEur(p.ritenuta)} (scad. ${f24Created.scadenza}) in "IVA & Modello F24" (+30 XP).`
      : `✅ Parcella n. ${p.num} contabilizzata in Prima Nota (${opsToSave.length} ${opsToSave.length > 1 ? 'scritture' : 'scrittura'}, +30 XP).`;
  }
}

function renderAllModuliOperativi() {
  renderCespitiView();
  renderMagazzinoView();
  renderFattureView();
}

// ============================================================================
// 4. INTEGRAZIONE SPAZIO 3D DELIGHTEX (SPLIT-SCREEN + DEEP-LINK COBLOCKS)
// ============================================================================
const STORAGE_3D_URL_KEY = 'contascuola_pwa_delightex_url';
const DEFAULT_DELIGHTEX_URL = 'https://edu.delightex.com/MAX-KGR';

const MISSIONI_3D = {
  cassa:     { obj: 'Registratore di cassa (Negozio 3D)', causale: 'FV', desc: 'Vendita merci rilevata in negozio 3D (+ IVA 22%)', scenario: 1 },
  magazzino: { obj: 'Scaffale Magazzino (3D)',            causale: 'FA', desc: 'Arrivo merci in magazzino 3D — fattura acquisto (+ IVA 22%)', scenario: 0 },
  pc:        { obj: 'Postazione Ufficio / PC (3D)',       causale: 'AC', desc: 'Acquisto macchine d\'ufficio viste nello spazio 3D (+ IVA 22%)', scenario: 3 },
  banca:     { obj: 'Sportello / Home Banking (3D)',      causale: 'PG', desc: 'Pagamento fornitore tramite bonifico bancario (3D)', scenario: 2 }
};

function getDelightexUrl() {
  try {
    return localStorage.getItem(STORAGE_3D_URL_KEY) || DEFAULT_DELIGHTEX_URL;
  } catch (_) {
    return DEFAULT_DELIGHTEX_URL;
  }
}

function toggleSplit3D(forceOpen) {
  const panel = document.getElementById('panel-delightex-3d');
  const btn = document.getElementById('btn-toggle-3d');
  if (!panel) return;
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : panel.classList.contains('hidden');

  panel.classList.toggle('hidden', !shouldOpen);
  document.body.classList.toggle('split-3d-open', shouldOpen);
  if (btn) btn.className = shouldOpen ? 'btn btn-primary btn-sm' : 'btn btn-sm';

  if (shouldOpen) {
    const iframe = document.getElementById('delightex-iframe');
    const url = getDelightexUrl();
    if (iframe && iframe.getAttribute('src') !== url) {
      iframe.setAttribute('src', url);
    }
    const lbl = document.getElementById('delightex-url-label');
    if (lbl) lbl.textContent = url.replace(/^https?:\/\//, '');
  }
}

function editDelightexUrl() {
  const current = getDelightexUrl();
  const next = prompt('Incolla il link dello spazio 3D Delightex (es. https://edu.delightex.com/MAX-KGR):', current);
  if (next === null) return;
  const cleaned = next.trim();
  if (!cleaned) {
    localStorage.removeItem(STORAGE_3D_URL_KEY);
  } else if (!/^https?:\/\//i.test(cleaned)) {
    return alert('Inserisci un indirizzo valido che inizi con https://');
  } else {
    localStorage.setItem(STORAGE_3D_URL_KEY, cleaned);
  }
  const url = getDelightexUrl();
  const iframe = document.getElementById('delightex-iframe');
  if (iframe) iframe.setAttribute('src', url);
  const lbl = document.getElementById('delightex-url-label');
  if (lbl) lbl.textContent = url.replace(/^https?:\/\//, '');
}

function triggerMissione3D(key) {
  const m = MISSIONI_3D[key];
  if (!m) return;
  state.active3dObject = m.obj;
  if (typeof loadScenario === 'function' && typeof m.scenario === 'number') {
    loadScenario(m.scenario);
  }
  const descEl = document.getElementById('pn-desc');
  if (descEl) descEl.value = m.desc;
  const badge = document.getElementById('banner-3d-mission');
  if (badge) {
    badge.classList.remove('hidden');
    badge.textContent = `🧊 Missione 3D attiva: ${m.obj} — Completa o verifica la registrazione in Prima Nota (anche Superman vede questo contesto!).`;
  }
}

// Lettura Deep-Link da Delightex CoBlocks o da ContaScuola 3D Discovery: ?obj=...&causale=...&desc=...&scene=...&from=...
function handleDelightexDeepLink() {
  try {
    const params = new URLSearchParams(window.location.search);
    const obj = params.get('obj');
    const causale = params.get('causale');
    const desc = params.get('desc');
    const scene = params.get('scene');
    const from = params.get('from') || '';

    if (scene && /^https?:\/\//i.test(scene)) {
      localStorage.setItem(STORAGE_3D_URL_KEY, scene);
    }
    if (!obj && !causale && !desc) return;

    state.active3dObject = obj || 'Oggetto 3D';
    // Applica dopo il login (o subito se già loggato)
    window._pending3DDeepLink = {
      from,
      obj: state.active3dObject,
      causale: (causale || 'VR').toUpperCase(),
      desc: desc || ''
    };
  } catch (_) {}
}

function applyPending3DDeepLink() {
  const p = window._pending3DDeepLink;
  if (!p) return;
  window._pending3DDeepLink = null;
  if (typeof switchView === 'function') switchView('primanota');
  if (p.from !== 'discovery3d') toggleSplit3D(true);
  const cSel = document.getElementById('pn-causale');
  if (cSel && p.causale && typeof onCausaleChange === 'function') {
    cSel.value = p.causale;
    onCausaleChange(p.causale);
  }
  const dEl = document.getElementById('pn-desc');
  if (dEl && p.desc) dEl.value = p.desc;
  const badge = document.getElementById('banner-3d-mission');
  if (badge) {
    badge.classList.remove('hidden');
    badge.textContent = p.from === 'discovery3d'
      ? `🎮 Missione da Scoperta 3D (${p.obj}): conti pre-impostati dalla causale ${p.causale}, inserisci gli importi e registra!`
      : `🧊 Oggetto 3D collegato da Delightex: ${p.obj}. Registra l'operazione in Prima Nota!`;
  }
}

window.addEventListener('DOMContentLoaded', handleDelightexDeepLink);
