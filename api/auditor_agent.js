// ============================================================================
// ContaScuola App — Agente IA "Revisore Contabile & Audit Didattico di Classe"
// 1) student_audit: analizza Prima Nota, Coda PMS/SimulaMarket e partite aperte
//    dello studente (controlli deterministici + parere socratico Gemini).
// 2) class_audit: analizza i log ANONIMI (solo codici GDPR) della classe nella
//    Console Docente e genera un report pedagogico con top criticità e piano recupero.
// ============================================================================

function getModels() {
  return Array.from(new Set([
    process.env.GEMINI_MODEL || '',
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash'
  ].map((s) => String(s || '').trim()).filter(Boolean)));
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function extractJson(text) {
  const raw = String(text || '').trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  const s = candidate.indexOf('{');
  const e = candidate.lastIndexOf('}');
  if (s === -1 || e <= s) return null;
  try { return JSON.parse(candidate.slice(s, e + 1)); } catch (_) { return null; }
}

async function callGeminiJson(prompt) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { parsed: null, engine: 'deterministic-auditor' };
  for (const mdl of getModels()) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mdl)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 1400, responseMimeType: 'application/json' }
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const txt = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('\n');
        const parsed = extractJson(txt);
        if (parsed) return { parsed, engine: `gemini:${mdl}` };
      }
    } catch (_) {}
  }
  return { parsed: null, engine: 'deterministic-auditor' };
}

function runDeterministicStudentChecks(ops, pmsPending) {
  const findings = [];
  let cassaSaldo = 0;
  let debForn = 0;
  let credCli = 0;
  let ivaCred = 0;
  let ivaDeb = 0;

  (ops || []).forEach((op, idx) => {
    const righe = Array.isArray(op.righe) ? op.righe : [];
    const totD = round2(righe.reduce((s, r) => s + Number(r.dare || 0), 0));
    const totA = round2(righe.reduce((s, r) => s + Number(r.avere || 0), 0));
    const descLow = String(op.descrizione || '').toLowerCase();

    if (Math.abs(totD - totA) > 0.02) {
      findings.push({
        gravita: 'ALTA',
        titolo: `Squadratura in Scrittura #${idx + 1} (${op.data_operazione || '—'})`,
        dettaglio: `Totale DARE (€ ${totD.toFixed(2)}) diverso da Totale AVERE (€ ${totA.toFixed(2)}). In Partita Doppia ogni scrittura deve sempre quadrare.`
      });
    }

    righe.forEach((r) => {
      const nome = String(r.conto || r.nome || '').toLowerCase();
      const d = Number(r.dare || 0);
      const a = Number(r.avere || 0);
      if (nome.includes('cassa')) cassaSaldo = round2(cassaSaldo + d - a);
      if (nome.includes('debiti v/fornitori')) debForn = round2(debForn + a - d);
      if (nome.includes('crediti v/clienti')) credCli = round2(credCli + d - a);
      if (nome.includes('iva ns/credito')) ivaCred = round2(ivaCred + d - a);
      if (nome.includes('iva ns/debito')) ivaDeb = round2(ivaDeb + a - d);
    });

    // Controllo coerenza IVA alberghiera/ristorazione
    if ((descLow.includes('albergh') || descLow.includes('soggiorn') || descLow.includes('ristoran')) && descLow.includes('4%')) {
      findings.push({
        gravita: 'MEDIA',
        titolo: `Possibile aliquota IVA errata in "${op.descrizione}"`,
        dettaglio: 'Per D.P.R. 633/1972 le prestazioni alberghiere e di ristorazione scontano l’IVA ridotta del 10%, non del 4%.'
      });
    }
  });

  if (cassaSaldo < -0.01) {
    findings.push({
      gravita: 'ALTA',
      titolo: `Saldo Cassa negativo (€ ${cassaSaldo.toFixed(2)})`,
      dettaglio: 'Il conto Denaro in cassa non può mai andare in rosso! Verifica di non aver invertito DARE/AVERE o di aver registrato prima un prelievo bancario / incasso.'
    });
  }
  if ((pmsPending || []).length > 0) {
    findings.push({
      gravita: 'MEDIA',
      titolo: `${pmsPending.length} documenti in Coda PMS / SimulaMarket ancora da contabilizzare`,
      dettaglio: 'Apri il pannello "🏨 Coda PMS" in alto per caricare in Prima Nota le fatture o i movimenti bancari arrivati dagli altri portali.'
    });
  }
  if (debForn > 0.01) {
    findings.push({
      gravita: 'INFO',
      titolo: `Partite aperte Fornitori: € ${debForn.toFixed(2)}`,
      dettaglio: 'Hai debiti verso fornitori ancora aperti: se li hai già pagati su BancaScuola, ricorda di registrare il regolamento (DARE Debiti v/fornitori / AVERE Banca c/c).'
    });
  }
  if (credCli > 0.01) {
    findings.push({
      gravita: 'INFO',
      titolo: `Partite aperte Clienti: € ${credCli.toFixed(2)}`,
      dettaglio: 'Hai crediti verso clienti ancora da incassare o da chiudere con la registrazione dell’incasso bancario/POS.'
    });
  }

  return {
    findings,
    kpi: {
      tot_scritture: (ops || []).length,
      coda_pms_da_registrare: (pmsPending || []).length,
      saldo_cassa: cassaSaldo,
      debiti_fornitori_aperti: debForn,
      crediti_clienti_aperti: credCli,
      iva_credito: ivaCred,
      iva_debito: ivaDeb,
      saldo_iva: round2(ivaDeb - ivaCred)
    }
  };
}

function runDeterministicClassAnalysis(codiceClasse, logs) {
  const byStud = {};
  let totalDel = 0;
  let spaLabs = 0;
  let attoLabs = 0;
  const grades = [];

  (logs || []).forEach((r) => {
    const s = r.codice_studente || 'ANON';
    if (!byStud[s]) byStud[s] = { ops: 0, dels: 0, labs: 0 };
    byStud[s].ops += 1;
    if (r.categoria === 'ELIMINA') { byStud[s].dels += 1; totalDel += 1; }
    if (r.azione === 'LAB_SPA_K_CONSEGNA') { spaLabs += 1; byStud[s].labs += 1; }
    if (r.azione === 'LAB_ATTO_DIVIDENDI_CONSEGNA') { attoLabs += 1; byStud[s].labs += 1; }
    const m = String(r.descrizione || '').match(/Voto\s+(\d+(?:[.,]\d+)?)\/10/i);
    if (m) grades.push(Number(m[1].replace(',', '.')));
  });

  const studenti = Object.entries(byStud).map(([cod, v]) => ({ cod, ...v }));
  const avgGrade = grades.length ? round2(grades.reduce((a, b) => a + b, 0) / grades.length) : null;
  const highDel = studenti.filter((x) => x.dels >= 3).map((x) => `${x.cod} (${x.dels} eliminazioni)`);
  const lowAct = studenti.filter((x) => x.ops <= 1).map((x) => x.cod);

  return {
    codice_classe: codiceClasse,
    tot_eventi: (logs || []).length,
    studenti_attivi: studenti.length,
    tot_eliminazioni: totalDel,
    consegne_spa_k: spaLabs,
    consegne_atto_dividendi: attoLabs,
    voto_medio_lab: avgGrade,
    studenti_molte_eliminazioni: highDel.slice(0, 6),
    studenti_bassa_attivita: lowAct.slice(0, 8)
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method === 'GET') return res.status(200).json({ ok: true, agent: 'Revisore Contabile & Audit Didattico' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metodo non consentito' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const mode = String(body.mode || 'student_audit');

    if (mode === 'student_audit') {
      const aziendaNome = String(body.azienda_nome || 'Azienda Simulata').slice(0, 90);
      const ops = Array.isArray(body.operazioni) ? body.operazioni.slice(-30) : [];
      const pmsPending = Array.isArray(body.pms_pending) ? body.pms_pending.slice(0, 15) : [];

      const det = runDeterministicStudentChecks(ops, pmsPending);
      const hasHigh = det.findings.some((f) => f.gravita === 'ALTA');
      const hasMed = det.findings.some((f) => f.gravita === 'MEDIA');
      const baseScore = ops.length === 0 ? 50 : Math.max(35, 100 - det.findings.filter((f) => f.gravita === 'ALTA').length * 25 - det.findings.filter((f) => f.gravita === 'MEDIA').length * 10);

      const prompt = [
        'Sei l’Agente IA "Revisore Contabile / Collegio Sindacale Didattico" di ContaScuola (ITE / AFM).',
        `Stai ispezionando la contabilità simulata di "${aziendaNome}".`,
        `KPI CALCOLATI: ${JSON.stringify(det.kpi)}`,
        `RILIEVI AUTOMATICI: ${JSON.stringify(det.findings)}`,
        `ULTIME SCRITTURE IN PRIMA NOTA: ${JSON.stringify(ops.slice(-12).map((o) => ({ data: o.data_operazione, desc: o.descrizione, righe: o.righe })))}`,
        'Compito: formula un parere breve, socratico, incoraggiante e rigoroso secondo il Codice Civile e D.P.R. 633/1972 (non scrivere al posto dello studente: guidalo a correggere o completare).',
        'Rispondi SOLO con JSON valido:',
        '{"stato_generale":"CONFORME|ATTENZIONE|CRITICO","punteggio_qualita":88,"sintesi":"2 frasi chiare sullo stato della contabilità","rilievi":[{"gravita":"ALTA|MEDIA|INFO","titolo":"...","consiglio":"..."}],"prossimo_passo":"1 azione concreta immediata"}'
      ].join('\n');

      const ai = await callGeminiJson(prompt);
      const report = (ai.parsed && ai.parsed.sintesi) ? ai.parsed : {
        stato_generale: hasHigh ? 'CRITICO' : (hasMed ? 'ATTENZIONE' : 'CONFORME'),
        punteggio_qualita: baseScore,
        sintesi: ops.length
          ? `Esaminate ${ops.length} scritture di "${aziendaNome}". Liquidazione IVA corrente: € ${det.kpi.saldo_iva.toFixed(2)} (${det.kpi.saldo_iva >= 0 ? 'a debito' : 'a credito'}).`
          : `Non hai ancora registrato scritture in Prima Nota per "${aziendaNome}". Inizia caricando un documento dalla Coda PMS/SimulaMarket o una Carta Evento!`,
        rilievi: det.findings.length
          ? det.findings.map((f) => ({ gravita: f.gravita, titolo: f.titolo, consiglio: f.dettaglio }))
          : [{ gravita: 'INFO', titolo: 'Nessuna anomalia rilevata', consiglio: 'Le scritture quadrano e i saldi di cassa/IVA risultano coerenti. Ottimo lavoro!' }],
        prossimo_passo: det.kpi.coda_pms_da_registrare > 0
          ? 'Apri la Coda PMS / SimulaMarket e contabilizza i documenti in attesa.'
          : 'Controlla i Mastrini e il Registro IVA per verificare la liquidazione del periodo.'
      };

      return res.status(200).json({ ok: true, engine: ai.engine, kpi: det.kpi, report });
    }

    if (mode === 'class_audit') {
      const codiceClasse = String(body.codice_classe || 'CLASSE').slice(0, 40);
      const logs = Array.isArray(body.logs) ? body.logs.slice(0, 120) : [];
      const stats = runDeterministicClassAnalysis(codiceClasse, logs);

      const prompt = [
        'Sei l’Agente IA "Co-Docente & Analista Didattico" per la Console Docente di ContaScuola (GDPR Privacy-by-Design: usi SOLO codici anonimi studente, MAI nomi reali).',
        `STATISTICHE ANONIME CLASSE ${codiceClasse}: ${JSON.stringify(stats)}`,
        `CAMPIONE EVENTI RECENTI (ANONIMI): ${JSON.stringify(logs.slice(0, 35).map((l) => ({ stud: l.codice_studente, az: l.azione, cat: l.categoria, desc: String(l.descrizione || '').slice(0, 140) })))}`,
        'Genera un report pedagogico operativo per il docente (tono professionale, sintetico, utile per preparare la lezione successiva).',
        'Rispondi SOLO con JSON valido:',
        '{"sintesi_classe":"3 frasi chiare sull’andamento generale della classe","punti_forza":["...","..."],"top_criticita":["...","...","..."],"attenzione_codici":["eventuali codici anonimi da supportare"],"piano_lezione_recupero":["spunto 1","spunto 2","spunto 3"]}'
      ].join('\n');

      const ai = await callGeminiJson(prompt);
      const report = (ai.parsed && ai.parsed.sintesi_classe) ? ai.parsed : {
        sintesi_classe: `Nella classe ${codiceClasse} risultano ${stats.studenti_attivi} codici studente attivi con ${stats.tot_eventi} operazioni registrate, ${stats.consegne_spa_k + stats.consegne_atto_dividendi} laboratori S.p.A./Dividendi consegnati${stats.voto_medio_lab ? ` (media ${stats.voto_medio_lab}/10)` : ''}.`,
        punti_forza: [
          'Tracciamento continuo in Scatola Nera e integrazione tra laboratori guidati e Prima Nota.',
          stats.voto_medio_lab ? `Media consegne laboratori pari a ${stats.voto_medio_lab}/10.` : 'Attività laboratoriale avviata in cloud.'
        ],
        top_criticita: [
          stats.tot_eliminazioni > 0 ? `Rilevate ${stats.tot_eliminazioni} eliminazioni di scritture: verificare se dovute a errori di segno DARE/AVERE o ripensamenti.` : 'Nessuna anomalia di eliminazioni ripetute.',
          'Verificare la chiusura delle partite aperte fornitori/clienti dopo i pagamenti bancari.',
          'Consolidare la distinzione tra aliquote IVA di legge (4%, 10%, 22%) e imponibili netti nel Conto Economico.'
        ],
        attenzione_codici: [...stats.studenti_molte_eliminazioni, ...stats.studenti_bassa_attivita].slice(0, 8),
        piano_lezione_recupero: [
          '10 min di ripasso alla LIM sui conti finanziari vs economici (chiusura partite aperte).',
          '15 min di verifica guidata con l’Agente Revisore sulla Prima Nota individuale.',
          '25 min di esercitazione applicata su riparto utili / fatture dal PMS o SimulaMarket.'
        ]
      };

      return res.status(200).json({ ok: true, engine: ai.engine, stats, report });
    }

    return res.status(400).json({ error: 'Modalità non supportata: ' + mode });
  } catch (err) {
    return res.status(500).json({ error: 'Errore Agente Revisore: ' + (err?.message || String(err)) });
  }
};
