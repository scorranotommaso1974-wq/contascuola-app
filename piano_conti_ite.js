// ============================================================================
// ContaScuola App — Piano dei Conti ITE / AFM / Turismo (Italia)
// Supporta profili specifici per Forma Giuridica:
//   - Comuni (tutte le forme) + Turismo & Hotel (PMS)
//   - S.n.c. (Società in nome collettivo)
//   - S.r.l. (Società a responsabilità limitata)
//   - S.p.A. (Società per azioni)
//   - Ditta individuale
// ============================================================================
window.PIANO_CONTI_ITE = [
  // 01. IMMOBILIZZAZIONI IMMATERIALI E MATERIALI (ATTIVO · D)
  { codice: '01.01', nome: 'Costi di impianto',                 nat: 'ATTIVO',  sez: 'D', gruppo: 'Immobilizzazioni' },
  { codice: '01.02', nome: 'Software',                          nat: 'ATTIVO',  sez: 'D', gruppo: 'Immobilizzazioni' },
  { codice: '01.03', nome: 'Brevetti',                          nat: 'ATTIVO',  sez: 'D', gruppo: 'Immobilizzazioni' },
  { codice: '01.04', nome: 'Avviamento',                        nat: 'ATTIVO',  sez: 'D', gruppo: 'Immobilizzazioni' },
  { codice: '01.10', nome: 'Fabbricati',                        nat: 'ATTIVO',  sez: 'D', gruppo: 'Immobilizzazioni' },
  { codice: '01.11', nome: 'Impianti e macchinari',             nat: 'ATTIVO',  sez: 'D', gruppo: 'Immobilizzazioni' },
  { codice: '01.12', nome: 'Attrezzature commerciali',          nat: 'ATTIVO',  sez: 'D', gruppo: 'Immobilizzazioni' },
  { codice: '01.13', nome: 'Macchine d\'ufficio',               nat: 'ATTIVO',  sez: 'D', gruppo: 'Immobilizzazioni' },
  { codice: '01.14', nome: 'Arredamento',                       nat: 'ATTIVO',  sez: 'D', gruppo: 'Immobilizzazioni' },
  { codice: '01.15', nome: 'Automezzi',                         nat: 'ATTIVO',  sez: 'D', gruppo: 'Immobilizzazioni' },

  // 02. FONDI AMMORTAMENTO (RETTIFICA ATTIVO · A)
  { codice: '02.01', nome: 'Fondo amm.to costi di impianto',    nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.10', nome: 'Fondo amm.to fabbricati',           nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.11', nome: 'Fondo amm.to impianti e macchinari',nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.12', nome: 'Fondo amm.to attrezzature commerciali', nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.13', nome: 'Fondo amm.to macchine d\'ufficio',  nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.14', nome: 'Fondo amm.to arredamento',          nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.15', nome: 'Fondo amm.to automezzi',            nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.16', nome: 'Fondo amm.to software',             nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },

  // 03-04. RIMANENZE & RATEI/RISCONTI ATTIVI
  { codice: '03.01', nome: 'Merci',                             nat: 'ATTIVO',  sez: 'D', gruppo: 'Attivo Circolante' },
  { codice: '03.02', nome: 'Materie prime',                     nat: 'ATTIVO',  sez: 'D', gruppo: 'Attivo Circolante' },
  { codice: '03.03', nome: 'Derrate alimentari e materiali di consumo', nat: 'ATTIVO', sez: 'D', gruppo: 'Turismo & Hotel' },
  { codice: '04.01', nome: 'Ratei attivi',                      nat: 'ATTIVO',  sez: 'D', gruppo: 'Ratei e Risconti' },
  { codice: '04.02', nome: 'Risconti attivi',                   nat: 'ATTIVO',  sez: 'D', gruppo: 'Ratei e Risconti' },
  { codice: '04.03', nome: 'Disaggio su prestiti',              nat: 'ATTIVO',  sez: 'D', gruppo: 'S.p.A. · Obbligazioni', forme: ['S.p.A.'] },

  // 05. CREDITI COMMERCIALI & CREDITI VERSO SOCI/AZIONISTI
  { codice: '05.01', nome: 'Crediti v/clienti',                 nat: 'ATTIVO',  sez: 'D', gruppo: 'Crediti' },
  { codice: '05.02', nome: 'Cambiali attive',                   nat: 'ATTIVO',  sez: 'D', gruppo: 'Crediti' },
  { codice: '05.03', nome: 'Fatture da emettere',               nat: 'ATTIVO',  sez: 'D', gruppo: 'Crediti' },
  { codice: '05.04', nome: 'Fornitori c/acconti',               nat: 'ATTIVO',  sez: 'D', gruppo: 'Crediti' },
  { codice: '05.05', nome: 'Crediti insoluti',                  nat: 'ATTIVO',  sez: 'D', gruppo: 'Crediti' },
  { codice: '05.06', nome: 'Fondo svalutazione crediti',        nat: 'PASSIVO', sez: 'A', gruppo: 'Crediti' },

  // Crediti verso Soci — S.n.c. / S.a.s.
  { codice: '05.10', nome: 'Socio A c/conferimenti',            nat: 'ATTIVO',  sez: 'D', gruppo: 'S.n.c. · Costituzione', forme: ['S.n.c.', 'S.a.s.'] },
  { codice: '05.11', nome: 'Socio B c/conferimenti',            nat: 'ATTIVO',  sez: 'D', gruppo: 'S.n.c. · Costituzione', forme: ['S.n.c.', 'S.a.s.'] },
  { codice: '05.12', nome: 'Soci c/prelevamenti',               nat: 'ATTIVO',  sez: 'D', gruppo: 'S.n.c. · Gestione Soci', forme: ['S.n.c.', 'S.a.s.'] },
  { codice: '05.13', nome: 'Soci c/reintegro',                  nat: 'ATTIVO',  sez: 'D', gruppo: 'Gestione Soci', forme: ['S.n.c.', 'S.a.s.', 'S.r.l.'] },

  // Crediti verso Soci — S.r.l.
  { codice: '05.20', nome: 'Soci c/sottoscrizione',             nat: 'ATTIVO',  sez: 'D', gruppo: 'S.r.l. · Costituzione', forme: ['S.r.l.', 'Società cooperativa'] },
  { codice: '05.21', nome: 'Soci c/versamenti richiamati',      nat: 'ATTIVO',  sez: 'D', gruppo: 'S.r.l. · Costituzione', forme: ['S.r.l.', 'Società cooperativa'] },

  // Crediti verso Azionisti & Obbligazionisti — S.p.A.
  { codice: '05.30', nome: 'Azionisti c/sottoscrizione',        nat: 'ATTIVO',  sez: 'D', gruppo: 'S.p.A. · Costituzione', forme: ['S.p.A.'] },
  { codice: '05.31', nome: 'Azionisti c/decimi richiamati',     nat: 'ATTIVO',  sez: 'D', gruppo: 'S.p.A. · Costituzione', forme: ['S.p.A.'] },
  { codice: '05.32', nome: 'Azionisti c/reintegro',             nat: 'ATTIVO',  sez: 'D', gruppo: 'S.p.A. · Patrimonio Netto', forme: ['S.p.A.'] },
  { codice: '05.33', nome: 'Obbligazionisti c/sottoscrizione',  nat: 'ATTIVO',  sez: 'D', gruppo: 'S.p.A. · Obbligazioni', forme: ['S.p.A.'] },

  // Titolare — Ditta individuale
  { codice: '05.40', nome: 'Titolare c/prelevamenti extra-gestione', nat: 'ATTIVO', sez: 'D', gruppo: 'Ditta ind. · Titolare', forme: ['Ditta individuale'] },
  { codice: '05.41', nome: 'Titolare c/ritenute subite',             nat: 'ATTIVO', sez: 'D', gruppo: 'Ditta ind. · Titolare', forme: ['Ditta individuale'] },

  // 06. DISPONIBILITA LIQUIDE
  { codice: '06.01', nome: 'Banca X c/c',                       nat: 'ATTIVO',  sez: 'D', gruppo: 'Liquidità' },
  { codice: '06.02', nome: 'C/C postale',                       nat: 'ATTIVO',  sez: 'D', gruppo: 'Liquidità' },
  { codice: '06.03', nome: 'Denaro in cassa',                   nat: 'ATTIVO',  sez: 'D', gruppo: 'Liquidità' },
  { codice: '06.04', nome: 'Assegni',                           nat: 'ATTIVO',  sez: 'D', gruppo: 'Liquidità' },
  { codice: '06.05', nome: 'Banca c/c vincolato (25% conferimenti)', nat: 'ATTIVO', sez: 'D', gruppo: 'Costituzione · Cap.', forme: ['S.r.l.', 'S.p.A.'] },

  // 10. PATRIMONIO NETTO & RISERVE PER FORMA GIURIDICA
  { codice: '10.01', nome: 'Capitale sociale',                  nat: 'PASSIVO', sez: 'A', gruppo: 'Patrimonio Netto', forme: ['S.n.c.', 'S.a.s.', 'S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '10.02', nome: 'Patrimonio netto',                  nat: 'PASSIVO', sez: 'A', gruppo: 'Patrimonio Netto' },
  { codice: '10.03', nome: 'Riserva legale',                    nat: 'PASSIVO', sez: 'A', gruppo: 'Patrimonio Netto', forme: ['S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '10.04', nome: 'Utile d\'esercizio',                nat: 'PASSIVO', sez: 'A', gruppo: 'Patrimonio Netto' },
  { codice: '10.05', nome: 'Perdita d\'esercizio',              nat: 'ATTIVO',  sez: 'D', gruppo: 'Patrimonio Netto' },
  { codice: '10.06', nome: 'Utili a nuovo',                     nat: 'PASSIVO', sez: 'A', gruppo: 'Patrimonio Netto' },
  { codice: '10.07', nome: 'Perdite a nuovo',                   nat: 'ATTIVO',  sez: 'D', gruppo: 'Patrimonio Netto' },

  // Riserve S.n.c.
  { codice: '10.10', nome: 'Riserva volontaria',                nat: 'PASSIVO', sez: 'A', gruppo: 'S.n.c. · Patrimonio Netto', forme: ['S.n.c.', 'S.a.s.'] },

  // Riserve S.r.l. & S.p.A.
  { codice: '10.20', nome: 'Riserva statutaria',                nat: 'PASSIVO', sez: 'A', gruppo: 'Riserve Societarie', forme: ['S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '10.21', nome: 'Riserva straordinaria',             nat: 'PASSIVO', sez: 'A', gruppo: 'Riserve Societarie', forme: ['S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '10.22', nome: 'Riserva sovrapprezzo quote',        nat: 'PASSIVO', sez: 'A', gruppo: 'S.r.l. · Patrimonio Netto', forme: ['S.r.l.'] },
  { codice: '10.23', nome: 'Versamenti in conto aumento capitale', nat: 'PASSIVO', sez: 'A', gruppo: 'Riserve Societarie', forme: ['S.r.l.', 'S.p.A.'] },

  // Riserve specifiche S.p.A.
  { codice: '10.30', nome: 'Riserva sovrapprezzo azioni',       nat: 'PASSIVO', sez: 'A', gruppo: 'S.p.A. · Patrimonio Netto', forme: ['S.p.A.'] },
  { codice: '10.31', nome: 'Riserva negativa per azioni proprie', nat: 'ATTIVO', sez: 'D', gruppo: 'S.p.A. · Azioni Proprie', forme: ['S.p.A.'] },
  { codice: '10.32', nome: 'Riserva di rivalutazione',          nat: 'PASSIVO', sez: 'A', gruppo: 'S.p.A. · Patrimonio Netto', forme: ['S.p.A.'] },

  // 14. DEBITI, OBBLIGAZIONI & GESTIONE SOCI
  { codice: '14.01', nome: 'Debiti v/fornitori',                nat: 'PASSIVO', sez: 'A', gruppo: 'Debiti' },
  { codice: '14.02', nome: 'Cambiali passive',                  nat: 'PASSIVO', sez: 'A', gruppo: 'Debiti' },
  { codice: '14.03', nome: 'Fatture da ricevere',               nat: 'PASSIVO', sez: 'A', gruppo: 'Debiti' },
  { codice: '14.04', nome: 'Clienti c/acconti',                 nat: 'PASSIVO', sez: 'A', gruppo: 'Debiti' },
  { codice: '14.05', nome: 'Mutui passivi',                     nat: 'PASSIVO', sez: 'A', gruppo: 'Debiti' },
  { codice: '14.06', nome: 'Debiti per TFR',                    nat: 'PASSIVO', sez: 'A', gruppo: 'Debiti' },
  { codice: '14.07', nome: 'Personale c/retribuzioni',          nat: 'PASSIVO', sez: 'A', gruppo: 'Personale' },
  { codice: '14.08', nome: 'Istituti previdenziali (INPS)',     nat: 'PASSIVO', sez: 'A', gruppo: 'Personale' },
  { codice: '14.09', nome: 'Debiti per ritenute da versare',    nat: 'PASSIVO', sez: 'A', gruppo: 'Fisco' },
  { codice: '14.10', nome: 'Ratei passivi',                     nat: 'PASSIVO', sez: 'A', gruppo: 'Ratei e Risconti' },
  { codice: '14.11', nome: 'Risconti passivi',                  nat: 'PASSIVO', sez: 'A', gruppo: 'Ratei e Risconti' },
  { codice: '14.12', nome: 'Debiti v/INAIL',                    nat: 'PASSIVO', sez: 'A', gruppo: 'Personale' },
  { codice: '14.13', nome: 'Debiti v/Comune per imposta di soggiorno', nat: 'PASSIVO', sez: 'A', gruppo: 'Turismo & Hotel' },
  { codice: '14.14', nome: 'Debiti per imposta sostitutiva TFR',       nat: 'PASSIVO', sez: 'A', gruppo: 'Personale' },
  { codice: '14.15', nome: 'Ratei passivi dipendenti (13ª/14ª e ferie)', nat: 'PASSIVO', sez: 'A', gruppo: 'Personale' },
  { codice: '14.16', nome: 'Fondo rischi e oneri',                     nat: 'PASSIVO', sez: 'A', gruppo: 'Accantonamenti' },

  // Debiti verso Soci — S.n.c.
  { codice: '14.20', nome: 'Socio A c/utili',                   nat: 'PASSIVO', sez: 'A', gruppo: 'S.n.c. · Riparto Utili', forme: ['S.n.c.', 'S.a.s.'] },
  { codice: '14.21', nome: 'Socio B c/utili',                   nat: 'PASSIVO', sez: 'A', gruppo: 'S.n.c. · Riparto Utili', forme: ['S.n.c.', 'S.a.s.'] },
  { codice: '14.22', nome: 'Soci c/finanziamenti',              nat: 'PASSIVO', sez: 'A', gruppo: 'Gestione Soci', forme: ['S.n.c.', 'S.a.s.', 'S.r.l.'] },
  { codice: '14.23', nome: 'Soci c/liquidazione',               nat: 'PASSIVO', sez: 'A', gruppo: 'S.n.c. · Recesso', forme: ['S.n.c.', 'S.a.s.'] },

  // Debiti verso Soci & Amministratori — S.r.l.
  { codice: '14.30', nome: 'Soci c/utili da distribuire',       nat: 'PASSIVO', sez: 'A', gruppo: 'S.r.l. · Riparto Utili', forme: ['S.r.l.', 'Società cooperativa'] },
  { codice: '14.31', nome: 'Amministratori c/compensi',         nat: 'PASSIVO', sez: 'A', gruppo: 'Governance Societaria', forme: ['S.r.l.', 'S.p.A.'] },

  // Debiti specifici S.p.A. (Dividendi, Obbligazioni, Collegio Sindacale)
  { codice: '14.40', nome: 'Azionisti c/dividendi',             nat: 'PASSIVO', sez: 'A', gruppo: 'S.p.A. · Riparto Utili', forme: ['S.p.A.'] },
  { codice: '14.41', nome: 'Prestiti obbligazionari',           nat: 'PASSIVO', sez: 'A', gruppo: 'S.p.A. · Obbligazioni', forme: ['S.p.A.'] },
  { codice: '14.42', nome: 'Prestiti obbligazionari convertibili', nat: 'PASSIVO', sez: 'A', gruppo: 'S.p.A. · Obbligazioni', forme: ['S.p.A.'] },
  { codice: '14.43', nome: 'Obbligazionisti c/interessi',       nat: 'PASSIVO', sez: 'A', gruppo: 'S.p.A. · Obbligazioni', forme: ['S.p.A.'] },
  { codice: '14.44', nome: 'Obbligazionisti c/rimborsi',        nat: 'PASSIVO', sez: 'A', gruppo: 'S.p.A. · Obbligazioni', forme: ['S.p.A.'] },
  { codice: '14.45', nome: 'Collegio sindacale c/compensi',     nat: 'PASSIVO', sez: 'A', gruppo: 'S.p.A. · Governance', forme: ['S.p.A.'] },
  { codice: '14.46', nome: 'Aggio su prestiti',                 nat: 'PASSIVO', sez: 'A', gruppo: 'S.p.A. · Obbligazioni', forme: ['S.p.A.'] },

  // 16. CONTI IVA, ERARIO & IMPOSTE DIRETTE
  { codice: '16.01', nome: 'IVA ns/credito',                    nat: 'IVA',     sez: 'D', gruppo: 'IVA & Erario' },
  { codice: '16.02', nome: 'IVA ns/debito',                     nat: 'IVA',     sez: 'A', gruppo: 'IVA & Erario' },
  { codice: '16.03', nome: 'Erario c/IVA (debito)',             nat: 'IVA',     sez: 'A', gruppo: 'IVA & Erario' },
  { codice: '16.04', nome: 'Erario c/IVA (credito)',            nat: 'IVA',     sez: 'D', gruppo: 'IVA & Erario' },
  { codice: '16.05', nome: 'Debiti per IRAP',                   nat: 'PASSIVO', sez: 'A', gruppo: 'Imposte Dirette', forme: ['S.n.c.', 'S.a.s.', 'S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '16.06', nome: 'Debiti per IRES',                   nat: 'PASSIVO', sez: 'A', gruppo: 'Imposte Dirette', forme: ['S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '16.07', nome: 'IRES c/acconti',                    nat: 'ATTIVO',  sez: 'D', gruppo: 'Imposte Dirette', forme: ['S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '16.08', nome: 'IRAP c/acconti',                    nat: 'ATTIVO',  sez: 'D', gruppo: 'Imposte Dirette', forme: ['S.n.c.', 'S.a.s.', 'S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '16.09', nome: 'Crediti per IRES',                  nat: 'ATTIVO',  sez: 'D', gruppo: 'Imposte Dirette', forme: ['S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '16.10', nome: 'Crediti per IRAP',                  nat: 'ATTIVO',  sez: 'D', gruppo: 'Imposte Dirette', forme: ['S.n.c.', 'S.a.s.', 'S.r.l.', 'S.p.A.', 'Società cooperativa'] },

  // 20. COSTI DELLA PRODUZIONE (COSTO · D)
  { codice: '20.01', nome: 'Merci c/acquisti',                  nat: 'COSTO',   sez: 'D', gruppo: 'Costi Acquisti' },
  { codice: '20.02', nome: 'Materie prime c/acquisti',          nat: 'COSTO',   sez: 'D', gruppo: 'Costi Acquisti' },
  { codice: '20.03', nome: 'Resi su acquisti',                  nat: 'RICAVO',  sez: 'A', gruppo: 'Rettifiche Acquisti' },
  { codice: '20.04', nome: 'Ribassi e abbuoni attivi',          nat: 'RICAVO',  sez: 'A', gruppo: 'Rettifiche Acquisti' },
  { codice: '20.05', nome: 'Derrate alimentari e bevande c/acquisti', nat: 'COSTO', sez: 'D', gruppo: 'Turismo & Hotel' },
  { codice: '20.06', nome: 'Merci c/esistenze iniziali',        nat: 'COSTO',   sez: 'D', gruppo: 'Rimanenze' },
  { codice: '20.10', nome: 'Costi per servizi',                 nat: 'COSTO',   sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.11', nome: 'Costi di trasporto',                nat: 'COSTO',   sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.12', nome: 'Energia elettrica e utenze',        nat: 'COSTO',   sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.13', nome: 'Consulenze professionali',          nat: 'COSTO',   sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.14', nome: 'Assicurazioni',                     nat: 'COSTO',   sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.15', nome: 'Fitti passivi',                     nat: 'COSTO',   sez: 'D', gruppo: 'Godimento Beni Terzi' },
  { codice: '20.16', nome: 'Costi lavanderia e noleggio biancheria',   nat: 'COSTO', sez: 'D', gruppo: 'Turismo & Hotel' },
  { codice: '20.17', nome: 'Provvigioni passive OTA (Booking/Expedia)',nat: 'COSTO', sez: 'D', gruppo: 'Turismo & Hotel' },
  { codice: '20.18', nome: 'Materiali di consumo alberghiero e Spa',   nat: 'COSTO', sez: 'D', gruppo: 'Turismo & Hotel' },
  { codice: '20.19', nome: 'Spese telefoniche e connettività',         nat: 'COSTO', sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.20', nome: 'Salari e stipendi',                 nat: 'COSTO',   sez: 'D', gruppo: 'Personale' },
  { codice: '20.21', nome: 'Oneri sociali',                     nat: 'COSTO',   sez: 'D', gruppo: 'Personale' },
  { codice: '20.22', nome: 'Trattamento di fine rapporto (TFR)',nat: 'COSTO',   sez: 'D', gruppo: 'Personale' },
  { codice: '20.30', nome: 'Ammortamento impianti e macchinari',nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.31', nome: 'Ammortamento macchine d\'ufficio',  nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.32', nome: 'Ammortamento automezzi',            nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.33', nome: 'Ammortamento arredamento',          nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.34', nome: 'Ammortamento fabbricati',           nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.35', nome: 'Ammortamento software',             nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.36', nome: 'Ammortamento costi di impianto',    nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.40', nome: 'Svalutazione crediti',              nat: 'COSTO',   sez: 'D', gruppo: 'Accantonamenti' },
  { codice: '20.41', nome: 'Accantonamento per rischi e oneri', nat: 'COSTO',   sez: 'D', gruppo: 'Accantonamenti' },
  { codice: '20.42', nome: 'Minusvalenze ordinarie',            nat: 'COSTO',   sez: 'D', gruppo: 'Oneri Diversi' },

  // Costi societari & Imposte
  { codice: '20.50', nome: 'IRAP dell\'esercizio',              nat: 'COSTO',   sez: 'D', gruppo: 'Imposte Dirette', forme: ['S.n.c.', 'S.a.s.', 'S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '20.51', nome: 'IRES dell\'esercizio',              nat: 'COSTO',   sez: 'D', gruppo: 'Imposte Dirette', forme: ['S.r.l.', 'S.p.A.', 'Società cooperativa'] },
  { codice: '20.52', nome: 'Compensi agli amministratori',      nat: 'COSTO',   sez: 'D', gruppo: 'Governance Societaria', forme: ['S.r.l.', 'S.p.A.'] },
  { codice: '20.53', nome: 'Compensi al collegio sindacale',    nat: 'COSTO',   sez: 'D', gruppo: 'S.p.A. · Governance', forme: ['S.p.A.'] },

  // 30. RICAVI DELLE VENDITE E PRESTAZIONI (RICAVO · A)
  { codice: '30.01', nome: 'Merci c/vendite',                   nat: 'RICAVO',  sez: 'A', gruppo: 'Ricavi' },
  { codice: '30.02', nome: 'Prodotti finiti c/vendite',         nat: 'RICAVO',  sez: 'A', gruppo: 'Ricavi' },
  { codice: '30.03', nome: 'Ricavi per prestazioni',            nat: 'RICAVO',  sez: 'A', gruppo: 'Ricavi' },
  { codice: '30.04', nome: 'Resi su vendite',                   nat: 'COSTO',   sez: 'D', gruppo: 'Rettifiche Vendite' },
  { codice: '30.05', nome: 'Ribassi e abbuoni passivi',         nat: 'COSTO',   sez: 'D', gruppo: 'Rettifiche Vendite' },
  { codice: '30.06', nome: 'Fitti attivi',                      nat: 'RICAVO',  sez: 'A', gruppo: 'Altri Ricavi' },
  { codice: '30.07', nome: 'Plusvalenze ordinarie',             nat: 'RICAVO',  sez: 'A', gruppo: 'Altri Ricavi' },
  { codice: '30.08', nome: 'Merci c/rimanenze finali',          nat: 'RICAVO',  sez: 'A', gruppo: 'Rimanenze' },
  { codice: '30.09', nome: 'Ricavi prestazioni alberghiere (Alloggio)', nat: 'RICAVO', sez: 'A', gruppo: 'Turismo & Hotel' },
  { codice: '30.10', nome: 'Ricavi ristorazione e bar',                 nat: 'RICAVO', sez: 'A', gruppo: 'Turismo & Hotel' },
  { codice: '30.11', nome: 'Ricavi centro benessere e Spa',             nat: 'RICAVO', sez: 'A', gruppo: 'Turismo & Hotel' },
  { codice: '30.12', nome: 'Derrate e materiali c/rimanenze finali',    nat: 'RICAVO', sez: 'A', gruppo: 'Turismo & Hotel' },

  // 40. PROVENTI E ONERI FINANZIARI
  { codice: '40.01', nome: 'Interessi attivi bancari',          nat: 'RICAVO',  sez: 'A', gruppo: 'Finanziaria' },
  { codice: '40.02', nome: 'Interessi passivi su mutui',        nat: 'COSTO',   sez: 'D', gruppo: 'Finanziaria' },
  { codice: '40.03', nome: 'Interessi passivi bancari',         nat: 'COSTO',   sez: 'D', gruppo: 'Finanziaria' },
  { codice: '40.04', nome: 'Interessi passivi IVA',             nat: 'COSTO',   sez: 'D', gruppo: 'Finanziaria' },
  { codice: '40.05', nome: 'Commissioni bancarie',              nat: 'COSTO',   sez: 'D', gruppo: 'Finanziaria' },
  { codice: '40.06', nome: 'Interessi passivi su obbligazioni', nat: 'COSTO',   sez: 'D', gruppo: 'S.p.A. · Obbligazioni', forme: ['S.p.A.'] },

  // 90. CONTI TRANSITORI DI CHIUSURA E RIAPERTURA
  { codice: '90.01', nome: 'Conto di risultato economico',      nat: 'PASSIVO', sez: 'A', gruppo: 'Chiusura & Riapertura' },
  { codice: '90.02', nome: 'Bilancio di chiusura',              nat: 'ATTIVO',  sez: 'D', gruppo: 'Chiusura & Riapertura' },
  { codice: '90.03', nome: 'Bilancio di apertura',              nat: 'PASSIVO', sez: 'A', gruppo: 'Chiusura & Riapertura' }
];

// Helper: verifica se un conto appartiene alla forma giuridica richiesta
window.contoMatchesForma = function (conto, forma) {
  if (!forma || forma === 'TUTTE') return true;
  if (!Array.isArray(conto.forme) || conto.forme.length === 0 || conto.forme.includes('TUTTE')) {
    return true;
  }
  return conto.forme.includes(forma);
};
