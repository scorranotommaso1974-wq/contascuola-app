-- ============================================================================
-- ContaScuola App v2 — Schema PostgreSQL Multi-Scuola (Privacy-by-Design)
-- ============================================================================
-- 1) Esegui questo script in Supabase -> SQL Editor
-- 2) Aggiungi "contascuola_app" agli Exposed Schemas in:
--    Supabase -> Settings -> API -> Exposed schemas
-- 3) ZERO nominativi studenti e ZERO dati clinici DSA/BES su database!
-- ============================================================================

create schema if not exists contascuola_app;

-- Piano dei Conti personalizzabile per istituto/classe
create table if not exists contascuola_app.conti (
  id uuid primary key default gen_random_uuid(),
  codice_classe text not null default 'STANDARD',
  codice text not null,
  nome text not null,
  nat text not null check (nat in ('ATTIVO', 'PASSIVO', 'COSTO', 'RICAVO', 'IVA')),
  sez text not null check (sez in ('D', 'A')),
  gruppo text not null default 'Personalizzato',
  created_at timestamptz not null default now(),
  unique (codice_classe, nome)
);

-- Classi & Codici Studente pseudonimizzati (ZERO nomi reali)
create table if not exists contascuola_app.studenti_codici (
  id uuid primary key default gen_random_uuid(),
  codice_classe text not null,
  codice_studente text not null,
  regime_iva text not null default 'mensile' check (regime_iva in ('mensile', 'trimestrale', 'annuale')),
  xp int not null default 0,
  updated_at timestamptz not null default now(),
  unique (codice_classe, codice_studente)
);

-- Operazioni Prima Nota (collegate a codice_classe + codice_studente)
create table if not exists contascuola_app.operazioni (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  data_operazione date not null,
  descrizione text not null,
  documento text,
  righe jsonb not null,
  created_at timestamptz not null default now()
);

-- Scadenze F24
create table if not exists contascuola_app.scadenze_fiscali (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  codice_tributo text not null,
  descrizione text not null,
  scadenza text not null,
  regime text not null default 'mensile',
  importo numeric(12,2) not null,
  versato boolean not null default false,
  created_at timestamptz not null default now()
);

-- Indici per prestazioni rapide in classe
create index if not exists idx_ops_classe_stud on contascuola_app.operazioni (codice_classe, codice_studente);
create index if not exists idx_f24_classe_stud on contascuola_app.scadenze_fiscali (codice_classe, codice_studente);
create index if not exists idx_conti_classe on contascuola_app.conti (codice_classe);

-- Permessi di base per lo schema esposto (per prototipo/istanza singola scuola).
-- Per deployment multi-istituto condiviso, restringi le policy con auth.uid() / JWT custom.
grant usage on schema contascuola_app to anon, authenticated;
grant select, insert, update, delete on all tables in schema contascuola_app to anon, authenticated;

alter table contascuola_app.conti enable row level security;
alter table contascuola_app.studenti_codici enable row level security;
alter table contascuola_app.operazioni enable row level security;
alter table contascuola_app.scadenze_fiscali enable row level security;

-- Policy aperte solo all'istanza scolastica dedicata (1 scuola = 1 progetto Supabase)
create policy "scuola_conti_all" on contascuola_app.conti for all using (true) with check (true);
create policy "scuola_studenti_all" on contascuola_app.studenti_codici for all using (true) with check (true);
create policy "scuola_operazioni_all" on contascuola_app.operazioni for all using (true) with check (true);
create policy "scuola_scadenze_all" on contascuola_app.scadenze_fiscali for all using (true) with check (true);
