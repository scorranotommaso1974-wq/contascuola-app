// ============================================================================
// ContaScuola App — Piano dei Conti Standard ITE / AFM (Italia)
// Codificato per ricerca istantanea (codice o parola chiave) + badge doppia codifica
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
  { codice: '02.10', nome: 'Fondo amm.to fabbricati',           nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.11', nome: 'Fondo amm.to impianti e macchinari',nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.13', nome: 'Fondo amm.to macchine d\'ufficio',  nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.14', nome: 'Fondo amm.to arredamento',          nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },
  { codice: '02.15', nome: 'Fondo amm.to automezzi',            nat: 'PASSIVO', sez: 'A', gruppo: 'Fondi Ammortamento' },

  // 03. RIMANENZE & RATEI/RISCONTI ATTIVI
  { codice: '03.01', nome: 'Merci',                             nat: 'ATTIVO',  sez: 'D', gruppo: 'Attivo Circolante' },
  { codice: '03.02', nome: 'Materie prime',                     nat: 'ATTIVO',  sez: 'D', gruppo: 'Attivo Circolante' },
  { codice: '04.01', nome: 'Ratei attivi',                      nat: 'ATTIVO',  sez: 'D', gruppo: 'Ratei e Risconti' },
  { codice: '04.02', nome: 'Risconti attivi',                   nat: 'ATTIVO',  sez: 'D', gruppo: 'Ratei e Risconti' },

  // 05. CREDITI
  { codice: '05.01', nome: 'Crediti v/clienti',                 nat: 'ATTIVO',  sez: 'D', gruppo: 'Crediti' },
  { codice: '05.02', nome: 'Cambiali attive',                   nat: 'ATTIVO',  sez: 'D', gruppo: 'Crediti' },
  { codice: '05.03', nome: 'Fatture da emettere',               nat: 'ATTIVO',  sez: 'D', gruppo: 'Crediti' },
  { codice: '05.04', nome: 'Fornitori c/acconti',               nat: 'ATTIVO',  sez: 'D', gruppo: 'Crediti' },
  { codice: '05.05', nome: 'Crediti insoluti',                  nat: 'ATTIVO',  sez: 'D', gruppo: 'Crediti' },
  { codice: '05.06', nome: 'Fondo svalutazione crediti',        nat: 'PASSIVO', sez: 'A', gruppo: 'Crediti' },

  // 06. DISPONIBILITA LIQUIDE
  { codice: '06.01', nome: 'Banca X c/c',                       nat: 'ATTIVO',  sez: 'D', gruppo: 'Liquidità' },
  { codice: '06.02', nome: 'C/C postale',                       nat: 'ATTIVO',  sez: 'D', gruppo: 'Liquidità' },
  { codice: '06.03', nome: 'Denaro in cassa',                   nat: 'ATTIVO',  sez: 'D', gruppo: 'Liquidità' },
  { codice: '06.04', nome: 'Assegni',                           nat: 'ATTIVO',  sez: 'D', gruppo: 'Liquidità' },

  // 10. PATRIMONIO NETTO
  { codice: '10.01', nome: 'Capitale sociale',                  nat: 'PASSIVO', sez: 'A', gruppo: 'Patrimonio Netto' },
  { codice: '10.02', nome: 'Patrimonio netto',                  nat: 'PASSIVO', sez: 'A', gruppo: 'Patrimonio Netto' },
  { codice: '10.03', nome: 'Riserva legale',                    nat: 'PASSIVO', sez: 'A', gruppo: 'Patrimonio Netto' },
  { codice: '10.04', nome: 'Utile d\'esercizio',                nat: 'PASSIVO', sez: 'A', gruppo: 'Patrimonio Netto' },
  { codice: '10.05', nome: 'Perdita d\'esercizio',              nat: 'ATTIVO',  sez: 'D', gruppo: 'Patrimonio Netto' },

  // 14. DEBITI E FONDI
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

  // 16. CONTI IVA ED ERARIO
  { codice: '16.01', nome: 'IVA ns/credito',                    nat: 'IVA',     sez: 'D', gruppo: 'IVA & Erario' },
  { codice: '16.02', nome: 'IVA ns/debito',                     nat: 'IVA',     sez: 'A', gruppo: 'IVA & Erario' },
  { codice: '16.03', nome: 'Erario c/IVA (debito)',             nat: 'IVA',     sez: 'A', gruppo: 'IVA & Erario' },
  { codice: '16.04', nome: 'Erario c/IVA (credito)',            nat: 'IVA',     sez: 'D', gruppo: 'IVA & Erario' },

  // 20. COSTI DELLA PRODUZIONE (COSTO · D)
  { codice: '20.01', nome: 'Merci c/acquisti',                  nat: 'COSTO',   sez: 'D', gruppo: 'Costi Acquisti' },
  { codice: '20.02', nome: 'Materie prime c/acquisti',          nat: 'COSTO',   sez: 'D', gruppo: 'Costi Acquisti' },
  { codice: '20.03', nome: 'Resi su acquisti',                  nat: 'RICAVO',  sez: 'A', gruppo: 'Rettifiche Acquisti' },
  { codice: '20.04', nome: 'Ribassi e abbuoni attivi',          nat: 'RICAVO',  sez: 'A', gruppo: 'Rettifiche Acquisti' },
  { codice: '20.10', nome: 'Costi per servizi',                 nat: 'COSTO',   sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.11', nome: 'Costi di trasporto',                nat: 'COSTO',   sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.12', nome: 'Energia elettrica e utenze',        nat: 'COSTO',   sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.13', nome: 'Consulenze professionali',          nat: 'COSTO',   sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.14', nome: 'Assicurazioni',                     nat: 'COSTO',   sez: 'D', gruppo: 'Costi Servizi' },
  { codice: '20.15', nome: 'Fitti passivi',                     nat: 'COSTO',   sez: 'D', gruppo: 'Godimento Beni Terzi' },
  { codice: '20.20', nome: 'Salari e stipendi',                 nat: 'COSTO',   sez: 'D', gruppo: 'Personale' },
  { codice: '20.21', nome: 'Oneri sociali',                     nat: 'COSTO',   sez: 'D', gruppo: 'Personale' },
  { codice: '20.22', nome: 'Trattamento di fine rapporto (TFR)',nat: 'COSTO',   sez: 'D', gruppo: 'Personale' },
  { codice: '20.30', nome: 'Ammortamento impianti e macchinari',nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.31', nome: 'Ammortamento macchine d\'ufficio',  nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.32', nome: 'Ammortamento automezzi',            nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.33', nome: 'Ammortamento arredamento',          nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.34', nome: 'Ammortamento fabbricati',           nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.35', nome: 'Ammortamento software',             nat: 'COSTO',   sez: 'D', gruppo: 'Ammortamenti' },
  { codice: '20.40', nome: 'Svalutazione crediti',              nat: 'COSTO',   sez: 'D', gruppo: 'Accantonamenti' },

  // 30. RICAVI DELLE VENDITE E PRESTAZIONI (RICAVO · A)
  { codice: '30.01', nome: 'Merci c/vendite',                   nat: 'RICAVO',  sez: 'A', gruppo: 'Ricavi' },
  { codice: '30.02', nome: 'Prodotti finiti c/vendite',         nat: 'RICAVO',  sez: 'A', gruppo: 'Ricavi' },
  { codice: '30.03', nome: 'Ricavi per prestazioni',            nat: 'RICAVO',  sez: 'A', gruppo: 'Ricavi' },
  { codice: '30.04', nome: 'Resi su vendite',                   nat: 'COSTO',   sez: 'D', gruppo: 'Rettifiche Vendite' },
  { codice: '30.05', nome: 'Ribassi e abbuoni passivi',         nat: 'COSTO',   sez: 'D', gruppo: 'Rettifiche Vendite' },
  { codice: '30.06', nome: 'Fitti attivi',                      nat: 'RICAVO',  sez: 'A', gruppo: 'Altri Ricavi' },
  { codice: '30.07', nome: 'Plusvalenze ordinarie',             nat: 'RICAVO',  sez: 'A', gruppo: 'Altri Ricavi' },
  { codice: '30.08', nome: 'Merci c/rimanenze finali',          nat: 'RICAVO',  sez: 'A', gruppo: 'Rimanenze' },

  // 40. PROVENTI E ONERI FINANZIARI
  { codice: '40.01', nome: 'Interessi attivi bancari',          nat: 'RICAVO',  sez: 'A', gruppo: 'Finanziaria' },
  { codice: '40.02', nome: 'Interessi passivi su mutui',        nat: 'COSTO',   sez: 'D', gruppo: 'Finanziaria' },
  { codice: '40.03', nome: 'Interessi passivi bancari',         nat: 'COSTO',   sez: 'D', gruppo: 'Finanziaria' },
  { codice: '40.04', nome: 'Interessi passivi IVA',             nat: 'COSTO',   sez: 'D', gruppo: 'Finanziaria' },
  { codice: '40.05', nome: 'Commissioni bancarie',              nat: 'COSTO',   sez: 'D', gruppo: 'Finanziaria' },

  // 50. CONTI SPECIFICI STRUTTURE RICETTIVE & TURISMO (PMS)
  { codice: '14.13', nome: 'Debiti v/Comune per imposta di soggiorno', nat: 'PASSIVO', sez: 'A', gruppo: 'Turismo & Hotel' },
  { codice: '20.05', nome: 'Derrate alimentari e bevande c/acquisti',  nat: 'COSTO',   sez: 'D', gruppo: 'Turismo & Hotel' },
  { codice: '20.16', nome: 'Costi lavanderia e noleggio biancheria',   nat: 'COSTO',   sez: 'D', gruppo: 'Turismo & Hotel' },
  { codice: '20.17', nome: 'Provvigioni passive OTA (Booking/Expedia)',nat: 'COSTO',   sez: 'D', gruppo: 'Turismo & Hotel' },
  { codice: '20.18', nome: 'Materiali di consumo alberghiero e Spa',   nat: 'COSTO',   sez: 'D', gruppo: 'Turismo & Hotel' },
  { codice: '30.09', nome: 'Ricavi prestazioni alberghiere (Alloggio)',nat: 'RICAVO',  sez: 'A', gruppo: 'Turismo & Hotel' },
  { codice: '30.10', nome: 'Ricavi ristorazione e bar',                nat: 'RICAVO',  sez: 'A', gruppo: 'Turismo & Hotel' },
  { codice: '30.11', nome: 'Ricavi centro benessere e Spa',            nat: 'RICAVO',  sez: 'A', gruppo: 'Turismo & Hotel' }
];
