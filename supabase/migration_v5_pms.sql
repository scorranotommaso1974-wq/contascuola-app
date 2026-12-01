-- ============================================================================
-- ContaScuola App v5 — Ponte PMS Alberghiero (Ciclo Attivo & Passivo)
-- Esegui in Supabase -> SQL Editor (idempotente: non cancella nessun dato!)
-- ============================================================================

create table if not exists contascuola_app.pms_documenti (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  nome_resort text,
  direzione text not null check (direzione in ('ATTIVO', 'PASSIVO')),
  reparto text not null default 'Front Desk',
  tipo_documento text not null default 'Fattura',
  numero_documento text not null,
  data_documento date not null,
  controparte text not null,
  descrizione text not null,
  aliquota_iva numeric(5,2) not null default 10,
  imponibile numeric(12,2) not null default 0,
  iva numeric(12,2) not null default 0,
  escluso_art15 numeric(12,2) not null default 0,
  totale_documento numeric(12,2) not null default 0,
  contabilizzato boolean not null default false,
  operazione_id bigint,
  created_at timestamptz not null default now()
);

create index if not exists idx_pms_doc_classe_stud
  on contascuola_app.pms_documenti (codice_classe, codice_studente, contabilizzato);

grant select, insert, update, delete on contascuola_app.pms_documenti to anon, authenticated;

alter table contascuola_app.pms_documenti enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'contascuola_app'
      and tablename = 'pms_documenti'
      and policyname = 'scuola_pms_doc_all'
  ) then
    create policy "scuola_pms_doc_all"
      on contascuola_app.pms_documenti for all using (true) with check (true);
  end if;
end $$;

notify pgrst, 'reload schema';
