/* ==========================================================================
   ContaScuola App — Sincronizzazione Profilo Sensoriale UDL / DSA
   Condivide le preferenze (font, tema, spaziatura, riga guida) tra Prima Nota,
   Laboratori, Help e simulatori tramite la stessa chiave localStorage di app.js.
   Privacy-by-Design: tutto resta esclusivamente sul browser dello studente.
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_UDL_KEY = 'contascuola_pwa_v2_udl';
  const VALID_FONTS = new Set(['atkinson', 'lexend', 'dyslexic']);
  const VALID_THEMES = new Set(['light', 'crema', 'dark', 'contrast']);

  function readPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_UDL_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function applySharedUdl() {
    const p = readPrefs();
    if (!p || !document.body) return;

    const font = VALID_FONTS.has(p.font) ? p.font : 'atkinson';
    const theme = VALID_THEMES.has(p.theme) ? p.theme : 'light';
    const spacing = !!p.spacing;
    const ruler = !!p.ruler;

    document.body.dataset.font = font;
    document.body.dataset.theme = theme;
    document.body.classList.toggle('udl-spacing', spacing);
    document.body.classList.toggle('udl-ruler', ruler);

    const selFont = document.getElementById('sel-font');
    const selTheme = document.getElementById('sel-theme');
    const chkSpacing = document.getElementById('chk-spacing');
    const chkRuler = document.getElementById('chk-ruler');

    if (selFont) selFont.value = font;
    if (selTheme) selTheme.value = theme;
    if (chkSpacing) chkSpacing.checked = spacing;
    if (chkRuler) chkRuler.checked = ruler;
  }

  function saveSharedUdl() {
    if (!document.body) return;
    try {
      const prev = readPrefs() || {};
      const selFont = document.getElementById('sel-font');
      const selTheme = document.getElementById('sel-theme');
      const font = (selFont && selFont.value) || document.body.dataset.font || prev.font || 'atkinson';
      const theme = (selTheme && selTheme.value) || document.body.dataset.theme || prev.theme || 'light';

      const next = {
        ...prev,
        font: VALID_FONTS.has(font) ? font : 'atkinson',
        theme: VALID_THEMES.has(theme) ? theme : 'light',
        spacing: document.body.classList.contains('udl-spacing'),
        ruler: document.body.classList.contains('udl-ruler')
      };
      localStorage.setItem(STORAGE_UDL_KEY, JSON.stringify(next));
    } catch (_) {}
  }

  function bindUdlBar() {
    applySharedUdl();
    const bar = document.getElementById('udl-bar');
    if (!bar || bar.dataset.udlSynced === '1') return;
    bar.dataset.udlSynced = '1';

    const scheduleSave = () => setTimeout(saveSharedUdl, 0);
    bar.addEventListener('change', scheduleSave);
    bar.addEventListener('click', (e) => {
      if (e.target && e.target.closest('button')) scheduleSave();
    });

    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_UDL_KEY) applySharedUdl();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindUdlBar);
  } else {
    bindUdlBar();
  }
})();
