# ContaScuola App v3 — Deploy da Windows CMD (Zero Chiavi nel Browser)

In questa versione **v3** tutte le chiavi (`GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_KEY`) vivono **esclusivamente sul server Vercel** (gestite una sola volta dall'amministratore dell'Istituto).  
Docenti e studenti aprono semplicemente l'URL dell'app da PC, LIM o smartphone senza mai vedere né inserire alcuna API key.

---

## Aggiornamento rapido della tua cartella esistente (dal CMD)

1. Estrai `contascuola_app_pwa_v3.zip` sovrascrivendo i file nella tua cartella `C:\Users\Windows\Desktop\contascuola_app`.
2. Apri il CMD nella cartella:
```cmd
cd C:\Users\Windows\Desktop\contascuola_app
```
3. Imposta le 3 variabili segrete su Vercel (una alla volta, se non già inserite):
```cmd
npx -y vercel env add GEMINI_API_KEY --environment production
npx -y vercel env add SUPABASE_URL --environment production
npx -y vercel env add SUPABASE_KEY --environment production
```
4. Salva su GitHub e pubblica su Vercel:
```cmd
git add .
git commit -m "ContaScuola App v3: zero chiavi nel browser (proxy /api/db + Gemini)"
git push
npx -y vercel --prod
```

---

## Verifica immediata (2 link)
- Database Istituto: `https://contascuola-app.vercel.app/api/db` → deve rispondere `"connected": true`
- Tutor AI Gemini: `https://contascuola-app.vercel.app/api/tutor` → deve rispondere `"configured": true`
