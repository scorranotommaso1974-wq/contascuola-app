-- ============================================================================
-- ContaScuola App v4 — Schema Completo Multi-Scuola & Multi-Azienda (GDPR)
-- ============================================================================
create schema if not exists contascuola_app;

create table if not exists contascuola_app.aziende (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  ragione_sociale text not null,
  forma_giuridica text not null default 'S.r.l.',
  periodicita_iva text not null default 'mensile'
    check (periodicita_iva in ('mensile', 'trimestrale', 'annuale')),
  credito_iva_iniziale numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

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

create table if not exists contascuola_app.studenti_codici (
  id uuid primary key default gen_random_uuid(),
  codice_classe text not null,
  codice_studente text not null,
  regime_iva text not null default 'mensile' check (regime_iva in ('mensile', 'trimestrale', 'annuale')),
  xp int not null default 0,
  updated_at timestamptz not null default now(),
  unique (codice_classe, codice_studente)
);

create table if not exists contascuola_app.operazioni (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  azienda_id bigint,
  causale text not null default 'VR',
  data_operazione date not null,
  descrizione text not null,
  documento text,
  righe jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists contascuola_app.scadenze_fiscali (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  azienda_id bigint,
  codice_tributo text not null,
  descrizione text not null,
  scadenza text not null,
  regime text not null default 'mensile',
  importo numeric(12,2) not null,
  versato boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_aziende_classe_stud on contascuola_app.aziende (codice_classe, codice_studente);
create index if not exists idx_ops_classe_stud on contascuola_app.operazioni (codice_classe, codice_studente, azienda_id);
create index if not exists idx_f24_classe_stud on contascuola_app.scadenze_fiscali (codice_classe, codice_studente, azienda_id);
create index if not exists idx_conti_classe on contascuola_app.conti (codice_classe);

grant usage on schema contascuola_app to anon, authenticated;
grant select, insert, update, delete on all tables in schema contascuola_app to anon, authenticated;

alter table contascuola_app.aziende enable row level security;
alter table contascuola_app.conti enable row level security;
alter table contascuola_app.studenti_codici enable row level security;
alter table contascuola_app.operazioni enable row level security;
alter table contascuola_app.scadenze_fiscali enable row level security;

create policy "scuola_aziende_all" on contascuola_app.aziende for all using (true) with check (true);
create policy "scuola_conti_all" on contascuola_app.conti for all using (true) with check (true);
create policy "scuola_studenti_all" on contascuola_app.studenti_codici for all using (true) with check (true);
create policy "scuola_operazioni_all" on contascuola_app.operazioni for all using (true) with check (true);
create policy "scuola_scadenze_all" on contascuola_app.scadenze_fiscali for all using (true) with check (true);
