-- ============================================================================
-- ContaScuola App v4 — Migrazione Idempotente (Multi-Azienda + Causale)
-- Esegui in Supabase -> SQL Editor (non cancella nessun dato esistente!)
-- ============================================================================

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

alter table contascuola_app.operazioni
  add column if not exists azienda_id bigint,
  add column if not exists causale text not null default 'VR';

alter table contascuola_app.scadenze_fiscali
  add column if not exists azienda_id bigint;

create index if not exists idx_aziende_classe_stud
  on contascuola_app.aziende (codice_classe, codice_studente);
create index if not exists idx_ops_azienda
  on contascuola_app.operazioni (azienda_id);
create index if not exists idx_f24_azienda
  on contascuola_app.scadenze_fiscali (azienda_id);

grant select, insert, update, delete on contascuola_app.aziende to anon, authenticated;

alter table contascuola_app.aziende enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'contascuola_app'
      and tablename = 'aziende'
      and policyname = 'scuola_aziende_all'
  ) then
    create policy "scuola_aziende_all"
      on contascuola_app.aziende for all using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
