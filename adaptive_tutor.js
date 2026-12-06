/* ==========================================================================
   ContaScuola App — Modulo Tutor Adattivo & Mini-Ologramma SVG Leggero
   Zero WebGL, zero MutationObserver: leggero per smartphone e Chromebook.
   ========================================================================== */
(function () {
  'use strict';

  const IDLE_TIMEOUT_MS = 45000; // 45 secondi di esitazione in Prima Nota
  const STATE = {
    enabled: localStorage.getItem('cs_adaptive_tutor') !== 'off',
    failedAttempts: 0,
    rowEditsCount: 0,
    idleTimer: null,
    dismissedForCurrentTask: false,
    lastHintLevel: 0
  };

  function injectStyles() {
    if (document.getElementById('adaptive-tutor-styles')) return;
    const style = document.createElement('style');
    style.id = 'adaptive-tutor-styles';
    style.textContent = `
      @keyframes holoPulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(29, 78, 216, 0.45); transform: translateY(0); }
        50% { box-shadow: 0 0 0 8px rgba(29, 78, 216, 0); transform: translateY(-2px); }
      }
      @keyframes holoScan {
        0% { transform: translateY(-100%); opacity: 0.2; }
        50% { opacity: 0.65; }
        100% { transform: translateY(100%); opacity: 0.2; }
      }
      @keyframes holoWave {
        0%, 100% { transform: scaleY(0.4); }
        50% { transform: scaleY(1); }
      }
      .holo-nudge {
        position: fixed;
        right: 16px;
        bottom: 72px;
        z-index: 950;
        width: min(360px, calc(100vw - 32px));
        border-radius: 16px;
        padding: 14px;
        background: linear-gradient(145deg, rgba(15, 23, 42, 0.96), rgba(30, 58, 138, 0.95));
        color: #f8fafc;
        border: 1px solid rgba(125, 211, 252, 0.55);
        box-shadow: 0 14px 32px rgba(15, 23, 42, 0.35);
        backdrop-filter: blur(8px);
        display: flex;
        flex-direction: column;
        gap: 10px;
        transition: opacity 0.25s ease, transform 0.25s ease;
      }
      .holo-nudge.hidden {
        display: none !important;
      }
      .holo-head {
        display: flex;
        align-items: center;
        gap: 11px;
      }
      .holo-projector {
        position: relative;
        width: 46px;
        height: 46px;
        border-radius: 50%;
        background: radial-gradient(circle at 35% 35%, #38bdf8, #1d4ed8 70%, #0f172a);
        border: 2px solid #7dd3fc;
        display: grid;
        place-items: center;
        overflow: hidden;
        flex-shrink: 0;
        animation: holoPulse 2.4s infinite;
      }
      .holo-projector::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(transparent, rgba(186, 230, 253, 0.45), transparent);
        animation: holoScan 2.2s linear infinite;
        pointer-events: none;
      }
      .holo-bars {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        height: 12px;
        margin-left: auto;
      }
      .holo-bars span {
        width: 3px;
        height: 100%;
        border-radius: 2px;
        background: #7dd3fc;
        animation: holoWave 0.9s ease-in-out infinite;
      }
      .holo-bars span:nth-child(2) { animation-delay: 0.2s; }
      .holo-bars span:nth-child(3) { animation-delay: 0.4s; }
      .holo-body {
        font-size: 13px;
        line-height: 1.45;
        color: #e2e8f0;
      }
      .holo-actions {
        display: flex;
        gap: 7px;
        flex-wrap: wrap;
      }
      .holo-btn {
        border: 1px solid rgba(186, 230, 253, 0.4);
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
        padding: 6px 10px;
        border-radius: 9px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        font-family: inherit;
      }
      .holo-btn:hover {
        background: rgba(255, 255, 255, 0.22);
      }
      .holo-btn-primary {
        background: #38bdf8;
        color: #0f172a;
        border-color: #38bdf8;
      }
      .holo-btn-primary:hover {
        background: #7dd3fc;
      }
    `;
    document.head.appendChild(style);
  }

  function createHoloWidget() {
    if (document.getElementById('adaptive-holo-nudge')) return;
    const box = document.createElement('aside');
    box.id = 'adaptive-holo-nudge';
    box.className = 'holo-nudge hidden';
    box.setAttribute('aria-live', 'polite');
    box.innerHTML = `
      <div class="holo-head">
        <div class="holo-projector" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
            <path d="M12 2L4 7L12 22L20 7L12 2Z" stroke="#e0f2fe" stroke-width="2" fill="rgba(125,211,252,0.22)"/>
            <path d="M9.5 9.5C9.5 8.4 10.6 7.8 12 7.8C13.4 7.8 14.3 8.4 14.3 9.3C14.3 11.2 9.7 10.8 9.7 12.8C9.7 13.8 10.7 14.4 12.1 14.4C13.5 14.4 14.4 13.7 14.4 12.7" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round"/>
          </svg>
        </div>
        <div style="min-width:0;">
          <strong id="holo-title" style="font-size:13.5px;display:block;color:#7dd3fc;">Ologramma Tutor Superman</strong>
          <span id="holo-subtitle" style="font-size:11px;color:#cbd5e1;">Supporto adattivo silenzioso</span>
        </div>
        <div class="holo-bars" aria-hidden="true"><span></span><span></span><span></span></div>
      </div>
      <div id="holo-message" class="holo-body"></div>
      <div class="holo-actions">
        <button id="holo-btn-help" type="button" class="holo-btn holo-btn-primary">💡 Dammi un indizio</button>
        <button id="holo-btn-audio" type="button" class="holo-btn">🔊 Ascolta</button>
        <button id="holo-btn-close" type="button" class="holo-btn" style="margin-left:auto;">Faccio da solo</button>
      </div>
    `;
    document.body.appendChild(box);

    document.getElementById('holo-btn-close').addEventListener('click', () => {
      STATE.dismissedForCurrentTask = true;
      hideHolo();
    });

    document.getElementById('holo-btn-audio').addEventListener('click', () => {
      const txt = document.getElementById('holo-message')?.textContent || '';
      if (typeof window.speakText === 'function') {
        window.speakText(txt);
      } else if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(txt);
        u.lang = 'it-IT';
        window.speechSynthesis.speak(u);
      }
    });

    document.getElementById('holo-btn-help').addEventListener('click', () => {
      STATE.lastHintLevel++;
      const diagnosis = analyzePrimaNotaState();
      if (STATE.lastHintLevel >= 2 && typeof window.toggleTutorDrawer === 'function') {
        hideHolo();
        const drawer = document.getElementById('tutor-drawer');
        if (drawer && drawer.classList.contains('hidden')) {
          window.toggleTutorDrawer();
        }
        if (typeof window.quickTutor === 'function') {
          window.quickTutor(diagnosis.promptForTutor);
        }
      } else {
        document.getElementById('holo-message').textContent = diagnosis.detailedHint;
        document.getElementById('holo-btn-help').textContent = '🦸 Apri schema guidato';
      }
    });
  }

  function addUdlToggleButton() {
    const udlBar = document.getElementById('udl-bar');
    if (!udlBar || document.getElementById('btn-toggle-adaptive')) return;
    const btn = document.createElement('button');
    btn.id = 'btn-toggle-adaptive';
    btn.type = 'button';
    btn.className = 'btn btn-sm';
    const syncLabel = () => {
      btn.textContent = STATE.enabled ? '🧭 Tutor Adattivo: ON' : '🧭 Tutor Adattivo: OFF';
      btn.style.borderColor = STATE.enabled ? 'var(--primary)' : 'var(--border)';
    };
    syncLabel();
    btn.addEventListener('click', () => {
      STATE.enabled = !STATE.enabled;
      localStorage.setItem('cs_adaptive_tutor', STATE.enabled ? 'on' : 'off');
      if (!STATE.enabled) hideHolo();
      syncLabel();
    });
    udlBar.appendChild(btn);
  }

  function analyzePrimaNotaState() {
    const parseEuro = (txt) => {
      const clean = (txt || '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
      return parseFloat(clean) || 0;
    };

    const dare = parseEuro(document.getElementById('tot-dare')?.textContent);
    const avere = parseEuro(document.getElementById('tot-avere')?.textContent);
    const diff = Math.abs(dare - avere);
    const causale = document.getElementById('pn-causale')?.value || 'VR';
    const desc = (document.getElementById('pn-desc')?.value || '').trim();

    const rows = Array.from(document.querySelectorAll('#pn-rows > div'));
    const filledAccounts = rows.map(r => r.querySelector('input[type="text"]')?.value?.trim()).filter(Boolean);

    const causaleHints = {
      FA: "Fattura di acquisto: ricorda 3 righe — Merci c/acquisti (COSTO in Dare), IVA ns/credito (Dare) e Debiti v/fornitori (Passivo in Avere).",
      FV: "Fattura di vendita: ricorda 3 righe — Crediti v/clienti (Attivo in Dare), Merci c/vendite (RICAVO in Avere) e IVA ns/debito (Avere).",
      HV: "Vendita soggiorno/PMS: incasso o credito in Dare; Ricavi alloggio (e IVA 10% / Imposta soggiorno se presenti) in Avere.",
      HA: "Acquisto forniture hotel: Costo derrate/servizi e IVA ns/credito in Dare; Debiti v/fornitori in Avere.",
      PG: "Pagamento fornitore: chiudi Debiti v/fornitori in Dare e registra l'uscita da Banca c/c o Cassa in Avere.",
      IN: "Incasso da cliente: registra l'entrata in Banca c/c o Cassa in Dare e chiudi Crediti v/clienti in Avere.",
      CS: "Costituzione società: il Capitale Sociale va in Avere; i conferimenti dei soci/azionisti o la Banca vanno in Dare."
    };

    let shortNudge = "Vedo che stai lavorando sulla scrittura. Vuoi un suggerimento mirato?";
    let detailedHint = causaleHints[causale] || "Controlla prima l'aspetto finanziario (Cassa, Banca, Crediti o Debiti) e poi la contropartita economica.";

    if (filledAccounts.length === 0) {
      shortNudge = "Hai scelto la causale ma non hai ancora selezionato il primo conto. Vuoi una traccia?";
      detailedHint = `Per la causale ${causale}: ${detailedHint}`;
    } else if (dare === 0 && avere === 0) {
      shortNudge = "Hai scelto i conti! Ora inserisci gli importi nella colonna DARE o AVERE.";
      detailedHint = "Ricorda: i costi e gli aumenti di liquidità/crediti vanno in DARE; i ricavi, i debiti e le uscite di denaro vanno in AVERE.";
    } else if (diff > 0.009) {
      const side = dare > avere ? "AVERE" : "DARE";
      shortNudge = `La scrittura non quadra ancora: mancano € ${diff.toFixed(2).replace('.', ',')} sul lato ${side}.`;
      detailedHint = `Differenza rilevata: € ${diff.toFixed(2).replace('.', ',')} in ${side}. ${causaleHints[causale] || 'Verifica se manca la riga dell’IVA o il conto di regolamento.'}`;
    }

    const promptForTutor = `Aiutami passo-passo (senza darmi subito la soluzione completa) con questa scrittura in Prima Nota. Causale: ${causale}. Descrizione: "${desc || 'non inserita'}". Conti già scelti: ${filledAccounts.join(', ') || 'nessuno'}. Totale Dare: € ${dare.toFixed(2)}, Totale Avere: € ${avere.toFixed(2)}.`;

    return { shortNudge, detailedHint, promptForTutor, diff };
  }

  function showHolo(title, msg) {
    if (!STATE.enabled || STATE.dismissedForCurrentTask) return;
    const box = document.getElementById('adaptive-holo-nudge');
    const appScreen = document.getElementById('screen-app');
    if (!box || !appScreen || appScreen.classList.contains('hidden')) return;

    document.getElementById('holo-title').textContent = title;
    document.getElementById('holo-message').textContent = msg;
    document.getElementById('holo-btn-help').textContent = '💡 Dammi un indizio';
    STATE.lastHintLevel = 0;
    box.classList.remove('hidden');
  }

  function hideHolo() {
    const box = document.getElementById('adaptive-holo-nudge');
    if (box) box.classList.add('hidden');
  }

  function resetIdleTimer() {
    clearTimeout(STATE.idleTimer);
    if (!STATE.enabled || STATE.dismissedForCurrentTask) return;

    STATE.idleTimer = setTimeout(() => {
      const pnView = document.getElementById('view-primanota');
      if (!pnView || pnView.classList.contains('hidden')) return;
      const desc = document.getElementById('pn-desc')?.value?.trim();
      const rows = document.querySelectorAll('#pn-rows > div').length;
      if (desc || rows > 0) {
        const d = analyzePrimaNotaState();
        showHolo("Ologramma Tutor Superman · Pausa rilevata", d.shortNudge);
      }
    }, IDLE_TIMEOUT_MS);
  }

  function hookInteractions() {
    const pnView = document.getElementById('view-primanota');
    if (pnView) {
      pnView.addEventListener('input', () => {
        STATE.rowEditsCount++;
        resetIdleTimer();
        if (STATE.rowEditsCount >= 8 && !STATE.dismissedForCurrentTask) {
          const d = analyzePrimaNotaState();
          if (d.diff > 0.009) {
            showHolo("Ologramma Tutor Superman · Controllo quadratura", d.shortNudge);
          }
        }
      });

      pnView.addEventListener('change', (e) => {
        if (e.target && e.target.id === 'pn-causale') {
          STATE.failedAttempts = 0;
          STATE.rowEditsCount = 0;
          STATE.dismissedForCurrentTask = false;
          hideHolo();
        }
        resetIdleTimer();
      });
    }

    // Intercetta tentativi ripetuti di registrazione falliti
    if (typeof window.savePrimaNota === 'function') {
      const origSave = window.savePrimaNota;
      window.savePrimaNota = function () {
        const res = origSave.apply(this, arguments);
        setTimeout(() => {
          const fb = document.getElementById('pn-feedback');
          const isSuccess = fb && !fb.classList.contains('hidden') && /registrat|salvat/i.test(fb.textContent || '');
          if (isSuccess) {
            STATE.failedAttempts = 0;
            STATE.rowEditsCount = 0;
            STATE.dismissedForCurrentTask = false;
            hideHolo();
          } else {
            STATE.failedAttempts++;
            if (STATE.failedAttempts >= 2) {
              STATE.dismissedForCurrentTask = false;
              const d = analyzePrimaNotaState();
              showHolo(`Ologramma Tutor Superman · Tentativo ${STATE.failedAttempts}`, d.shortNudge);
            }
          }
        }, 120);
        return res;
      };
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    injectStyles();
    createHoloWidget();
    addUdlToggleButton();
    hookInteractions();
    resetIdleTimer();
  });
})();
