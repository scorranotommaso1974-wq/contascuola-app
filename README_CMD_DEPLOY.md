# ContaScuola App v2 — Guida Deploy da Windows CMD (GitHub + Vercel + Supabase + Gemini)

Questa guida usa **solo il Prompt dei Comandi (CMD)** di Windows, una **sola chiave AI (`GEMINI_API_KEY`)** su Vercel e il tuo **Supabase** (in uno schema separato `contascuola_app`, così non tocca il ContaScuola attuale).

---

## Passo 1 — Estrai lo zip sul tuo PC
Estrai `contascuola_app_pwa_v2.zip` ad esempio in `C:\Users\Windows\contascuola-app` e apri il **CMD** in quella cartella:

```cmd
cd C:\Users\Windows\contascuola-app
```

---

## Passo 2 — Carica il codice su GitHub
1. Crea un nuovo repository vuoto su [github.com/new](https://github.com/new) chiamato `contascuola-app` (può essere anche **Privato**).
2. Nel CMD esegui:

```cmd
git init
git add .
git commit -m "Prima versione ContaScuola App PWA (Gemini + Supabase)"
git branch -M main
git remote add origin https://github.com/TUO_UTENTE/contascuola-app.git
git push -u origin main
```

---

## Passo 3 — Pubblica su Vercel + imposta `GEMINI_API_KEY`
Se hai già Vercel CLI (altrimenti puoi importare il repo direttamente da [vercel.com/new](https://vercel.com/new)):

```cmd
npx vercel login
npx vercel
```

Poi aggiungi la chiave Gemini (presa gratis da [aistudio.google.com/apikey](https://aistudio.google.com/apikey)) direttamente da CMD:

```cmd
npx vercel env add GEMINI_API_KEY production
npx vercel --prod
```

Fatto! Vercel ti restituirà l'indirizzo HTTPS (es. `https://contascuola-app.vercel.app`) già installabile come app PWA su Android, iPhone, PC e Chromebook, con il Tutor **Superman** alimentato da **Gemini 2.5 Flash**.

*(Per aggiornamenti futuri ti basterà fare `git add . && git commit -m "aggiornamento" && git push` — Vercel aggiornerà l'app da solo in 15 secondi!)*

---

## Passo 4 — Collega il database Supabase della scuola
1. Apri il tuo progetto su [supabase.com](https://supabase.com) → **SQL Editor** → incolla ed esegui `supabase/schema_multiscuola.sql`.
2. Vai su **Project Settings → API → Exposed schemas** e aggiungi `contascuola_app` (poi salva).
3. Apri la tua app su Vercel → entra come **Docente** → incolla **Supabase URL** e **Anon Key** nella scheda *Cloud Supabase* e clicca **Testa e Attiva Cloud**.

---

## Test locale rapido prima di pubblicare (opzionale)
Se vuoi testare tutto in locale dal CMD (incluso `/api/tutor` con Gemini):
1. Copia `.env.example` in `.env.local` e inserisci la tua `GEMINI_API_KEY`.
2. Lancia:
```cmd
npx vercel dev
```
