const CACHE_NAME = 'contascuola-pwa-v64';
const SHELL_ASSETS = [
  './',
  './index.html',
  './laboratori.html',
  './sfida_natale.html',
  './lab_variazioni_societa.html',
  './percorso_turismo_3tur.html',
  './percorso_spa_4afm.html',
  './format_calcolo.html',
  './granpremio_societa.html',
  './lab_maincourante_fattura.html',
  './ciclo_turismo.html',
  './ciclo_spa.html',
  './erasmus_codesign.html',
  './missione_3at.js',
  './lab_recupero_basi_pd.html',
  './lab_atto_dividendi.html',
  './lab_spa_k.html',
  './help.html',
  './galleria_vr.html',
  './arcade_partita_doppia.html',
  './discovery3d.html',
  './sistema_solare.html',
  './escape_societa.html',
  './assestamento_31_12.html',
  './riparto_utili_spa.html',
  './ciclo_orsacchiotto.html',
  './fundraising_spa.html',
  './gioco_turismo_pd.html',
  './tour_spa.html',
  './styles.css',
  './piano_conti_ite.js',
  './app.js',
  './adaptive_tutor.js',
  './udl_sync.js',
  './moduli_operativi.js',
  './chiusura_bilancio.js',
  './anagrafiche_partitari.js',
  './manifest.webmanifest',
  './icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // Mai mettere in cache le chiamate API Vercel o Supabase
  if (url.pathname.startsWith('/api/') || url.hostname.endsWith('.supabase.co')) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && url.origin === self.location.origin) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((c) => c || caches.match('./index.html')))
  );
});
