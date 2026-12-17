// ============================================================================
// ContaScuola — Esercitazione Guidata in Prima Nota: Missione 3ª Turismo (13 Op.)
// Include: guida passo-passo, verifica automatica sulle scritture reali,
// consegna cloud su audit_log e Stampa Fascicolo Completo PDF
// (Prima Nota + Liquidazione IVA + Situazione Contabile).
// ============================================================================
(function () {
  'use strict';

  const MISSION_OPS = [
    {
      num: 1, data: '2026-12-01', causale: 'VR', doc: 'Atto / Vers. Iniziale',
      title: 'Dotazione iniziale in Banca',
      text: 'Si avvia la gestione dell’Hotel Stella del Salento S.r.l. con un conferimento iniziale di <strong>€ 20.000,00</strong> versati sul conto corrente <strong>Banca X c/c</strong>.',
      hint: 'DARE: 06.01 Banca X c/c (€ 20.000) · AVERE: 10.02 Patrimonio netto (oppure 10.01 Capitale sociale) (€ 20.000).',
      checks: [
        { side: 'D', aliases: ['banca x c/c'], amount: 20000, label: 'Banca X c/c in DARE (€ 20.000)' },
        { side: 'A', aliases: ['patrimonio netto', 'capitale sociale'], amount: 20000, label: 'Patrimonio netto / Capitale sociale in AVERE (€ 20.000)' }
      ]
    },
    {
      num: 2, data: '2026-12-03', causale: 'HA', doc: 'Fatt. Acq. n. 101',
      title: 'Fattura acquisto derrate alimentari (IVA 4% · 30 gg)',
      text: 'Ricevuta fattura n. 101 da Agricola Salentina per derrate fresche (ortaggi, olio, farina): imponibile <strong>€ 500,00</strong> + <strong>IVA 4%</strong>. Pagamento a 30 giorni.',
      hint: 'IVA 4% di € 500 = € 20 (tot. € 520). DARE: 20.05 Derrate alimentari e bevande c/acquisti (€ 500) + 16.01 IVA ns/credito (€ 20) · AVERE: 14.01 Debiti v/fornitori (€ 520).',
      checks: [
        { side: 'D', aliases: ['derrate alimentari e bevande c/acquisti', 'merci c/acquisti', 'materie prime c/acquisti'], amount: 500, label: 'Derrate alimentari (20.05) in DARE (€ 500)' },
        { side: 'D', aliases: ['iva ns/credito'], amount: 20, label: 'IVA ns/credito 4% in DARE (€ 20)' },
        { side: 'A', aliases: ['debiti v/fornitori'], amount: 520, label: 'Debiti v/fornitori (14.01) in AVERE (€ 520)' }
      ]
    },
    {
      num: 3, data: '2026-12-05', causale: 'HA', doc: 'Fatt. Acq. n. 118',
      title: 'Fattura materiali alberghieri/Spa (IVA 22% · 1ª scrittura: Fattura)',
      text: 'Ricevuta fattura n. 118 per kit cortesia camere e prodotti Spa: <strong>€ 300,00</strong> + <strong>IVA 22%</strong>, pagata contestualmente con bonifico. <strong>Regola Registro IVA:</strong> registra prima la fattura transitando sempre da <strong>14.01 Debiti v/fornitori</strong>!',
      hint: 'IVA 22% di € 300 = € 66 (tot. € 366). DARE: 20.18 Materiali di consumo alberghiero e Spa (€ 300) + 16.01 IVA ns/credito (€ 66) · AVERE: 14.01 Debiti v/fornitori (€ 366).',
      checks: [
        { side: 'D', aliases: ['materiali di consumo alberghiero e spa', 'merci c/acquisti', 'costi per servizi'], amount: 300, label: 'Materiali alberghiero e Spa (20.18) in DARE (€ 300)' },
        { side: 'D', aliases: ['iva ns/credito'], amount: 66, label: 'IVA ns/credito 22% in DARE (€ 66)' },
        { side: 'A', aliases: ['debiti v/fornitori'], amount: 366, label: 'Debiti v/fornitori (14.01) in AVERE (€ 366)' }
      ]
    },
    {
      num: 4, data: '2026-12-05', causale: 'PG', doc: 'Bonifico Fatt. 118',
      title: 'Pagamento contestuale Fattura n. 118 (2ª scrittura: Bonifico)',
      text: 'Contestualmente alla fattura n. 118, si chiude il debito verso il fornitore Spa di <strong>€ 366,00</strong> con bonifico addebitato su <strong>Banca X c/c</strong>.',
      hint: 'DARE: 14.01 Debiti v/fornitori (€ 366 — si chiude!) · AVERE: 06.01 Banca X c/c (€ 366).',
      checks: [
        { side: 'D', aliases: ['debiti v/fornitori'], amount: 366, label: 'Debiti v/fornitori (14.01) in DARE (€ 366)' },
        { side: 'A', aliases: ['banca x c/c'], amount: 366, label: 'Banca X c/c in AVERE (€ 366)' }
      ]
    },
    {
      num: 5, data: '2026-12-07', causale: 'SR', doc: 'Bolletta Enel n. 44',
      title: 'Bolletta Energia Elettrica & Utenze (IVA 22% · 30 gg)',
      text: 'Ricevuta bolletta energia elettrica dell’hotel: imponibile <strong>€ 250,00</strong> + <strong>IVA 22%</strong>. Scadenza a 30 giorni.',
      hint: 'IVA 22% di € 250 = € 55 (tot. € 305). DARE: 20.12 Energia elettrica e utenze (€ 250) + 16.01 IVA ns/credito (€ 55) · AVERE: 14.01 Debiti v/fornitori (€ 305).',
      checks: [
        { side: 'D', aliases: ['energia elettrica e utenze', 'costi per servizi'], amount: 250, label: 'Energia elettrica e utenze (20.12) in DARE (€ 250)' },
        { side: 'D', aliases: ['iva ns/credito'], amount: 55, label: 'IVA ns/credito 22% in DARE (€ 55)' },
        { side: 'A', aliases: ['debiti v/fornitori'], amount: 305, label: 'Debiti v/fornitori (14.01) in AVERE (€ 305)' }
      ]
    },
    {
      num: 6, data: '2026-12-09', causale: 'SR', doc: 'Fatt. Fibra/Tel n. 89',
      title: 'Fattura Spese Telefoniche & Fibra (IVA 22% · 1ª scrittura: Fattura)',
      text: 'Ricevuta fattura n. 89 telefonia e fibra Wi-Fi hotel (con addebito SDD immediato): imponibile <strong>€ 100,00</strong> + <strong>IVA 22%</strong>. Registra prima la fattura su <strong>14.01 Debiti v/fornitori</strong> per il Registro IVA Acquisti!',
      hint: 'IVA 22% di € 100 = € 22 (tot. € 122). DARE: 20.19 Spese telefoniche e connettività (o 20.10) (€ 100) + 16.01 IVA ns/credito (€ 22) · AVERE: 14.01 Debiti v/fornitori (€ 122).',
      checks: [
        { side: 'D', aliases: ['spese telefoniche e connettività', 'costi per servizi'], amount: 100, label: 'Spese telefoniche (20.19) in DARE (€ 100)' },
        { side: 'D', aliases: ['iva ns/credito'], amount: 22, label: 'IVA ns/credito 22% in DARE (€ 22)' },
        { side: 'A', aliases: ['debiti v/fornitori'], amount: 122, label: 'Debiti v/fornitori (14.01) in AVERE (€ 122)' }
      ]
    },
    {
      num: 7, data: '2026-12-09', causale: 'PG', doc: 'Addebito SDD Fatt. 89',
      title: 'Regolamento SDD Fattura Telefonica n. 89 (2ª scrittura: Banca)',
      text: 'Registra l’addebito SDD contestuale su <strong>Banca X c/c</strong> per chiudere il debito verso la compagnia telefonica di <strong>€ 122,00</strong>.',
      hint: 'DARE: 14.01 Debiti v/fornitori (€ 122 — si chiude!) · AVERE: 06.01 Banca X c/c (€ 122).',
      checks: [
        { side: 'D', aliases: ['debiti v/fornitori'], amount: 122, label: 'Debiti v/fornitori (14.01) in DARE (€ 122)' },
        { side: 'A', aliases: ['banca x c/c'], amount: 122, label: 'Banca X c/c in AVERE (€ 122)' }
      ]
    },
    {
      num: 8, data: '2026-12-11', causale: 'IN', doc: 'Bonifico Acconto TO',
      title: 'Incasso Acconto da Tour Operator (1ª scrittura: Bonifico)',
      text: 'Il Tour Operator Salento Discovery versa in banca un acconto di <strong>€ 440,00</strong> (comprensivo di IVA 10%). Registra l’incasso transitando dal partitario cliente <strong>05.01 Crediti v/clienti</strong>.',
      hint: 'DARE: 06.01 Banca X c/c (€ 440) · AVERE: 05.01 Crediti v/clienti (€ 440). Nella scrittura successiva emetterai la fattura di acconto chiudendo 05.01!',
      checks: [
        { side: 'D', aliases: ['banca x c/c'], amount: 440, label: 'Banca X c/c in DARE (€ 440)' },
        { side: 'A', aliases: ['crediti v/clienti'], amount: 440, label: 'Crediti v/clienti (05.01) in AVERE (€ 440)' }
      ]
    },
    {
      num: 9, data: '2026-12-11', causale: 'HV', doc: 'Fatt. Acconto n. 12',
      title: 'Emissione Fattura di Acconto (2ª scrittura: Registro IVA Vendite)',
      text: 'Si emette la fattura di acconto n. 12 al Tour Operator per <strong>€ 400,00</strong> di imponibile + <strong>€ 40,00</strong> di IVA 10% (= <strong>€ 440,00</strong>). Ricorda: l’acconto NON è un ricavo ma un debito su <strong>14.04 Clienti c/acconti</strong>!',
      hint: 'DARE: 05.01 Crediti v/clienti (€ 440 — chiude l’incasso precedente!) · AVERE: 14.04 Clienti c/acconti (€ 400) + 16.02 IVA ns/debito (€ 40).',
      checks: [
        { side: 'D', aliases: ['crediti v/clienti'], amount: 440, label: 'Crediti v/clienti (05.01) in DARE (€ 440)' },
        { side: 'A', aliases: ['clienti c/acconti'], amount: 400, label: 'Clienti c/acconti (14.04) in AVERE (€ 400)' },
        { side: 'A', aliases: ['iva ns/debito'], amount: 40, label: 'IVA ns/debito 10% in AVERE (€ 40)' }
      ]
    },
    {
      num: 10, data: '2026-12-13', causale: 'HV', doc: 'Fatt. Camera 104',
      title: 'Fattura Check-out Ospite Privato + Art. 15 (1ª scrittura: Fattura)',
      text: 'Check-out Camera 104 (incassato con POS): emetti prima la fattura transitando da <strong>05.01 Crediti v/clienti</strong>! Pernottamento <strong>€ 300,00</strong> + cena <strong>€ 100,00</strong> (IVA 10% = € 40) + imposta di soggiorno <strong>€ 8,00</strong> (Art. 15). Totale: <strong>€ 448,00</strong>.',
      hint: 'DARE: 05.01 Crediti v/clienti (€ 448) · AVERE: 30.09 Alloggio (€ 300) + 30.10 Ristorazione (€ 100) + 16.02 IVA ns/debito (€ 40) + 14.13 Comune (€ 8).',
      checks: [
        { side: 'D', aliases: ['crediti v/clienti'], amount: 448, label: 'Crediti v/clienti (05.01) in DARE (€ 448)' },
        { side: 'A', aliases: ['ricavi prestazioni alberghiere (alloggio)'], amount: 300, label: 'Ricavi Alloggio (30.09) in AVERE (€ 300)' },
        { side: 'A', aliases: ['ricavi ristorazione e bar'], amount: 100, label: 'Ricavi Ristorazione (30.10) in AVERE (€ 100)' },
        { side: 'A', aliases: ['iva ns/debito'], amount: 40, label: 'IVA ns/debito 10% in AVERE (€ 40)' },
        { side: 'A', aliases: ['debiti v/comune per imposta di soggiorno'], amount: 8, label: 'Debiti v/Comune (14.13) in AVERE (€ 8)' }
      ]
    },
    {
      num: 11, data: '2026-12-13', causale: 'IN', doc: 'Incasso POS Cam. 104',
      title: 'Incasso POS contestuale Camera 104 (2ª scrittura: Banca)',
      text: 'Contestualmente alla fattura della Camera 104, registra l’accredito POS di <strong>€ 448,00</strong> su <strong>Banca X c/c</strong> chiudendo il credito verso il cliente.',
      hint: 'DARE: 06.01 Banca X c/c (€ 448) · AVERE: 05.01 Crediti v/clienti (€ 448 — si chiude!).',
      checks: [
        { side: 'D', aliases: ['banca x c/c'], amount: 448, label: 'Banca X c/c in DARE (€ 448)' },
        { side: 'A', aliases: ['crediti v/clienti'], amount: 448, label: 'Crediti v/clienti (05.01) in AVERE (€ 448)' }
      ]
    },
    {
      num: 12, data: '2026-12-15', causale: 'HV', doc: 'Fatt. Business n. 208',
      title: 'Check-out Cliente Business a 30 gg (Doppia IVA 10% + 22% + Art. 15)',
      text: 'Fattura a 30 giorni (<strong>05.01 Crediti v/clienti</strong>) per Puglia Tech S.r.l.: pernottamento <strong>€ 200,00</strong> (IVA 10% = € 20) + noleggio sala meeting <strong>€ 150,00</strong> (IVA 22% = € 33) + imposta di soggiorno <strong>€ 3,00</strong>. Totale fattura: <strong>€ 406,00</strong>.',
      hint: 'DARE: 05.01 Crediti v/clienti (€ 406) · AVERE: 30.09 Alloggio (€ 200) + 30.03 Ricavi per prestazioni (€ 150) + 16.02 IVA ns/debito (€ 53) + 14.13 Comune (€ 3).',
      checks: [
        { side: 'D', aliases: ['crediti v/clienti'], amount: 406, label: 'Crediti v/clienti (05.01) in DARE (€ 406)' },
        { side: 'A', aliases: ['ricavi prestazioni alberghiere (alloggio)'], amount: 200, label: 'Ricavi Alloggio (30.09) in AVERE (€ 200)' },
        { side: 'A', aliases: ['ricavi per prestazioni', 'ricavi centro benessere e spa'], amount: 150, label: 'Ricavi per prestazioni (30.03) in AVERE (€ 150)' },
        { side: 'A', aliases: ['iva ns/debito'], amount: 53, label: 'IVA ns/debito (10%+22%) in AVERE (€ 53)' },
        { side: 'A', aliases: ['debiti v/comune per imposta di soggiorno'], amount: 3, label: 'Debiti v/Comune (14.13) in AVERE (€ 3)' }
      ]
    },
    {
      num: 13, data: '2026-12-18', causale: 'HV', doc: 'Fatt. Saldo Gruppo n. 19',
      title: 'Check-out Gruppo Tour Operator a saldo (Storno Acconto € 400!)',
      text: 'Fattura a saldo (30 gg) al Tour Operator: alloggio <strong>€ 800,00</strong> + degustazione ristorante <strong>€ 200,00</strong> (tot. ricavi € 1.000). Stornando l’acconto di <strong>€ 400,00</strong>, l’IVA 10% si calcola solo sul saldo (€ 600 → <strong>€ 60,00</strong>) + imposta di soggiorno <strong>€ 16,00</strong>. Saldo da incassare: <strong>€ 676,00</strong>.',
      hint: 'DARE: 05.01 Crediti v/clienti (€ 676) + 14.04 Clienti c/acconti (€ 400 — si chiude!) · AVERE: 30.09 Alloggio (€ 800) + 30.10 Ristorazione (€ 200) + 16.02 IVA ns/debito (€ 60) + 14.13 Comune (€ 16).',
      checks: [
        { side: 'D', aliases: ['crediti v/clienti'], amount: 676, label: 'Crediti v/clienti (05.01) in DARE (€ 676)' },
        { side: 'D', aliases: ['clienti c/acconti'], amount: 400, label: 'Storno Clienti c/acconti (14.04) in DARE (€ 400)' },
        { side: 'A', aliases: ['ricavi prestazioni alberghiere (alloggio)'], amount: 800, label: 'Ricavi Alloggio (30.09) in AVERE (€ 800)' },
        { side: 'A', aliases: ['ricavi ristorazione e bar'], amount: 200, label: 'Ricavi Ristorazione (30.10) in AVERE (€ 200)' },
        { side: 'A', aliases: ['iva ns/debito'], amount: 60, label: 'IVA ns/debito sul saldo in AVERE (€ 60)' },
        { side: 'A', aliases: ['debiti v/comune per imposta di soggiorno'], amount: 16, label: 'Debiti v/Comune (14.13) in AVERE (€ 16)' }
      ]
    },
    {
      num: 14, data: '2026-12-20', causale: 'SR', doc: 'Fatt. OTA n. 502',
      title: 'Fattura Commissione Portale OTA (IVA 22% · 30 gg)',
      text: 'Ricevuta fattura di provvigioni dal portale OTA (Booking/Expedia): imponibile <strong>€ 100,00</strong> + <strong>IVA 22%</strong>. Pagamento a 30 giorni.',
      hint: 'IVA 22% di € 100 = € 22 (tot. € 122). DARE: 20.17 Provvigioni passive OTA (€ 100) + 16.01 IVA ns/credito (€ 22) · AVERE: 14.01 Debiti v/fornitori (€ 122).',
      checks: [
        { side: 'D', aliases: ['provvigioni passive ota (booking/expedia)', 'costi per servizi'], amount: 100, label: 'Provvigioni OTA (20.17) in DARE (€ 100)' },
        { side: 'D', aliases: ['iva ns/credito'], amount: 22, label: 'IVA ns/credito 22% in DARE (€ 22)' },
        { side: 'A', aliases: ['debiti v/fornitori'], amount: 122, label: 'Debiti v/fornitori (14.01) in AVERE (€ 122)' }
      ]
    },
    {
      num: 15, data: '2026-12-22', causale: 'IN', doc: 'Bonifico Puglia Tech',
      title: 'Incasso da Cliente Business a 30 giorni',
      text: 'Puglia Tech S.r.l. salda con bonifico su <strong>Banca X c/c</strong> la fattura n. 208 pari a <strong>€ 406,00</strong>.',
      hint: 'DARE: 06.01 Banca X c/c (€ 406) · AVERE: 05.01 Crediti v/clienti (€ 406).',
      checks: [
        { side: 'D', aliases: ['banca x c/c'], amount: 406, label: 'Banca X c/c in DARE (€ 406)' },
        { side: 'A', aliases: ['crediti v/clienti'], amount: 406, label: 'Crediti v/clienti (05.01) in AVERE (€ 406)' }
      ]
    },
    {
      num: 16, data: '2026-12-27', causale: 'PG', doc: 'Bonifici Fornitore + Comune',
      title: 'Pagamento Fornitore Derrate (€ 520) + Riversamento Comune (€ 27)',
      text: 'Si dispongono da <strong>Banca X c/c</strong> il pagamento della fattura derrate n. 101 (<strong>€ 520,00</strong>) e il riversamento al Comune dell’intera imposta di soggiorno del mese (€ 8 + € 3 + € 16 = <strong>€ 27,00</strong>). Uscita totale: <strong>€ 547,00</strong>.',
      hint: 'DARE: 14.01 Debiti v/fornitori (€ 520) + 14.13 Debiti v/Comune per imposta di soggiorno (€ 27 → a ZERO!) · AVERE: 06.01 Banca X c/c (€ 547).',
      checks: [
        { side: 'D', aliases: ['debiti v/fornitori'], amount: 520, label: 'Debiti v/fornitori (14.01) in DARE (€ 520)' },
        { side: 'D', aliases: ['debiti v/comune per imposta di soggiorno'], amount: 27, label: 'Debiti v/Comune (14.13) in DARE (€ 27)' },
        { side: 'A', aliases: ['banca x c/c'], amount: 547, label: 'Banca X c/c in AVERE (€ 547)' }
      ]
    },
    {
      num: 17, data: '2026-12-31', causale: 'IV', doc: 'Liquidazione IVA Dic.',
      title: 'Liquidazione Periodica IVA del Mese (Chiusura 16.01 e 16.02)',
      text: 'Calcola il saldo IVA del mese: <strong>IVA ns/debito</strong> (40 + 40 + 53 + 60 = <strong>€ 193,00</strong>) meno <strong>IVA ns/credito</strong> (20 + 66 + 55 + 22 + 22 = <strong>€ 185,00</strong>) = saldo a debito <strong>€ 8,00</strong> verso <strong>Erario c/IVA (debito)</strong>.',
      hint: 'DARE: 16.02 IVA ns/debito (€ 193) · AVERE: 16.01 IVA ns/credito (€ 185) + 16.03 Erario c/IVA (debito) (€ 8).',
      checks: [
        { side: 'D', aliases: ['iva ns/debito'], amount: 193, label: 'IVA ns/debito (16.02) in DARE (€ 193)' },
        { side: 'A', aliases: ['iva ns/credito'], amount: 185, label: 'IVA ns/credito (16.01) in AVERE (€ 185)' },
        { side: 'A', aliases: ['erario c/iva (debito)', 'banca x c/c'], amount: 8, label: 'Erario c/IVA (debito) (16.03) in AVERE (€ 8)' }
      ]
    }
  ];

  const mState = {
    open: false,
    activeIdx: 0,
    showHint: false,
    feedback: null // { kind: 'ok'|'err'|'info', msg: '' }
  };

  function normName(s) {
    return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function opMatchesMission(op, mOp) {
    const righe = Array.isArray(op.righe) ? op.righe : [];
    if (!righe.length) return false;
    return mOp.checks.every(chk => {
      const targetAmt = Number(chk.amount);
      // Sum matching lines on the expected side
      let sum = 0;
      righe.forEach(r => {
        const cname = normName(r.conto);
        const val = chk.side === 'D' ? Number(r.dare || 0) : Number(r.avere || 0);
        if (val <= 0) return;
        if (chk.aliases.some(a => cname === a || cname.includes(a))) {
          sum += val;
        }
      });
      return Math.abs(sum - targetAmt) < 0.02;
    });
  }

  function computeCompletedSet() {
    const ops = typeof getActiveOps === 'function' ? getActiveOps({ allYears: true }) : [];
    const done = new Set();
    MISSION_OPS.forEach(mOp => {
      if (ops.some(op => opMatchesMission(op, mOp))) done.add(mOp.num);
    });
    return done;
  }

  const TARGET_AZIENDA_NAME = 'Hotel Stella del Salento S.r.l.';

  function isTargetAziendaActive() {
    const az = typeof getActiveAzienda === 'function' ? getActiveAzienda() : null;
    if (!az) return false;
    return normName(az.ragione_sociale).includes('stella del salento');
  }

  window.ensureHotelStellaAzienda = async function (silent) {
    if (typeof state === 'undefined' || !Array.isArray(state.aziende)) return false;
    let found = state.aziende.find(a => normName(a.ragione_sociale).includes('stella del salento'));
    let created = false;
    if (!found) {
      found = {
        id: Date.now(),
        ragione_sociale: TARGET_AZIENDA_NAME,
        forma_giuridica: 'S.r.l.',
        periodicita_iva: 'mensile',
        credito_iva_iniziale: 0
      };
      state.aziende.push(found);
      created = true;
    }
    state.activeAziendaId = found.id;
    if (typeof saveLocalState === 'function') saveLocalState();
    if (typeof renderAll === 'function') renderAll();
    if (created && typeof sbUpsertAzienda === 'function') {
      try { await sbUpsertAzienda(found); } catch (_) {}
    }
    if (!silent) {
      mState.feedback = {
        kind: 'ok',
        msg: created
          ? `🏨 Azienda "${TARGET_AZIENDA_NAME}" creata e selezionata automaticamente (contabilità pulita da zero)!`
          : `🏨 Selezionata automaticamente l’azienda "${found.ragione_sociale}"!`
      };
      renderMissionPanel();
    }
    return true;
  };

  function renderMissionPanel() {
    const panel = document.getElementById('missione-3at-panel');
    if (!panel) return;
    panel.classList.toggle('hidden', !mState.open);
    if (!mState.open) return;

    const doneSet = computeCompletedSet();
    const cur = MISSION_OPS[mState.activeIdx];
    const isCurDone = doneSet.has(cur.num);
    const pct = Math.round((doneSet.size / MISSION_OPS.length) * 100);
    const activeAz = typeof getActiveAzienda === 'function' ? getActiveAzienda() : { ragione_sociale: '' };
    const onTargetAz = isTargetAziendaActive();

    const azBannerHtml = onTargetAz
      ? `<div style="padding:7px 11px;border-radius:9px;background:#dcfce7;color:#14532d;font-size:12px;font-weight:700;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
           <span>🏨 Azienda attiva: <strong>${activeAz.ragione_sociale}</strong> (pronta per la missione!)</span>
         </div>`
      : `<div style="padding:8px 11px;border-radius:9px;background:#fef3c7;border:1.5px solid #f59e0b;color:#78350f;font-size:12px;font-weight:700;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
           <span>⚠️ Stai lavorando su <strong>«${activeAz.ragione_sociale || 'altra azienda'}»</strong>. Per non mescolare le scritture, passa all’azienda dedicata dell’esercizio:</span>
           <button type="button" class="btn btn-sm" style="background:#d97706;color:#fff;border-color:#d97706;" onclick="ensureHotelStellaAzienda()">🏨 Crea / Seleziona «Hotel Stella del Salento S.r.l.»</button>
         </div>`;

    const pillsHtml = MISSION_OPS.map((m, idx) => {
      const ok = doneSet.has(m.num);
      const act = idx === mState.activeIdx;
      const bg = ok ? '#dcfce7' : (act ? '#dbeafe' : '#f8fafc');
      const bd = ok ? '#16a34a' : (act ? '#1d4ed8' : '#cbd5e1');
      const col = ok ? '#14532d' : (act ? '#1e3a8a' : '#334155');
      return `<button type="button" onclick="selectMission3AT(${idx})" style="padding:5px 9px;border-radius:8px;border:1.5px solid ${bd};background:${bg};color:${col};font-weight:800;font-size:11.5px;cursor:pointer;">${ok ? '✅ ' : ''}${m.num}</button>`;
    }).join('');

    const fbHtml = mState.feedback
      ? `<div style="padding:9px 12px;border-radius:10px;font-size:12.5px;font-weight:700;background:${mState.feedback.kind === 'ok' ? '#dcfce7' : (mState.feedback.kind === 'err' ? '#fee2e2' : '#dbeafe')};color:${mState.feedback.kind === 'ok' ? '#14532d' : (mState.feedback.kind === 'err' ? '#991b1b' : '#1e3a8a')};">${mState.feedback.msg}</div>`
      : '';

    panel.innerHTML = `
      <div class="stack" style="gap:11px;">
        <div class="row-between">
          <div>
            <strong style="font-size:14.5px;color:#0f766e;">🧭 Missione Laboratorio 3ª Turismo — 17 Scritture Hotel Stella del Salento (Registri IVA)</strong>
            <div style="font-size:12px;color:var(--muted);">📌 <strong>Regola contabile:</strong> ogni fattura IVA transita SEMPRE da <code>14.01 Debiti v/fornitori</code> o <code>05.01 Crediti v/clienti</code>, seguita dal regolamento bancario!</div>
          </div>
          <div class="row-wrap">
            <span class="pill" style="background:#ccfbf1;color:#0f766e;border-color:#5eead4;font-weight:800;">${doneSet.size} / ${MISSION_OPS.length} (${pct}%)</span>
            <button type="button" class="btn btn-sm" onclick="toggleMission3AT(false)">Chiudi ✕</button>
          </div>
        </div>

        ${azBannerHtml}

        <div class="row-wrap" style="gap:5px;">${pillsHtml}</div>

        <div style="padding:12px 14px;border-radius:12px;background:#f0fdfa;border:1.5px solid ${isCurDone ? '#16a34a' : '#5eead4'};">
          <div class="row-between" style="margin-bottom:4px;">
            <strong style="font-size:13.5px;color:#0f172a;">Operazione ${cur.num} di ${MISSION_OPS.length} · ${cur.title} ${isCurDone ? '✅ COMPLETATA' : ''}</strong>
            <span class="mono" style="font-size:11.5px;color:#0f766e;font-weight:800;">Data ${cur.data} · Causale ${cur.causale} · ${cur.doc}</span>
          </div>
          <div style="font-size:13.5px;line-height:1.5;color:#0f172a;">${cur.text}</div>
          ${mState.showHint ? `<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fef3c7;color:#78350f;font-size:12.5px;font-weight:600;">💡 ${cur.hint}</div>` : ''}
        </div>

        <div class="row-between">
          <div class="row-wrap">
            <button type="button" class="btn btn-sm" onclick="prepareMission3ATHeader()">📝 Prepara Data/Causale/Desc</button>
            <button type="button" class="btn btn-sm" onclick="toggleMission3ATHint()">💡 ${mState.showHint ? 'Nascondi Indizio' : 'Indizio Conti'}</button>
            <button type="button" class="btn btn-sm" onclick="speakMission3AT()">🔊 Ascolta</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="verifyMission3ATCurrent()">✅ Verifica Operazione ${cur.num}</button>
            ${mState.activeIdx < MISSION_OPS.length - 1 ? `<button type="button" class="btn btn-sm" onclick="selectMission3AT(${mState.activeIdx + 1})">Successiva →</button>` : ''}
          </div>
          <div class="row-wrap">
            <button type="button" class="btn btn-sm" style="background:#15803d;color:#fff;border-color:#15803d;" onclick="submitMission3ATCloud()">☁️ Consegna al Docente</button>
            <button type="button" class="btn btn-sm" style="background:#1e3a8a;color:#fff;border-color:#1e3a8a;" onclick="stampaFascicoloCompleto3AT()">🖨️ Stampa Fascicolo PDF (PN + IVA + Situazione)</button>
          </div>
        </div>
        ${fbHtml}
      </div>
    `;
  }

  window.toggleMission3AT = function (force) {
    mState.open = typeof force === 'boolean' ? force : !mState.open;
    mState.feedback = null;
    renderMissionPanel();
  };

  window.selectMission3AT = function (idx) {
    mState.activeIdx = Math.max(0, Math.min(MISSION_OPS.length - 1, idx));
    mState.showHint = false;
    mState.feedback = null;
    renderMissionPanel();
  };

  window.toggleMission3ATHint = function () {
    mState.showHint = !mState.showHint;
    renderMissionPanel();
  };

  window.speakMission3AT = function () {
    const cur = MISSION_OPS[mState.activeIdx];
    const plain = `Operazione ${cur.num}: ${cur.title}. ${cur.text.replace(/<[^>]+>/g, '')}`;
    if (typeof speakText === 'function') speakText(plain);
  };

  window.prepareMission3ATHeader = async function () {
    let switchedMsg = '';
    if (!isTargetAziendaActive()) {
      await window.ensureHotelStellaAzienda(true);
      switchedMsg = `🏨 Azienda impostata automaticamente su «${TARGET_AZIENDA_NAME}». `;
    }
    const cur = MISSION_OPS[mState.activeIdx];
    const dEl = document.getElementById('pn-data');
    const cEl = document.getElementById('pn-causale');
    const descEl = document.getElementById('pn-desc');
    const docEl = document.getElementById('pn-doc');
    if (dEl) dEl.value = cur.data;
    if (cEl) cEl.value = cur.causale;
    if (descEl) descEl.value = `Op. ${cur.num} — ${cur.title}`;
    if (docEl) docEl.value = cur.doc;
    mState.feedback = { kind: 'info', msg: `${switchedMsg}📝 Intestazione precompilata per l’Operazione ${cur.num}. Ora inserisci tu i conti e gli importi in Dare/Avere qui sotto e clicca «Registra in Prima Nota»!` };
    renderMissionPanel();
  };

  // Mantieni sincronizzato il pannello quando si cambia azienda dal menu in alto
  window.addEventListener('DOMContentLoaded', () => {
    document.getElementById('hdr-azienda-select')?.addEventListener('change', () => {
      if (mState.open) renderMissionPanel();
    });
  });

  window.verifyMission3ATCurrent = function () {
    const cur = MISSION_OPS[mState.activeIdx];
    const ops = typeof getActiveOps === 'function' ? getActiveOps({ allYears: true }) : [];
    const matched = ops.some(op => opMatchesMission(op, cur));
    if (matched) {
      mState.feedback = {
        kind: 'ok',
        msg: `🎉 Ottimo! L’Operazione ${cur.num} (${cur.title}) è stata registrata correttamente in Prima Nota!`
      };
      if (mState.activeIdx < MISSION_OPS.length - 1) {
        mState.activeIdx++;
        mState.showHint = false;
      }
      renderMissionPanel();
      return;
    }

    // Dai un feedback diagnostico sull'ultima scrittura registrata
    const lastOp = ops.length ? ops[ops.length - 1] : null;
    if (!lastOp) {
      mState.feedback = { kind: 'err', msg: '⚠️ Non hai ancora registrato nessuna scrittura in Prima Nota per questa azienda! Inserisci i conti qui sotto e clicca «Registra in Prima Nota».' };
    } else {
      const missing = cur.checks.filter(chk => {
        let sum = 0;
        (lastOp.righe || []).forEach(r => {
          const cname = normName(r.conto);
          const val = chk.side === 'D' ? Number(r.dare || 0) : Number(r.avere || 0);
          if (val > 0 && chk.aliases.some(a => cname === a || cname.includes(a))) sum += val;
        });
        return Math.abs(sum - chk.amount) >= 0.02;
      });
      mState.feedback = {
        kind: 'err',
        msg: `❌ Non ancora trovata in Prima Nota. Controlla nell’ultima scrittura: ${missing.map(x => x.label).join(' · ')}. (Se hai sbagliato una scrittura puoi eliminarla in Mastrini/Giornale e rifarla!)`
      };
    }
    renderMissionPanel();
  };

  window.submitMission3ATCloud = async function () {
    const doneSet = computeCompletedSet();
    const cls = (typeof state !== 'undefined' && (state.classCode || document.getElementById('inp-class-code')?.value)) || '';
    const stud = (typeof state !== 'undefined' && (state.studentCode || document.getElementById('inp-student-code')?.value)) || '';
    const az = typeof getActiveAzienda === 'function' ? getActiveAzienda() : { ragione_sociale: 'Hotel' };
    const cleanCls = String(cls || '').trim().toUpperCase();
    const cleanStud = String(stud || '').trim().toUpperCase();
    if (!cleanCls || !cleanStud) {
      mState.feedback = { kind: 'err', msg: '⚠️ Prima di consegnare al docente, inserisci Codice Classe (es. 3ATUR) e Codice Studente nella barra in alto (o in Impostazioni Cloud)!' };
      renderMissionPanel();
      return;
    }
    mState.feedback = { kind: 'info', msg: '⏳ Invio della consegna Missione 3ª Turismo alla Console Docente...' };
    renderMissionPanel();
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'missione_3at_submit',
          codice_classe: cleanCls,
          codice_studente: cleanStud,
          azienda_nome: az.ragione_sociale || 'Hotel Stella del Salento',
          operazioni_ok: doneSet.size,
          operazioni_tot: MISSION_OPS.length,
          dettaglio: Array.from(doneSet).sort((a, b) => a - b)
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Errore server ' + res.status);
      mState.feedback = {
        kind: 'ok',
        msg: `✅ Consegna registrata in Console Docente! (${cleanStud} · ${cleanCls} · ${doneSet.size}/${MISSION_OPS.length} operazioni verificate). Ora puoi stampare il Fascicolo PDF!`
      };
    } catch (err) {
      mState.feedback = { kind: 'err', msg: '❌ Consegna cloud non riuscita: ' + (err.message || 'riprova tra poco.') };
    }
    renderMissionPanel();
  };

  // ==========================================================================
  // STAMPA FASCICOLO COMPLETO PDF: PRIMA NOTA + LIQUIDAZIONE IVA + SITUAZIONE
  // ==========================================================================
  window.stampaFascicoloCompleto3AT = function () {
    const az = typeof getActiveAzienda === 'function' ? getActiveAzienda() : { ragione_sociale: 'Azienda Simulata' };
    const ops = typeof getActiveOps === 'function' ? getActiveOps({ allYears: true }) : [];
    const doneSet = computeCompletedSet();
    const cls = String((typeof state !== 'undefined' && state.classCode) || document.getElementById('inp-class-code')?.value || '3ATUR').toUpperCase();
    const stud = String((typeof state !== 'undefined' && state.studentCode) || document.getElementById('inp-student-code')?.value || 'STUDENTE').toUpperCase();
    const f = (n) => Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const esc = (s) => String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

    // 1. Prima Nota rows + totals + Mastrini map + IVA summary
    let totPnD = 0, totPnA = 0;
    let ivaDebLorda = 0, ivaCredLorda = 0;
    const accMap = new Map();

    const pnRowsHtml = ops.map((op, idx) => {
      const righe = Array.isArray(op.righe) ? op.righe : [];
      return righe.map((r, rIdx) => {
        const d = Number(r.dare || 0);
        const a = Number(r.avere || 0);
        totPnD += d; totPnA += a;

        const cname = String(r.conto || '');
        const cnLow = normName(cname);
        if (cnLow === 'iva ns/debito' && a > 0) ivaDebLorda += a;
        if (cnLow === 'iva ns/credito' && d > 0) ivaCredLorda += d;

        const meta = typeof getContoMeta === 'function' ? getContoMeta(cname) : { codice: '—', nat: 'ATTIVO' };
        if (!accMap.has(cname)) accMap.set(cname, { codice: meta.codice || '—', conto: cname, nat: meta.nat || 'ATTIVO', d: 0, a: 0 });
        accMap.get(cname).d += d;
        accMap.get(cname).a += a;

        return `
          <tr>
            <td>${rIdx === 0 ? `<strong>#${idx + 1}</strong>` : ''}</td>
            <td class="mono">${rIdx === 0 ? esc(op.data || '') : ''}</td>
            <td class="mono">${rIdx === 0 ? esc(op.causale || '') : ''}</td>
            <td>${rIdx === 0 ? `<strong>${esc(op.desc || '')}</strong>${op.doc ? `<br/><small style="color:#475569;">${esc(op.doc)}</small>` : ''}` : ''}</td>
            <td><span class="mono" style="color:#0f766e;font-weight:700;">${esc(meta.codice || '')}</span> ${esc(cname)}</td>
            <td class="num mono">${d > 0 ? f(d) : '—'}</td>
            <td class="num mono">${a > 0 ? f(a) : '—'}</td>
          </tr>
        `;
      }).join('');
    }).join('');

    // 2. Situazione Contabile + Ricavi/Costi
    const accounts = Array.from(accMap.values()).sort((x, y) => String(x.codice).localeCompare(String(y.codice)) || x.conto.localeCompare(y.conto));
    let sumSD = 0, sumSA = 0, totRicavi = 0, totCosti = 0;
    const sitRowsHtml = accounts.map(acc => {
      const diff = acc.d - acc.a;
      const sd = diff > 0.005 ? diff : 0;
      const sa = diff < -0.005 ? -diff : 0;
      sumSD += sd; sumSA += sa;
      if (acc.nat === 'RICAVO') totRicavi += (acc.a - acc.d);
      if (acc.nat === 'COSTO') totCosti += (acc.d - acc.a);
      return `
        <tr>
          <td class="mono">${esc(acc.codice)}</td>
          <td><strong>${esc(acc.conto)}</strong></td>
          <td style="font-size:11px;color:#475569;">${esc(acc.nat)}</td>
          <td class="num mono">${f(acc.d)}</td>
          <td class="num mono">${f(acc.a)}</td>
          <td class="num mono" style="color:#1e3a8a;font-weight:700;">${sd > 0 ? f(sd) : '—'}</td>
          <td class="num mono" style="color:#0f766e;font-weight:700;">${sa > 0 ? f(sa) : '—'}</td>
        </tr>
      `;
    }).join('');

    const saldoIva = ivaDebLorda - ivaCredLorda;
    const utile = totRicavi - totCosti;
    const todayStr = new Date().toLocaleDateString('it-IT');

    const w = window.open('', '_blank', 'width=1020,height=820');
    if (!w) {
      alert('Consenti i pop-up del browser per aprire il Fascicolo PDF da stampare.');
      return;
    }
    w.document.write(`<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8" />
  <title>Fascicolo Contabile — ${esc(stud)} (${esc(cls)})</title>
  <style>
    body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #0f172a; margin: 22px; font-size: 12px; line-height: 1.45; }
    h1 { margin: 0 0 4px; font-size: 18px; color: #0f766e; }
    h2 { margin: 18px 0 8px; font-size: 14px; color: #1e3a8a; border-bottom: 2px solid #cbd5e1; padding-bottom: 4px; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0f766e; padding-bottom: 10px; margin-bottom: 14px; }
    .mono { font-family: ui-monospace, Consolas, monospace; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; color: #334155; }
    .num { text-align: right; white-space: nowrap; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 10px 0 14px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
    .kpi small { display: block; font-size: 10px; text-transform: uppercase; color: #475569; font-weight: 700; }
    .kpi strong { font-size: 15px; color: #0f172a; }
    .page-break { page-break-before: always; }
    .no-print { margin-bottom: 14px; display: flex; gap: 8px; }
    .btn { padding: 8px 14px; border-radius: 8px; border: 0; font-weight: 700; cursor: pointer; background: #0f766e; color: #fff; }
    @media print { .no-print { display: none !important; } body { margin: 8mm; } }
  </style>
</head>
<body>
  <div class="no-print">
    <button class="btn" onclick="window.print()">🖨️ Stampa / Salva come PDF</button>
    <button class="btn" style="background:#475569;" onclick="window.close()">Chiudi</button>
  </div>

  <div class="hdr">
    <div>
      <h1>📒 Fascicolo Contabile Completo — ContaScuola</h1>
      <div><strong>Azienda:</strong> ${esc(az.ragione_sociale || 'Hotel Stella del Salento')} · <strong>Classe:</strong> ${esc(cls)} · <strong>Studente:</strong> ${esc(stud)}</div>
    </div>
    <div style="text-align:right;font-size:11px;color:#475569;">
      <strong>I.T.E. «A. De Viti De Marco» · Casarano (LE)</strong><br/>
      Data stampa: ${todayStr} · Missione 3ª TUR: <strong>${doneSet.size}/${MISSION_OPS.length} verificate</strong>
    </div>
  </div>

  <h2>1. Stampa di Prima Nota (Libro Giornale — ${ops.length} registrazioni)</h2>
  <table>
    <thead>
      <tr>
        <th style="width:36px;">N.</th>
        <th style="width:76px;">Data</th>
        <th style="width:48px;">Caus.</th>
        <th>Descrizione &amp; Documento</th>
        <th>Conto (Piano dei Conti ITE)</th>
        <th class="num" style="width:86px;">Dare (€)</th>
        <th class="num" style="width:86px;">Avere (€)</th>
      </tr>
    </thead>
    <tbody>
      ${pnRowsHtml || '<tr><td colspan="7" style="text-align:center;color:#64748b;">Nessuna scrittura registrata.</td></tr>'}
      <tr style="background:#f1f5f9;font-weight:900;">
        <td colspan="5" style="text-align:right;">TOTALE GENERALE PRIMA NOTA (QUADRATURA)</td>
        <td class="num mono">€ ${f(totPnD)}</td>
        <td class="num mono">€ ${f(totPnA)}</td>
      </tr>
    </tbody>
  </table>

  <h2>2. Prospetto Liquidazione Periodica IVA</h2>
  <div class="kpi-grid">
    <div class="kpi"><small>IVA ns/debito (Vendite · 16.02)</small><strong class="mono">€ ${f(ivaDebLorda)}</strong></div>
    <div class="kpi"><small>IVA ns/credito (Acquisti · 16.01)</small><strong class="mono">€ ${f(ivaCredLorda)}</strong></div>
    <div class="kpi"><small>${saldoIva >= 0 ? 'IVA a Debito da versare (F24)' : 'IVA a Credito da riportare'}</small><strong class="mono" style="color:${saldoIva >= 0 ? '#b45309' : '#15803d'};">€ ${f(Math.abs(saldoIva))}</strong></div>
    <div class="kpi"><small>Risultato Economico (Ricavi − Costi)</small><strong class="mono" style="color:${utile >= 0 ? '#15803d' : '#b91c1c'};">€ ${f(utile)}</strong></div>
  </div>

  <h2>3. Situazione Contabile Completa (Totali &amp; Saldi)</h2>
  <table>
    <thead>
      <tr>
        <th style="width:62px;">Codice</th>
        <th>Conto</th>
        <th style="width:78px;">Natura</th>
        <th class="num" style="width:88px;">Tot. Dare</th>
        <th class="num" style="width:88px;">Tot. Avere</th>
        <th class="num" style="width:88px;">Saldo Dare</th>
        <th class="num" style="width:88px;">Saldo Avere</th>
      </tr>
    </thead>
    <tbody>
      ${sitRowsHtml || '<tr><td colspan="7" style="text-align:center;color:#64748b;">Nessun conto movimentato.</td></tr>'}
      <tr style="background:#f1f5f9;font-weight:900;">
        <td colspan="3" style="text-align:right;">TOTALI SITUAZIONE CONTABILE</td>
        <td class="num mono">€ ${f(totPnD)}</td>
        <td class="num mono">€ ${f(totPnA)}</td>
        <td class="num mono" style="color:#1e3a8a;">€ ${f(sumSD)}</td>
        <td class="num mono" style="color:#0f766e;">€ ${f(sumSA)}</td>
      </tr>
    </tbody>
  </table>
  <div style="font-size:11px;color:#475569;margin-top:8px;">
    <strong>Sintesi Economica:</strong> Totale Ricavi € ${f(totRicavi)} − Totale Costi € ${f(totCosti)} = <strong>${utile >= 0 ? 'Utile' : 'Perdita'} del periodo € ${f(Math.abs(utile))}</strong>.
  </div>
</body>
</html>`);
    w.document.close();
  };
})();
