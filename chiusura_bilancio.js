// ============================================================================
// ContaScuola App v6.0 — Modulo Assestamento, Imposte Dirette, Riparto Utili
// e Chiusura / Riapertura Generale dei Conti (ITE AFM / SIA / RIM / Turismo)
// ============================================================================

let chiusuraSubTab = 'assestamento';

function getChiusuraAnno() {
  if (state.activeAnno && state.activeAnno !== 'TUTTI') return String(state.activeAnno);
  return '2026';
}

function getModalitaEsercizio() {
  const el = document.getElementById('chk-chiusura-esercizio');
  return Boolean(el && el.checked);
}

function switchChiusuraSub(sub) {
  chiusuraSubTab = sub;
  ['assestamento', 'imposte', 'riparto', 'chiusura'].forEach(k => {
    const p = document.getElementById('ch-sub-' + k);
    const b = document.getElementById('ch-btn-' + k);
    if (p) p.classList.toggle('hidden', k !== sub);
    if (b) b.className = k === sub ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  });
  renderChiusuraView();
}

// Helper: invia la bozza in Prima Nota (con o senza importi) oppure registra subito
async function registraOInviaChiusura({ causale, data, desc, doc, righe, forceDirect = false }) {
  const cleanRighe = (righe || [])
    .map(r => ({
      conto: String(r.conto || '').trim(),
      dare: +(Number(r.dare) || 0).toFixed(2),
      avere: +(Number(r.avere) || 0).toFixed(2)
    }))
    .filter(r => r.conto && (r.dare > 0 || r.avere > 0));

  if (!cleanRighe.length) {
    alert('Nessuna riga con importo > 0 da registrare.');
    return false;
  }

  const totD = +cleanRighe.reduce((s, r) => s + r.dare, 0).toFixed(2);
  const totA = +cleanRighe.reduce((s, r) => s + r.avere, 0).toFixed(2);
  if (Math.abs(totD - totA) > 0.02) {
    alert(`Attenzione: scrittura non in quadratura (Dare ${fmtEur(totD)} ≠ Avere ${fmtEur(totA)}).`);
    return false;
  }

  // Modalità esercizio: carica i conti in Prima Nota lasciando vuoti gli importi!
  if (!forceDirect && getModalitaEsercizio()) {
    switchView('primanota');
    const dtEl = document.getElementById('pn-data');
    const cauEl = document.getElementById('pn-causale');
    const descEl = document.getElementById('pn-desc');
    const docEl = document.getElementById('pn-doc');
    if (dtEl) dtEl.value = data;
    if (cauEl) {
      const hasOpt = Array.from(cauEl.options).some(o => o.value === causale);
      cauEl.value = hasOpt ? causale : 'VR';
    }
    if (descEl) descEl.value = desc;
    if (docEl) docEl.value = doc || '';

    const rowsBox = document.getElementById('pn-rows');
    if (rowsBox) rowsBox.innerHTML = '';
    cleanRighe.forEach(r => {
      if (typeof addPnRow === 'function') addPnRow({ conto: r.conto, dare: '', avere: '' });
    });
    if (typeof updateBalance === 'function') updateBalance();

    const hint = document.getElementById('pms-active-doc-banner');
    if (hint) {
      hint.classList.remove('hidden');
      hint.innerHTML = `🎓 <strong>Modalità Esercizio Attiva:</strong> i conti sono stati predisposti senza importi. Calcola e inserisci tu Dare e Avere per <em>${escapeHtml(desc)}</em> (totale atteso: ${fmtEur(totD)}).`;
    }
    return true;
  }

  // Registrazione diretta in Prima Nota + Supabase
  const az = getActiveAzienda();
  const op = {
    id: Date.now() + Math.floor(Math.random() * 900),
    azienda_id: az.id,
    causale: causale || 'AS',
    data,
    desc,
    doc: doc || '',
    righe: cleanRighe
  };
  state.operazioni.push(op);
  state.xp += 25;
  saveLocalState();
  await sbPushOperazione(op);
  renderAll();
  renderChiusuraView();
  return true;
}

// Calcola i saldi sintetici ante-chiusura per l'esercizio attivo
function getRiepilogoEsercizio(annoStr) {
  const anno = annoStr || getChiusuraAnno();
  const mastrini = computeMastrini({ anno, excludeClosing: true });
  let ceRicavi = 0, ceCosti = 0, spAttivo = 0, spPassivo = 0;
  let imposteGiaRegistrate = 0, interessiPassivi = 0, svalutazioni = 0;
  let capitaleSociale = 0, riservaLegale = 0, riservaStat = 0, riservaStraord = 0, riservaVol = 0;
  let prelevTitolare = 0, creditiClienti = 0, accontiIres = 0, accontiIrap = 0, fondoTfr = 0;

  mastrini.forEach(m => {
    const meta = getContoMeta(m.conto);
    const diff = +(m.totD - m.totA).toFixed(2);
    const eccD = diff > 0 ? diff : 0;
    const eccA = diff < 0 ? Math.abs(diff) : 0;
    const low = m.conto.toLowerCase();

    if (meta.nat === 'COSTO') {
      const net = +(eccD - eccA).toFixed(2);
      ceCosti = +(ceCosti + net).toFixed(2);
      if (low.includes('ires dell') || low.includes('irap dell')) imposteGiaRegistrate += net;
      if (low.includes('interessi passivi')) interessiPassivi += net;
      if (low.includes('svalutazione crediti')) svalutazioni += net;
    } else if (meta.nat === 'RICAVO') {
      ceRicavi = +(ceRicavi + eccA - eccD).toFixed(2);
    } else {
      spAttivo = +(spAttivo + eccD).toFixed(2);
      spPassivo = +(spPassivo + eccA).toFixed(2);
    }

    if (low === 'capitale sociale') capitaleSociale = eccA;
    if (low === 'riserva legale') riservaLegale = eccA;
    if (low === 'riserva statutaria') riservaStat = eccA;
    if (low === 'riserva straordinaria') riservaStraord = eccA;
    if (low === 'riserva volontaria') riservaVol = eccA;
    if (low.includes('titolare c/prelevamenti')) prelevTitolare = eccD;
    if (low === 'crediti v/clienti') creditiClienti = eccD;
    if (low === 'ires c/acconti') accontiIres = eccD;
    if (low === 'irap c/acconti') accontiIrap = eccD;
    if (low === 'debiti per tfr') fondoTfr = eccA;
  });

  const risultatoNetto = +(ceRicavi - ceCosti).toFixed(2);
  const rai = +(risultatoNetto + imposteGiaRegistrate).toFixed(2);
  const vpnIrap = +(rai + interessiPassivi + svalutazioni).toFixed(2);

  return {
    anno, mastrini, ceRicavi, ceCosti, spAttivo, spPassivo,
    risultatoNetto, rai, vpnIrap, imposteGiaRegistrate,
    capitaleSociale, riservaLegale, riservaStat, riservaStraord, riservaVol,
    prelevTitolare, creditiClienti, accontiIres, accontiIrap, fondoTfr
  };
}

function renderChiusuraView() {
  const az = getActiveAzienda();
  const anno = getChiusuraAnno();
  const riep = getRiepilogoEsercizio(anno);

  const hdr = document.getElementById('ch-header-sub');
  if (hdr) {
    hdr.textContent = `${az.ragione_sociale} (${az.forma_giuridica}) • Esercizio ${anno} • Risultato attuale CE: ${fmtEur(riep.risultatoNetto)}`;
  }

  // Precompila suggerimenti contestuali senza sovrascrivere se l'utente sta già digitando
  const svalCredEl = document.getElementById('ass-sval-base');
  if (svalCredEl && (!svalCredEl.dataset.touched) && riep.creditiClienti > 0) {
    svalCredEl.value = riep.creditiClienti.toFixed(2);
  }
  const tfrFondoEl = document.getElementById('ass-tfr-fondo');
  if (tfrFondoEl && (!tfrFondoEl.dataset.touched) && riep.fondoTfr > 0) {
    tfrFondoEl.value = riep.fondoTfr.toFixed(2);
  }

  if (chiusuraSubTab === 'assestamento') {
    calcRateoRisconto();
    calcTfrAnnua();
    calcRateoDipendenti();
    calcCompletamentoRapido();
  }
  if (chiusuraSubTab === 'imposte') {
    syncImposteFromBilancio(false);
    calcImposteDirette();
  }
  if (chiusuraSubTab === 'riparto') {
    syncRipartoFromBilancio(false);
    calcRipartoUtilePerdita();
  }
  if (chiusuraSubTab === 'chiusura') {
    renderChiusuraWorkflow();
  }
}

// ============================================================================
// SUB-TAB 1: SCRITTURE DI ASSESTAMENTO AL 31/12
// ============================================================================
function calcRateoRisconto() {
  const tipo = document.getElementById('ass-rr-tipo')?.value || 'risconto_attivo';
  const importo = parseFloat(document.getElementById('ass-rr-importo')?.value) || 0;
  const dInizioStr = document.getElementById('ass-rr-inizio')?.value || `${getChiusuraAnno()}-10-01`;
  const dFineStr = document.getElementById('ass-rr-fine')?.value || `${Number(getChiusuraAnno()) + 1}-04-01`;
  const contoEco = document.getElementById('ass-rr-conto')?.value || 'Assicurazioni';
  const anno = Number(getChiusuraAnno());

  const d1 = new Date(dInizioStr + 'T12:00:00');
  const d2 = new Date(dFineStr + 'T12:00:00');
  const d31 = new Date(`${anno}-12-31T12:00:00`);
  const msDay = 1000 * 60 * 60 * 24;

  const ggTot = Math.max(1, Math.round((d2 - d1) / msDay));
  const ggCorr = Math.max(0, Math.min(ggTot, Math.round((d31 - d1) / msDay) + 1));
  const ggFut = Math.max(0, ggTot - ggCorr);

  const isRateo = tipo.startsWith('rateo');
  const quota = isRateo
    ? +(importo * (ggCorr / ggTot)).toFixed(2)
    : +(importo * (ggFut / ggTot)).toFixed(2);

  let righe = [];
  let spiegazione = '';
  if (tipo === 'rateo_passivo') {
    righe = [{ conto: contoEco, dare: quota, avere: 0 }, { conto: 'Ratei passivi', dare: 0, avere: quota }];
    spiegazione = `Integrazione costo posticipato: ${ggCorr} gg su ${ggTot} gg di competenza ${anno} → ${fmtEur(importo)} × ${ggCorr}/${ggTot} = ${fmtEur(quota)}.`;
  } else if (tipo === 'rateo_attivo') {
    righe = [{ conto: 'Ratei attivi', dare: quota, avere: 0 }, { conto: contoEco, dare: 0, avere: quota }];
    spiegazione = `Integrazione ricavo posticipato: ${ggCorr} gg su ${ggTot} gg di competenza ${anno} → ${fmtEur(importo)} × ${ggCorr}/${ggTot} = ${fmtEur(quota)}.`;
  } else if (tipo === 'risconto_attivo') {
    righe = [{ conto: 'Risconti attivi', dare: quota, avere: 0 }, { conto: contoEco, dare: 0, avere: quota }];
    spiegazione = `Rettifica costo anticipato: si rinviano al ${anno + 1} i ${ggFut} gg su ${ggTot} gg → ${fmtEur(importo)} × ${ggFut}/${ggTot} = ${fmtEur(quota)}.`;
  } else {
    righe = [{ conto: contoEco, dare: quota, avere: 0 }, { conto: 'Risconti passivi', dare: 0, avere: quota }];
    spiegazione = `Rettifica ricavo anticipato: si rinviano al ${anno + 1} i ${ggFut} gg su ${ggTot} gg → ${fmtEur(importo)} × ${ggFut}/${ggTot} = ${fmtEur(quota)}.`;
  }

  const out = document.getElementById('ass-rr-output');
  if (out) {
    out.innerHTML = `
      <div><strong>Quota calcolata: ${fmtEur(quota)}</strong> (${ggCorr} gg nel ${anno} / ${ggFut} gg nel ${anno + 1})</div>
      <div style="font-size:12px;color:var(--muted);margin-top:3px;">${escapeHtml(spiegazione)}</div>
      <div style="font-size:12px;margin-top:5px;"><strong>Scrittura:</strong> D ${escapeHtml(righe[0].conto)} ${fmtEur(quota)} | A ${escapeHtml(righe[1].conto)} ${fmtEur(quota)}</div>
    `;
  }
  return { tipo, quota, righe, spiegazione, contoEco };
}

async function registraRateoRisconto() {
  const res = calcRateoRisconto();
  if (res.quota <= 0) return alert('Inserisci un importo e un periodo validi a cavallo del 31/12.');
  const anno = getChiusuraAnno();
  const labelMap = {
    rateo_attivo: 'Rateo attivo',
    rateo_passivo: 'Rateo passivo',
    risconto_attivo: 'Risconto attivo',
    risconto_passivo: 'Risconto passivo'
  };
  await registraOInviaChiusura({
    causale: 'AS',
    data: `${anno}-12-31`,
    desc: `Assestamento 31/12 — ${labelMap[res.tipo]} su ${res.contoEco}`,
    doc: `ASS-RR-${anno}`,
    righe: res.righe
  });
}

function calcTfrAnnua() {
  const retr = parseFloat(document.getElementById('ass-tfr-retr')?.value) || 0;
  const fondo = parseFloat(document.getElementById('ass-tfr-fondo')?.value) || 0;
  const istat = parseFloat(document.getElementById('ass-tfr-istat')?.value) || 0;
  const applicaInps050 = Boolean(document.getElementById('ass-tfr-inps050')?.checked);

  const quotaCap = +(retr / 13.5).toFixed(2);
  const rivistaInps = applicaInps050 ? +(retr * 0.005).toFixed(2) : 0;
  const coeffRiv = +(1.5 + 0.75 * istat).toFixed(4);
  const rivLorda = +(fondo * (coeffRiv / 100)).toFixed(2);
  const impSost = +(rivLorda * 0.17).toFixed(2);
  const tfrLordo = +(Math.max(0, quotaCap - rivistaInps) + rivLorda).toFixed(2);
  const incFondo = +(tfrLordo - impSost).toFixed(2);

  const righe = [
    { conto: 'Trattamento di fine rapporto (TFR)', dare: tfrLordo, avere: 0 },
    { conto: 'Debiti per TFR', dare: 0, avere: incFondo }
  ];
  if (impSost > 0) {
    righe.push({ conto: 'Debiti per imposta sostitutiva TFR', dare: 0, avere: impSost });
  }

  const out = document.getElementById('ass-tfr-output');
  if (out) {
    out.innerHTML = `
      <div><strong>TFR d'esercizio (DARE): ${fmtEur(tfrLordo)}</strong> · Incremento Fondo TFR (AVERE): <strong>${fmtEur(incFondo)}</strong></div>
      <div style="font-size:12px;color:var(--muted);margin-top:3px;">
        Quota capitale (${fmtEur(retr)} / 13,5) = ${fmtEur(quotaCap)}${rivistaInps > 0 ? ` − rivalsa INPS 0,50% (${fmtEur(rivistaInps)})` : ''} + Rivalutazione ${coeffRiv.toFixed(2)}% su ${fmtEur(fondo)} (${fmtEur(rivLorda)}) · Imposta sostitutiva 17%: <strong>${fmtEur(impSost)}</strong>.
      </div>
    `;
  }
  return { tfrLordo, incFondo, impSost, righe };
}

async function registraTfrAnnua() {
  const res = calcTfrAnnua();
  if (res.tfrLordo <= 0) return alert('Inserisci retribuzioni annue o fondo TFR esistente.');
  const anno = getChiusuraAnno();
  await registraOInviaChiusura({
    causale: 'AS',
    data: `${anno}-12-31`,
    desc: `Assestamento 31/12 — Quota TFR annua Art. 2120 c.c. (imposta sost. 17%: ${fmtEur(res.impSost)})`,
    doc: `ASS-TFR-${anno}`,
    righe: res.righe
  });
}

function calcRateoDipendenti() {
  const tipo = document.getElementById('ass-dip-tipo')?.value || 'Ferie maturate non godute';
  const lordo = parseFloat(document.getElementById('ass-dip-lordo')?.value) || 0;
  const aliqInps = parseFloat(document.getElementById('ass-dip-inps')?.value) || 28;
  const oneri = +(lordo * (aliqInps / 100)).toFixed(2);
  const totCosto = +(lordo + oneri).toFixed(2);

  const righe = [
    { conto: 'Salari e stipendi', dare: lordo, avere: 0 },
    { conto: 'Ratei passivi dipendenti (13ª/14ª e ferie)', dare: 0, avere: lordo }
  ];
  if (oneri > 0) {
    righe.push({ conto: 'Oneri sociali', dare: oneri, avere: 0 });
    righe.push({ conto: 'Istituti previdenziali (INPS)', dare: 0, avere: oneri });
  }

  const out = document.getElementById('ass-dip-output');
  if (out) {
    out.innerHTML = `
      <div><strong>Costo totale rateo personale: ${fmtEur(totCosto)}</strong> (Retrib. ${fmtEur(lordo)} + INPS ${aliqInps}% ${fmtEur(oneri)})</div>
      <div style="font-size:12px;color:var(--muted);margin-top:3px;">D Salari e stipendi + Oneri sociali | A Ratei passivi dipendenti + Istituti previdenziali (INPS)</div>
    `;
  }
  return { tipo, lordo, oneri, righe };
}

async function registraRateoDipendenti() {
  const res = calcRateoDipendenti();
  if (res.lordo <= 0) return alert('Inserisci l\'importo lordo del rateo dipendenti.');
  const anno = getChiusuraAnno();
  await registraOInviaChiusura({
    causale: 'AS',
    data: `${anno}-12-31`,
    desc: `Assestamento 31/12 — Rateo dipendenti: ${res.tipo}`,
    doc: `ASS-DIP-${anno}`,
    righe: res.righe
  });
}

function calcCompletamentoRapido() {
  const tipo = document.getElementById('ass-comp-tipo')?.value || 'svalutazione';
  const base = parseFloat(document.getElementById('ass-sval-base')?.value) || 0;
  const perc = parseFloat(document.getElementById('ass-sval-perc')?.value) || 0.5;
  const importo = (tipo === 'svalutazione' || tipo === 'ammortamento')
    ? +(base * (perc / 100)).toFixed(2)
    : +base.toFixed(2);

  let righe = [];
  let desc = '';
  if (tipo === 'svalutazione') {
    righe = [{ conto: 'Svalutazione crediti', dare: importo, avere: 0 }, { conto: 'Fondo svalutazione crediti', dare: 0, avere: importo }];
    desc = `Svalutazione crediti (${perc}% su ${fmtEur(base)})`;
  } else if (tipo === 'fatt_emettere') {
    const iva = +(importo * (perc / 100)).toFixed(2);
    const tot = +(importo + iva).toFixed(2);
    righe = [
      { conto: 'Fatture da emettere', dare: tot, avere: 0 },
      { conto: 'Merci c/vendite', dare: 0, avere: importo },
      { conto: 'IVA ns/debito', dare: 0, avere: iva }
    ];
    desc = `Fatture da emettere (+ IVA ${perc}%)`;
  } else if (tipo === 'fatt_ricevere') {
    righe = [{ conto: 'Merci c/acquisti', dare: importo, avere: 0 }, { conto: 'Fatture da ricevere', dare: 0, avere: importo }];
    desc = `Fatture da ricevere al 31/12 (IVA rinviata alla ricezione)`;
  } else if (tipo === 'fondo_rischi') {
    righe = [{ conto: 'Accantonamento per rischi e oneri', dare: importo, avere: 0 }, { conto: 'Fondo rischi e oneri', dare: 0, avere: importo }];
    desc = `Accantonamento a Fondo rischi e oneri`;
  } else {
    const cesp = document.getElementById('ass-comp-cespite')?.value || 'impianti';
    const mapAmm = {
      impianti: ['Ammortamento impianti e macchinari', 'Fondo amm.to impianti e macchinari'],
      ufficio: ['Ammortamento macchine d\'ufficio', 'Fondo amm.to macchine d\'ufficio'],
      automezzi: ['Ammortamento automezzi', 'Fondo amm.to automezzi'],
      arredamento: ['Ammortamento arredamento', 'Fondo amm.to arredamento'],
      fabbricati: ['Ammortamento fabbricati', 'Fondo amm.to fabbricati'],
      software: ['Ammortamento software', 'Fondo amm.to software']
    }[cesp] || ['Ammortamento impianti e macchinari', 'Fondo amm.to impianti e macchinari'];
    righe = [{ conto: mapAmm[0], dare: importo, avere: 0 }, { conto: mapAmm[1], dare: 0, avere: importo }];
    desc = `Ammortamento ${perc}% su costo storico ${fmtEur(base)}`;
  }

  const cespWrap = document.getElementById('ass-comp-cespite-wrap');
  if (cespWrap) cespWrap.classList.toggle('hidden', tipo !== 'ammortamento');

  const lblBase = document.getElementById('ass-comp-lbl-base');
  const lblPerc = document.getElementById('ass-comp-lbl-perc');
  if (lblBase) {
    lblBase.textContent = tipo === 'svalutazione' ? 'Crediti v/clienti (€)'
      : (tipo === 'ammortamento' ? 'Costo storico cespite (€)' : 'Imponibile / Importo (€)');
  }
  if (lblPerc) {
    lblPerc.textContent = tipo === 'fatt_emettere' ? 'Aliquota IVA (%)' : (tipo === 'svalutazione' || tipo === 'ammortamento' ? 'Aliquota (%)' : 'Non usata');
  }

  const out = document.getElementById('ass-comp-output');
  if (out) {
    out.innerHTML = `
      <div><strong>${escapeHtml(desc)}</strong></div>
      <div style="font-size:12px;color:var(--muted);margin-top:3px;">${righe.map(r => `${r.dare > 0 ? 'D' : 'A'} ${escapeHtml(r.conto)} ${fmtEur(r.dare || r.avere)}`).join(' · ')}</div>
    `;
  }
  return { desc, righe, importo };
}

async function registraCompletamentoRapido() {
  const res = calcCompletamentoRapido();
  if (res.importo <= 0) return alert('Inserisci un importo valido (> 0).');
  const anno = getChiusuraAnno();
  await registraOInviaChiusura({
    causale: 'AS',
    data: `${anno}-12-31`,
    desc: `Assestamento 31/12 — ${res.desc}`,
    doc: `ASS-COMP-${anno}`,
    righe: res.righe
  });
}

// ============================================================================
// SUB-TAB 2: IMPOSTE DIRETTE (IRES 24% & IRAP) + SALDO E ACCONTI 40% / 60%
// ============================================================================
function syncImposteFromBilancio(force = true) {
  const riep = getRiepilogoEsercizio();
  const setIf = (id, val) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (force || !el.dataset.touched) el.value = Number(val || 0).toFixed(2);
  };
  setIf('imp-rai', riep.rai);
  setIf('imp-vpn', riep.vpnIrap);
  setIf('imp-acc-ires', riep.accontiIres);
  setIf('imp-acc-irap', riep.accontiIrap);
  if (force) calcImposteDirette();
}

function calcImposteDirette() {
  const az = getActiveAzienda();
  const forma = az.forma_giuridica || 'S.r.l.';
  const isSocCap = ['S.r.l.', 'S.p.A.', 'Società cooperativa'].includes(forma);
  const isDitta = forma === 'Ditta individuale';

  const banner = document.getElementById('imp-forma-banner');
  if (banner) {
    if (isSocCap) {
      banner.innerHTML = `🏛️ <strong>${escapeHtml(forma)} (Società di Capitali):</strong> soggetta a <strong>IRES (24%)</strong> e <strong>IRAP</strong> (aliquota ordinaria 3,90%, personalizzabile per Regione es. Puglia 4,82%).`;
    } else if (isDitta) {
      banner.innerHTML = `ℹ️ <strong>Ditta individuale:</strong> le ditte individuali non pagano IRES né IRAP (dal 2022), ma IRPEF personale del titolare. Puoi comunque usare questo prospetto per esercitarti sul calcolo IRES/IRAP.`;
    } else {
      banner.innerHTML = `ℹ️ <strong>${escapeHtml(forma)} (Società di Persone):</strong> il reddito è tassato per trasparenza (IRPEF) in capo ai soci (IRES = 0%); la società versa solo l'<strong>IRAP</strong>.`;
    }
  }

  const rai = parseFloat(document.getElementById('imp-rai')?.value) || 0;
  const varAum = parseFloat(document.getElementById('imp-var-aum')?.value) || 0;
  const varDim = parseFloat(document.getElementById('imp-var-dim')?.value) || 0;
  const aliqIres = isSocCap ? (parseFloat(document.getElementById('imp-aliq-ires')?.value) || 24) : 0;

  const vpn = parseFloat(document.getElementById('imp-vpn')?.value) || 0;
  const irapInded = parseFloat(document.getElementById('imp-irap-inded')?.value) || 0;
  const irapDed = parseFloat(document.getElementById('imp-irap-ded')?.value) || 0;
  const aliqIrap = isDitta ? 0 : (parseFloat(document.getElementById('imp-aliq-irap')?.value) || 3.9);

  const accIres = parseFloat(document.getElementById('imp-acc-ires')?.value) || 0;
  const accIrap = parseFloat(document.getElementById('imp-acc-irap')?.value) || 0;

  const baseIres = Math.max(0, +(rai + varAum - varDim).toFixed(2));
  const iresComp = +(baseIres * (aliqIres / 100)).toFixed(2);
  const saldoIres = +(iresComp - accIres).toFixed(2); // >0 debito, <0 credito
  const acc1Ires = +(iresComp * 0.40).toFixed(2);
  const acc2Ires = +(iresComp * 0.60).toFixed(2);

  const baseIrap = Math.max(0, +(vpn + irapInded - irapDed).toFixed(2));
  const irapComp = +(baseIrap * (aliqIrap / 100)).toFixed(2);
  const saldoIrap = +(irapComp - accIrap).toFixed(2);
  const acc1Irap = +(irapComp * 0.40).toFixed(2);
  const acc2Irap = +(irapComp * 0.60).toFixed(2);

  const totImposte = +(iresComp + irapComp).toFixed(2);
  const utileNetto = +(rai - totImposte).toFixed(2);
  const anno = Number(getChiusuraAnno());

  const out = document.getElementById('imp-prospetto-out');
  if (out) {
    out.innerHTML = `
      <div class="grid-4" style="margin-bottom:12px;">
        <div class="card" style="padding:11px;"><div class="label">Base Imponibile IRES</div><strong class="tabular-nums" style="font-size:16px;">${fmtEur(baseIres)}</strong><div style="font-size:11px;color:var(--muted);">IRES ${aliqIres}%: ${fmtEur(iresComp)}</div></div>
        <div class="card" style="padding:11px;"><div class="label">Base Imponibile IRAP</div><strong class="tabular-nums" style="font-size:16px;">${fmtEur(baseIrap)}</strong><div style="font-size:11px;color:var(--muted);">IRAP ${aliqIrap}%: ${fmtEur(irapComp)}</div></div>
        <div class="card" style="padding:11px;"><div class="label">Totale Imposte Es. ${anno}</div><strong class="tabular-nums" style="font-size:16px;color:var(--danger);">${fmtEur(totImposte)}</strong><div style="font-size:11px;color:var(--muted);">Carico fiscale effettivo</div></div>
        <div class="card" style="padding:11px;"><div class="label">Utile Netto Stimato</div><strong class="tabular-nums" style="font-size:16px;color:var(--success);">${fmtEur(utileNetto)}</strong><div style="font-size:11px;color:var(--muted);">RAI − Imposte</div></div>
      </div>
      <div class="table-wrap">
        <table class="tbl">
          <thead>
            <tr>
              <th>Tributo</th>
              <th class="num">Imposta ${anno}</th>
              <th class="num">Acconti versati</th>
              <th class="num">Saldo 30/06/${anno + 1}</th>
              <th class="num">1° Acc. 40% (30/06)</th>
              <th class="num">2° Acc. 60% (30/11)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>IRES (${aliqIres}%)</strong></td>
              <td class="num">${fmtEur(iresComp)}</td>
              <td class="num">${fmtEur(accIres)}</td>
              <td class="num"><strong>${saldoIres >= 0 ? fmtEur(saldoIres) + ' <span class="mono">(2003)</span>' : 'Credito ' + fmtEur(Math.abs(saldoIres))}</strong></td>
              <td class="num">${fmtEur(acc1Ires)} <span class="mono">(2001)</span></td>
              <td class="num">${fmtEur(acc2Ires)} <span class="mono">(2002)</span></td>
            </tr>
            <tr>
              <td><strong>IRAP (${aliqIrap}%)</strong></td>
              <td class="num">${fmtEur(irapComp)}</td>
              <td class="num">${fmtEur(accIrap)}</td>
              <td class="num"><strong>${saldoIrap >= 0 ? fmtEur(saldoIrap) + ' <span class="mono">(3800)</span>' : 'Credito ' + fmtEur(Math.abs(saldoIrap))}</strong></td>
              <td class="num">${fmtEur(acc1Irap)} <span class="mono">(3812)</span></td>
              <td class="num">${fmtEur(acc2Irap)} <span class="mono">(3813)</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  return {
    anno, rai, baseIres, iresComp, accIres, saldoIres, acc1Ires, acc2Ires,
    baseIrap, irapComp, accIrap, saldoIrap, acc1Irap, acc2Irap, totImposte, utileNetto
  };
}

async function registraImposte3112() {
  const d = calcImposteDirette();
  if (d.totImposte <= 0) return alert('Le imposte calcolate sono pari a € 0,00. Verifica il RAI / Base IRAP.');

  const righe = [];
  if (d.iresComp > 0) {
    righe.push({ conto: 'IRES dell\'esercizio', dare: d.iresComp, avere: 0 });
    if (d.accIres > 0) righe.push({ conto: 'IRES c/acconti', dare: 0, avere: d.accIres });
    if (d.saldoIres > 0) righe.push({ conto: 'Debiti per IRES', dare: 0, avere: d.saldoIres });
    else if (d.saldoIres < 0) righe.push({ conto: 'Crediti per IRES', dare: Math.abs(d.saldoIres), avere: 0 });
  }
  if (d.irapComp > 0) {
    righe.push({ conto: 'IRAP dell\'esercizio', dare: d.irapComp, avere: 0 });
    if (d.accIrap > 0) righe.push({ conto: 'IRAP c/acconti', dare: 0, avere: d.accIrap });
    if (d.saldoIrap > 0) righe.push({ conto: 'Debiti per IRAP', dare: 0, avere: d.saldoIrap });
    else if (d.saldoIrap < 0) righe.push({ conto: 'Crediti per IRAP', dare: Math.abs(d.saldoIrap), avere: 0 });
  }

  await registraOInviaChiusura({
    causale: 'AS',
    data: `${d.anno}-12-31`,
    desc: `Imposte dirette dell'esercizio ${d.anno} (IRES ${fmtEur(d.iresComp)} + IRAP ${fmtEur(d.irapComp)})`,
    doc: `IMP-${d.anno}`,
    righe
  });
}

async function generaScadenzeF24Imposte() {
  const d = calcImposteDirette();
  const az = getActiveAzienda();
  const nextY = d.anno + 1;
  const items = [];
  if (d.saldoIres > 0) items.push({ codice: '2003', descrizione: `Saldo IRES es. ${d.anno}`, scadenza: `30/06/${nextY}`, importo: d.saldoIres });
  if (d.acc1Ires > 0)  items.push({ codice: '2001', descrizione: `1° Acconto IRES 40% es. ${nextY}`, scadenza: `30/06/${nextY}`, importo: d.acc1Ires });
  if (d.acc2Ires > 0)  items.push({ codice: '2002', descrizione: `2° Acconto IRES 60% es. ${nextY}`, scadenza: `30/11/${nextY}`, importo: d.acc2Ires });
  if (d.saldoIrap > 0) items.push({ codice: '3800', descrizione: `Saldo IRAP es. ${d.anno}`, scadenza: `30/06/${nextY}`, importo: d.saldoIrap });
  if (d.acc1Irap > 0)  items.push({ codice: '3812', descrizione: `1° Acconto IRAP 40% es. ${nextY}`, scadenza: `30/06/${nextY}`, importo: d.acc1Irap });
  if (d.acc2Irap > 0)  items.push({ codice: '3813', descrizione: `2° Acconto IRAP 60% es. ${nextY}`, scadenza: `30/11/${nextY}`, importo: d.acc2Irap });

  if (!items.length) return alert('Nessun importo a debito per generare scadenze F24.');

  let baseId = Date.now();
  for (const it of items) {
    const f = {
      id: ++baseId,
      azienda_id: az.id,
      codice: it.codice,
      descrizione: it.descrizione,
      scadenza: it.scadenza,
      regime: 'annuale',
      importo: it.importo,
      versato: false
    };
    state.scadenzeF24.unshift(f);
    await sbPushScadenza(f);
  }
  saveLocalState();
  renderAll();
  alert(`✅ Generate ${items.length} scadenze F24 (Saldo + 1° e 2° Acconto IRES/IRAP) nella scheda "IVA & Modello F24"!`);
}

// ============================================================================
// SUB-TAB 3: RIPARTO UTILE / COPERTURA PERDITA (PER FORMA GIURIDICA)
// ============================================================================
function getSocioNomeConto(codice, fallback) {
  const found = state.conti.find(c => c.codice === codice);
  return found ? found.nome : fallback;
}

function syncRipartoFromBilancio(force = true) {
  const riep = getRiepilogoEsercizio();
  const modoEl = document.getElementById('rip-modo');
  const impEl = document.getElementById('rip-importo');
  const csEl = document.getElementById('rip-cap-soc');
  const rlEl = document.getElementById('rip-ris-leg-esist');
  const prelEl = document.getElementById('rip-prelev-titolare');

  if (force || (impEl && !impEl.dataset.touched)) {
    if (modoEl) modoEl.value = riep.risultatoNetto < 0 ? 'perdita' : 'utile';
    if (impEl) impEl.value = Math.abs(riep.risultatoNetto || 25000).toFixed(2);
  }
  if (csEl && (force || !csEl.dataset.touched)) {
    csEl.value = (riep.capitaleSociale || 50000).toFixed(2);
  }
  if (rlEl && (force || !rlEl.dataset.touched)) {
    rlEl.value = (riep.riservaLegale || 0).toFixed(2);
  }
  if (prelEl && (force || !prelEl.dataset.touched)) {
    prelEl.value = (riep.prelevTitolare || 0).toFixed(2);
  }
  if (force) calcRipartoUtilePerdita();
}

function calcRipartoUtilePerdita() {
  const az = getActiveAzienda();
  const forma = az.forma_giuridica || 'S.r.l.';
  const modo = document.getElementById('rip-modo')?.value || 'utile';
  const importo = Math.max(0, parseFloat(document.getElementById('rip-importo')?.value) || 0);

  // Mostra solo i controlli pertinenti alla forma giuridica e al modo
  const boxDitta = document.getElementById('rip-cfg-ditta');
  const boxSnc = document.getElementById('rip-cfg-snc');
  const boxCap = document.getElementById('rip-cfg-capitali');
  const boxSpaAz = document.getElementById('rip-cfg-spa-azioni');
  const boxPerdita = document.getElementById('rip-cfg-perdita');

  const isDitta = forma === 'Ditta individuale';
  const isSnc = forma === 'S.n.c.' || forma === 'S.a.s.';
  const isSpa = forma === 'S.p.A.';
  const isCap = !isDitta && !isSnc;

  if (boxDitta) boxDitta.classList.toggle('hidden', !(isDitta && modo === 'utile'));
  if (boxSnc) boxSnc.classList.toggle('hidden', !(isSnc && modo === 'utile'));
  if (boxCap) boxCap.classList.toggle('hidden', !(isCap && modo === 'utile'));
  if (boxSpaAz) boxSpaAz.classList.toggle('hidden', !(isSpa && modo === 'utile'));
  if (boxPerdita) boxPerdita.classList.toggle('hidden', modo !== 'perdita');

  const badge = document.getElementById('rip-forma-badge');
  if (badge) badge.textContent = `${forma} • ${modo === 'utile' ? 'Riparto Utile' : 'Copertura Perdita'}`;

  let righe = [];
  let rowsTable = [];
  let notaNormativa = '';

  if (modo === 'utile') {
    if (isDitta) {
      const prelev = Math.min(importo, Math.max(0, parseFloat(document.getElementById('rip-prelev-titolare')?.value) || 0));
      const aPatr = +(importo - prelev).toFixed(2);
      righe.push({ conto: 'Utile d\'esercizio', dare: importo, avere: 0 });
      if (prelev > 0) {
        righe.push({ conto: 'Titolare c/prelevamenti extra-gestione', dare: 0, avere: prelev });
        rowsTable.push(['Chiusura prelevamenti del titolare', 'Titolare c/prelevamenti extra-gestione', prelev]);
      }
      if (aPatr > 0) {
        righe.push({ conto: 'Patrimonio netto', dare: 0, avere: aPatr });
        rowsTable.push(['Capitalizzazione residuo utile', 'Patrimonio netto', aPatr]);
      }
      notaNormativa = 'Nella Ditta individuale l\'utile netto chiude gli eventuali prelevamenti extra-gestione del titolare e il residuo incrementa il Patrimonio netto.';
    } else if (isSnc) {
      const pctVol = Math.max(0, Math.min(100, parseFloat(document.getElementById('rip-snc-ris')?.value) || 0));
      const pctA = Math.max(0, Math.min(100, parseFloat(document.getElementById('rip-snc-pct-a')?.value) || 50));
      const qVol = +(importo * (pctVol / 100)).toFixed(2);
      const disp = +(importo - qVol).toFixed(2);
      const qA = +(disp * (pctA / 100)).toFixed(2);
      const qB = +(disp - qA).toFixed(2);
      const contoA = getSocioNomeConto('14.20', 'Socio A c/utili');
      const contoB = getSocioNomeConto('14.21', 'Socio B c/utili');

      righe.push({ conto: 'Utile d\'esercizio', dare: importo, avere: 0 });
      if (qVol > 0) {
        righe.push({ conto: 'Riserva volontaria', dare: 0, avere: qVol });
        rowsTable.push([`Accantonamento Riserva volontaria (${pctVol}%)`, 'Riserva volontaria', qVol]);
      }
      if (qA > 0) {
        righe.push({ conto: contoA, dare: 0, avere: qA });
        rowsTable.push([`Quota utile Socio 1 (${pctA}%)`, contoA, qA]);
      }
      if (qB > 0) {
        righe.push({ conto: contoB, dare: 0, avere: qB });
        rowsTable.push([`Quota utile Socio 2 (${(100 - pctA).toFixed(0)}%)`, contoB, qB]);
      }
      notaNormativa = 'Nella S.n.c. non vi è obbligo di riserva legale: i soci possono destinare una quota a Riserva volontaria e ripartire il residuo secondo le quote pattuite nell\'atto costitutivo (Art. 2263 c.c.).';
    } else {
      // S.r.l. / S.p.A. / Società cooperativa
      const cs = Math.max(0, parseFloat(document.getElementById('rip-cap-soc')?.value) || 0);
      const risLegEsist = Math.max(0, parseFloat(document.getElementById('rip-ris-leg-esist')?.value) || 0);
      const pctStat = Math.max(0, parseFloat(document.getElementById('rip-pct-stat')?.value) || 0);
      const pctStraord = Math.max(0, parseFloat(document.getElementById('rip-pct-straord')?.value) || 0);

      // Art. 2430 c.c.: almeno 5% finché Riserva legale < 1/5 del Capitale Sociale
      const tettoLegale = +(cs * 0.20).toFixed(2);
      const spazioLegale = Math.max(0, +(tettoLegale - risLegEsist).toFixed(2));
      const qLeg5 = +(importo * 0.05).toFixed(2);
      const qLeg = cs > 0 ? Math.min(qLeg5, spazioLegale) : qLeg5;
      const qStat = +(importo * (pctStat / 100)).toFixed(2);
      const qStraord = +(importo * (pctStraord / 100)).toFixed(2);
      const residuoDisp = Math.max(0, +(importo - qLeg - qStat - qStraord).toFixed(2));

      righe.push({ conto: 'Utile d\'esercizio', dare: importo, avere: 0 });
      if (qLeg > 0) {
        righe.push({ conto: 'Riserva legale', dare: 0, avere: qLeg });
        rowsTable.push([`Riserva legale Art. 2430 c.c. (5%, tetto 1/5 CS = ${fmtEur(tettoLegale)})`, 'Riserva legale', qLeg]);
      } else {
        rowsTable.push([`Riserva legale già al tetto 1/5 CS (${fmtEur(tettoLegale)})`, 'Riserva legale', 0]);
      }
      if (qStat > 0) {
        righe.push({ conto: 'Riserva statutaria', dare: 0, avere: qStat });
        rowsTable.push([`Riserva statutaria (${pctStat}%)`, 'Riserva statutaria', qStat]);
      }
      if (qStraord > 0) {
        righe.push({ conto: 'Riserva straordinaria', dare: 0, avere: qStraord });
        rowsTable.push([`Riserva straordinaria (${pctStraord}%)`, 'Riserva straordinaria', qStraord]);
      }

      if (isSpa) {
        const nAzioni = Math.max(1, parseInt(document.getElementById('rip-spa-azioni')?.value, 10) || 10000);
        const divUnitInput = document.getElementById('rip-spa-div');
        const maxDivUnit = Math.floor((residuoDisp / nAzioni) * 20) / 20; // multipli 0,05 €
        let divUnit = parseFloat(divUnitInput?.value);
        if (isNaN(divUnit) || divUnit < 0 || divUnit * nAzioni > residuoDisp + 0.001) {
          divUnit = maxDivUnit;
          if (divUnitInput && !divUnitInput.dataset.touched) divUnitInput.value = divUnit.toFixed(2);
        }
        const totDiv = Math.min(residuoDisp, +(divUnit * nAzioni).toFixed(2));
        const utiliNuovo = +(residuoDisp - totDiv).toFixed(2);
        if (totDiv > 0) {
          righe.push({ conto: 'Azionisti c/dividendi', dare: 0, avere: totDiv });
          rowsTable.push([`Dividendi (${nAzioni.toLocaleString('it-IT')} azioni × ${fmtEur(divUnit)})`, 'Azionisti c/dividendi', totDiv]);
        }
        if (utiliNuovo > 0) {
          righe.push({ conto: 'Utili a nuovo', dare: 0, avere: utiliNuovo });
          rowsTable.push(['Residuo arrotondamento dividendo', 'Utili a nuovo', utiliNuovo]);
        }
        notaNormativa = `S.p.A. — Art. 2430 c.c.: accantonamento obbligatorio del 5% a Riserva legale fino a 1/5 del Capitale Sociale (${fmtEur(tettoLegale)}). Dividendo unitario massimo arrotondato a € 0,05: ${fmtEur(maxDivUnit)}/azione.`;
      } else {
        const pctDist = Math.max(0, Math.min(100, parseFloat(document.getElementById('rip-pct-dist')?.value ?? 100)));
        const totSoci = +(residuoDisp * (pctDist / 100)).toFixed(2);
        const utiliNuovo = +(residuoDisp - totSoci).toFixed(2);
        if (totSoci > 0) {
          righe.push({ conto: 'Soci c/utili da distribuire', dare: 0, avere: totSoci });
          rowsTable.push([`Utili distribuiti ai soci (${pctDist}% del residuo)`, 'Soci c/utili da distribuire', totSoci]);
        }
        if (utiliNuovo > 0) {
          righe.push({ conto: 'Utili a nuovo', dare: 0, avere: utiliNuovo });
          rowsTable.push(['Utile portato a nuovo', 'Utili a nuovo', utiliNuovo]);
        }
        notaNormativa = `S.r.l. — Art. 2430 c.c.: accantonamento obbligatorio del 5% a Riserva legale fino al raggiungimento di 1/5 del Capitale Sociale (${fmtEur(tettoLegale)}).`;
      }
    }
  } else {
    // COPERTURA PERDITA D'ESERCIZIO
    const modCop = document.getElementById('rip-perdita-modo')?.value || 'rinvio';
    righe.push({ conto: 'Perdita d\'esercizio', dare: 0, avere: importo });
    if (modCop === 'rinvio') {
      righe.unshift({ conto: 'Perdite a nuovo', dare: importo, avere: 0 });
      rowsTable.push(['Rinvio della perdita al futuro esercizio', 'Perdite a nuovo', importo]);
      notaNormativa = 'La perdita viene rinviata al nuovo esercizio nel conto "Perdite a nuovo" (da coprire con futuri utili o riserve).';
    } else if (modCop === 'riserva') {
      const cRis = isDitta ? 'Patrimonio netto' : (isSnc ? 'Riserva volontaria' : 'Riserva straordinaria');
      righe.unshift({ conto: cRis, dare: importo, avere: 0 });
      rowsTable.push([`Copertura mediante utilizzo riserve/PN`, cRis, importo]);
      notaNormativa = isCap
        ? 'Nelle società di capitali le perdite si coprono attingendo prima dalle riserve disponibili (Straordinaria, Statutaria) e solo in ultima istanza dalla Riserva legale.'
        : 'Copertura immediata della perdita tramite riduzione del Patrimonio netto / Riserva volontaria.';
    } else if (modCop === 'capitale') {
      const cCap = isDitta ? 'Patrimonio netto' : 'Capitale sociale';
      righe.unshift({ conto: cCap, dare: importo, avere: 0 });
      rowsTable.push(['Riduzione del Capitale per perdite (Art. 2446 c.c.)', cCap, importo]);
      notaNormativa = 'Riduzione del Capitale sociale (obbligatoria nelle società di capitali se la perdita supera 1/3 del capitale e non diminuisce entro l\'esercizio successivo, Art. 2446 c.c.).';
    } else {
      const cReint = isSpa ? 'Azionisti c/reintegro' : (isDitta ? 'Banca X c/c' : 'Soci c/reintegro');
      righe.unshift({ conto: cReint, dare: importo, avere: 0 });
      rowsTable.push(['Reintegro perdita da parte dei soci / titolare', cReint, importo]);
      notaNormativa = 'I soci deliberano di reintegrare la perdita mediante nuovi versamenti in denaro senza ridurre il capitale sociale.';
    }
  }

  const out = document.getElementById('rip-prospetto-out');
  if (out) {
    out.innerHTML = `
      <div style="padding:9px 12px;border-radius:10px;background:var(--primary-soft);color:var(--primary);font-size:12.5px;margin-bottom:10px;">
        <strong>Normativa (${escapeHtml(forma)}):</strong> ${escapeHtml(notaNormativa)}
      </div>
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>Destinazione / Copertura</th><th>Conto Contabile</th><th class="num">Importo</th></tr></thead>
          <tbody>
            ${rowsTable.map(row => `<tr><td>${escapeHtml(row[0])}</td><td><strong>${escapeHtml(row[1])}</strong></td><td class="num"><strong>${fmtEur(row[2])}</strong></td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
  return { forma, modo, importo, righe, rowsTable, notaNormativa };
}

async function registraRipartoUtilePerdita() {
  const res = calcRipartoUtilePerdita();
  if (res.importo <= 0) return alert('Inserisci un importo valido per l\'Utile o la Perdita.');
  const nextY = Number(getChiusuraAnno()) + 1;
  await registraOInviaChiusura({
    causale: 'RU',
    data: `${nextY}-04-30`,
    desc: `${res.modo === 'utile' ? 'Delibera riparto utile' : 'Copertura perdita'} es. ${getChiusuraAnno()} (${res.forma})`,
    doc: `DELIB-${nextY}`,
    righe: res.righe
  });
}

// ============================================================================
// SUB-TAB 4: CHIUSURA AL 31/12 & RIAPERTURA AL 01/01
// ============================================================================
function renderChiusuraWorkflow() {
  const anno = getChiusuraAnno();
  const nextY = String(Number(anno) + 1);
  const opsAnno = getActiveOps({ anno });
  const mastriniTutti = computeMastrini({ anno });

  let openCosti = [], openRicavi = [], openAttivo = [], openPassivo = [];
  let saldoCE = 0;

  mastriniTutti.forEach(m => {
    const meta = getContoMeta(m.conto);
    const diff = +(m.totD - m.totA).toFixed(2);
    if (Math.abs(diff) < 0.01) return;
    if (m.conto === 'Conto di risultato economico') {
      saldoCE = diff; // <0 significa Ricavi > Costi (Utile), >0 significa Perdita
      return;
    }
    if (m.conto === 'Bilancio di chiusura' || m.conto === 'Bilancio di apertura') return;

    if (meta.nat === 'COSTO' || (meta.nat === 'RICAVO' && diff > 0)) {
      openCosti.push({ conto: m.conto, saldo: Math.abs(diff), lato: diff > 0 ? 'D' : 'A' });
    } else if (meta.nat === 'RICAVO') {
      openRicavi.push({ conto: m.conto, saldo: Math.abs(diff), lato: 'A' });
    } else if (diff > 0) {
      openAttivo.push({ conto: m.conto, saldo: diff });
    } else {
      openPassivo.push({ conto: m.conto, saldo: Math.abs(diff) });
    }
  });

  const hasChiusura = opsAnno.some(o => String(o.causale || '').toUpperCase() === 'CH');
  const hasAperturaNext = getActiveOps({ anno: nextY }).some(o => String(o.causale || '').toUpperCase() === 'AP');

  const summary = document.getElementById('ch-workflow-status');
  if (summary) {
    summary.innerHTML = `
      <div class="grid-4" style="margin-bottom:12px;">
        <div class="card" style="padding:11px;"><div class="label">Conti Economici Aperti (${anno})</div><strong style="font-size:17px;">${openCosti.length + openRicavi.length}</strong><div style="font-size:11px;color:var(--muted);">${openCosti.length} costi · ${openRicavi.length} ricavi</div></div>
        <div class="card" style="padding:11px;"><div class="label">Saldo Conto Risultato Eco.</div><strong style="font-size:17px;">${Math.abs(saldoCE) < 0.01 ? '€ 0,00' : (saldoCE < 0 ? 'Utile ' + fmtEur(Math.abs(saldoCE)) : 'Perdita ' + fmtEur(saldoCE))}</strong><div style="font-size:11px;color:var(--muted);">${Math.abs(saldoCE) < 0.01 ? 'Chiuso / non ancora epilogato' : 'Pronto per Passo 2'}</div></div>
        <div class="card" style="padding:11px;"><div class="label">Conti Patrimoniali Aperti (${anno})</div><strong style="font-size:17px;">${openAttivo.length + openPassivo.length}</strong><div style="font-size:11px;color:var(--muted);">${openAttivo.length} Attività · ${openPassivo.length} Passività/PN</div></div>
        <div class="card" style="padding:11px;"><div class="label">Stato Esercizio ${anno} → ${nextY}</div><strong style="font-size:14px;color:${hasChiusura ? 'var(--success)' : 'var(--warning)'};">${hasChiusura ? '✅ Chiuso al 31/12' : '⏳ Aperto'}</strong><div style="font-size:11px;color:var(--muted);">${hasAperturaNext ? `✅ Riaperto al 01/01/${nextY}` : `In attesa riapertura ${nextY}`}</div></div>
      </div>
    `;
  }

  // Rileva eventuali conti da stornare all'inizio dell'anno attivo
  const storniBox = document.getElementById('ch-storni-box');
  if (storniBox) {
    const contiStorno = mastriniTutti.filter(m => {
      const diff = +(m.totD - m.totA).toFixed(2);
      if (Math.abs(diff) < 0.01) return false;
      return ['Merci', 'Risconti attivi', 'Risconti passivi', 'Ratei attivi', 'Ratei passivi'].includes(m.conto);
    });
    if (!contiStorno.length) {
      storniBox.innerHTML = `<div style="font-size:12.5px;color:var(--muted);">Nessun saldo di Merci, Ratei o Risconti da stornare nell'esercizio ${anno}. (Dopo la riapertura al 01/01/${nextY}, i saldi da stornare compariranno qui automaticamente!)</div>`;
    } else {
      storniBox.innerHTML = contiStorno.map(m => {
        const diff = +(m.totD - m.totA).toFixed(2);
        const val = Math.abs(diff);
        return `
          <div class="row-between" style="padding:8px 0;border-bottom:1px solid var(--border);font-size:12.5px;">
            <div><strong>${escapeHtml(m.conto)}</strong> — Saldo ${diff > 0 ? 'D' : 'A'} <strong>${fmtEur(val)}</strong></div>
            <button class="btn btn-sm btn-primary" onclick="eseguiStornoIniziale('${escapeHtml(m.conto)}', ${val})">↩ Storna al 01/01/${anno}</button>
          </div>
        `;
      }).join('');
    }
  }
}

async function eseguiPasso1Epilogo() {
  const anno = getChiusuraAnno();
  const mastrini = computeMastrini({ anno });
  const righeRicavi = [];
  const righeCosti = [];
  let totRic = 0, totCos = 0;

  mastrini.forEach(m => {
    const meta = getContoMeta(m.conto);
    const diff = +(m.totD - m.totA).toFixed(2);
    if (Math.abs(diff) < 0.01) return;
    if (meta.nat === 'COSTO' && diff > 0) {
      righeCosti.push({ conto: m.conto, dare: 0, avere: diff });
      totCos = +(totCos + diff).toFixed(2);
    } else if (meta.nat === 'COSTO' && diff < 0) {
      righeRicavi.push({ conto: m.conto, dare: Math.abs(diff), avere: 0 });
      totRic = +(totRic + Math.abs(diff)).toFixed(2);
    } else if (meta.nat === 'RICAVO' && diff < 0) {
      righeRicavi.push({ conto: m.conto, dare: Math.abs(diff), avere: 0 });
      totRic = +(totRic + Math.abs(diff)).toFixed(2);
    } else if (meta.nat === 'RICAVO' && diff > 0) {
      righeCosti.push({ conto: m.conto, dare: 0, avere: diff });
      totCos = +(totCos + diff).toFixed(2);
    }
  });

  if (!righeRicavi.length && !righeCosti.length) {
    return alert(`Tutti i conti economici di Costo e Ricavo dell'esercizio ${anno} risultano già chiusi!`);
  }

  if (righeRicavi.length) {
    await registraOInviaChiusura({
      causale: 'CE',
      data: `${anno}-12-31`,
      desc: `Chiusura 31/12 — Epilogo Ricavi al Conto di risultato economico (${anno})`,
      doc: `CH-RIC-${anno}`,
      righe: [...righeRicavi, { conto: 'Conto di risultato economico', dare: 0, avere: totRic }],
      forceDirect: true
    });
  }
  if (righeCosti.length) {
    await registraOInviaChiusura({
      causale: 'CE',
      data: `${anno}-12-31`,
      desc: `Chiusura 31/12 — Epilogo Costi al Conto di risultato economico (${anno})`,
      doc: `CH-COS-${anno}`,
      righe: [{ conto: 'Conto di risultato economico', dare: totCos, avere: 0 }, ...righeCosti],
      forceDirect: true
    });
  }
  alert(`✅ Passo 1 completato! Epilogati Ricavi (${fmtEur(totRic)}) e Costi (${fmtEur(totCos)}) al Conto di risultato economico.`);
}

async function eseguiPasso2Risultato() {
  const anno = getChiusuraAnno();
  const mCe = computeMastrini({ anno }).find(m => m.conto === 'Conto di risultato economico');
  if (!mCe) return alert('Esegui prima il Passo 1 (Epilogo Costi e Ricavi al Conto di risultato economico).');
  const diff = +(mCe.totD - mCe.totA).toFixed(2);
  if (Math.abs(diff) < 0.01) return alert('Il Conto di risultato economico è già chiuso a € 0,00!');

  if (diff < 0) {
    const utile = Math.abs(diff);
    await registraOInviaChiusura({
      causale: 'CE',
      data: `${anno}-12-31`,
      desc: `Chiusura 31/12 — Rilevazione Utile d'esercizio ${anno}`,
      doc: `CH-UTI-${anno}`,
      righe: [
        { conto: 'Conto di risultato economico', dare: utile, avere: 0 },
        { conto: 'Utile d\'esercizio', dare: 0, avere: utile }
      ],
      forceDirect: true
    });
    alert(`✅ Passo 2 completato! Rilevato Utile d'esercizio di ${fmtEur(utile)}.`);
  } else {
    const perdita = diff;
    await registraOInviaChiusura({
      causale: 'CE',
      data: `${anno}-12-31`,
      desc: `Chiusura 31/12 — Rilevazione Perdita d'esercizio ${anno}`,
      doc: `CH-PER-${anno}`,
      righe: [
        { conto: 'Perdita d\'esercizio', dare: perdita, avere: 0 },
        { conto: 'Conto di risultato economico', dare: 0, avere: perdita }
      ],
      forceDirect: true
    });
    alert(`✅ Passo 2 completato! Rilevata Perdita d'esercizio di ${fmtEur(perdita)}.`);
  }
}

async function eseguiPasso3ChiusuraGenerale() {
  const anno = getChiusuraAnno();
  const mastrini = computeMastrini({ anno });

  const openEco = mastrini.filter(m => {
    const meta = getContoMeta(m.conto);
    return (meta.nat === 'COSTO' || meta.nat === 'RICAVO' || m.conto === 'Conto di risultato economico')
      && Math.abs(m.totD - m.totA) >= 0.01;
  });
  if (openEco.length) {
    return alert('Prima di chiudere lo Stato Patrimoniale devi completare il Passo 1 (Epilogo) e il Passo 2 (Utile/Perdita)!');
  }

  const righeAttivo = [];
  const righePassivo = [];
  let totAtt = 0, totPass = 0;

  mastrini.forEach(m => {
    if (['Bilancio di chiusura', 'Bilancio di apertura'].includes(m.conto)) return;
    const diff = +(m.totD - m.totA).toFixed(2);
    if (Math.abs(diff) < 0.01) return;
    if (diff > 0) {
      righeAttivo.push({ conto: m.conto, dare: 0, avere: diff });
      totAtt = +(totAtt + diff).toFixed(2);
    } else {
      righePassivo.push({ conto: m.conto, dare: Math.abs(diff), avere: 0 });
      totPass = +(totPass + Math.abs(diff)).toFixed(2);
    }
  });

  if (!righeAttivo.length && !righePassivo.length) {
    return alert(`I conti patrimoniali dell'esercizio ${anno} risultano già chiusi!`);
  }

  if (righeAttivo.length) {
    await registraOInviaChiusura({
      causale: 'CH',
      data: `${anno}-12-31`,
      desc: `Chiusura Generale 31/12 — Chiusura Attività a Bilancio di chiusura (${anno})`,
      doc: `CH-ATT-${anno}`,
      righe: [{ conto: 'Bilancio di chiusura', dare: totAtt, avere: 0 }, ...righeAttivo],
      forceDirect: true
    });
  }
  if (righePassivo.length) {
    await registraOInviaChiusura({
      causale: 'CH',
      data: `${anno}-12-31`,
      desc: `Chiusura Generale 31/12 — Chiusura Passività e PN a Bilancio di chiusura (${anno})`,
      doc: `CH-PAS-${anno}`,
      righe: [...righePassivo, { conto: 'Bilancio di chiusura', dare: 0, avere: totPass }],
      forceDirect: true
    });
  }
  alert(`✅ Passo 3 completato! Tutti i conti patrimoniali dell'esercizio ${anno} sono chiusi al 31/12 (Totale Attivo/Passivo: ${fmtEur(totAtt)}). Ora puoi procedere al Passo 4 (Riapertura al 01/01/${Number(anno) + 1})!`);
}

async function eseguiPasso4Riapertura() {
  const anno = getChiusuraAnno();
  const nextY = String(Number(anno) + 1);
  const opsCh = getActiveOps({ anno }).filter(o => String(o.causale || '').toUpperCase() === 'CH');
  if (!opsCh.length) {
    return alert(`Esegui prima il Passo 3 (Chiusura Generale al 31/12/${anno})!`);
  }
  const giaAperta = getActiveOps({ anno: nextY }).some(o => String(o.causale || '').toUpperCase() === 'AP');
  if (giaAperta && !confirm(`Esiste già una scrittura di riapertura nell'esercizio ${nextY}. Vuoi comunque registrarla di nuovo?`)) {
    return;
  }

  const righeAtt = [];
  const righePass = [];
  let totAtt = 0, totPass = 0;

  opsCh.forEach(op => {
    op.righe.forEach(r => {
      if (r.conto === 'Bilancio di chiusura') return;
      if (r.avere > 0) {
        righeAtt.push({ conto: r.conto, dare: r.avere, avere: 0 });
        totAtt = +(totAtt + r.avere).toFixed(2);
      } else if (r.dare > 0) {
        righePass.push({ conto: r.conto, dare: 0, avere: r.dare });
        totPass = +(totPass + r.dare).toFixed(2);
      }
    });
  });

  if (righeAtt.length) {
    await registraOInviaChiusura({
      causale: 'AP',
      data: `${nextY}-01-01`,
      desc: `Riapertura Generale 01/01/${nextY} — Riapertura Attività da Bilancio di apertura`,
      doc: `AP-ATT-${nextY}`,
      righe: [...righeAtt, { conto: 'Bilancio di apertura', dare: 0, avere: totAtt }],
      forceDirect: true
    });
  }
  if (righePass.length) {
    await registraOInviaChiusura({
      causale: 'AP',
      data: `${nextY}-01-01`,
      desc: `Riapertura Generale 01/01/${nextY} — Riapertura Passività e PN da Bilancio di apertura`,
      doc: `AP-PAS-${nextY}`,
      righe: [{ conto: 'Bilancio di apertura', dare: totPass, avere: 0 }, ...righePass],
      forceDirect: true
    });
  }

  state.activeAnno = nextY;
  saveLocalState();
  renderAll();
  renderChiusuraView();
  alert(`🎉 Conti riaperti con successo al 01/01/${nextY}! Il selettore in alto è stato spostato sull'Esercizio ${nextY}.`);
}

async function eseguiStornoIniziale(conto, val) {
  const anno = getChiusuraAnno();
  let righe = [];
  let desc = '';
  if (conto === 'Merci') {
    righe = [{ conto: 'Merci c/esistenze iniziali', dare: val, avere: 0 }, { conto: 'Merci', dare: 0, avere: val }];
    desc = `Giroconto iniziale 01/01/${anno} — Esistenze iniziali di merci`;
  } else if (conto === 'Risconti attivi') {
    const dest = prompt('Conto di costo su cui stornare il Risconto attivo:', 'Assicurazioni') || 'Assicurazioni';
    righe = [{ conto: dest, dare: val, avere: 0 }, { conto: 'Risconti attivi', dare: 0, avere: val }];
    desc = `Storno iniziale 01/01/${anno} — Risconto attivo su ${dest}`;
  } else if (conto === 'Risconti passivi') {
    const dest = prompt('Conto di ricavo su cui stornare il Risconto passivo:', 'Fitti attivi') || 'Fitti attivi';
    righe = [{ conto: 'Risconti passivi', dare: val, avere: 0 }, { conto: dest, dare: 0, avere: val }];
    desc = `Storno iniziale 01/01/${anno} — Risconto passivo su ${dest}`;
  } else if (conto === 'Ratei attivi') {
    const dest = prompt('Conto di ricavo su cui chiudere il Rateo attivo:', 'Interessi attivi bancari') || 'Interessi attivi bancari';
    righe = [{ conto: dest, dare: val, avere: 0 }, { conto: 'Ratei attivi', dare: 0, avere: val }];
    desc = `Storno iniziale 01/01/${anno} — Rateo attivo su ${dest}`;
  } else {
    const dest = prompt('Conto di costo su cui chiudere il Rateo passivo:', 'Interessi passivi su mutui') || 'Interessi passivi su mutui';
    righe = [{ conto: 'Ratei passivi', dare: val, avere: 0 }, { conto: dest, dare: 0, avere: val }];
    desc = `Storno iniziale 01/01/${anno} — Rateo passivo su ${dest}`;
  }

  await registraOInviaChiusura({
    causale: 'AP',
    data: `${anno}-01-01`,
    desc,
    doc: `STORNO-${anno}`,
    righe
  });
}

// ============================================================================
// COLLEGAMENTO RAPIDO A BILANCIOSCUOLA APP (BILANCIO 2424-2427, OIC 10, INDICI)
// ============================================================================
function openBilancioScuola() {
  const base = 'https://bilancioscuolaapp.vercel.app/';
  const params = new URLSearchParams();
  if (typeof state !== 'undefined') {
    if (state.classCode) params.set('classe', state.classCode);
    if (state.studentCode) params.set('studente', state.studentCode);
    if (state.activeYear && state.activeYear !== 'TUTTI') params.set('anno', state.activeYear);
  }
  const qs = params.toString();
  window.open(qs ? `${base}?${qs}` : base, '_blank', 'noopener');
}
