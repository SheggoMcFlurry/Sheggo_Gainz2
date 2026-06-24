# Studio Log – Setup & Deployment

Diese App ist jetzt ein eigenständiges Vite/React-Projekt. Deine Trainingsdaten
werden weiterhin sofort lokal im Browser gespeichert (`localStorage`, für
schnellen Zugriff auch offline), zusätzlich aber im Hintergrund mit einer
Datenbank bei **Supabase** synchronisiert – damit du auf Handy und PC/Laptop
denselben Trainingsstand siehst.

Es gibt zwei Teile zu erledigen: (1) Supabase einrichten, (2) die Website
deployen. Beides dauert zusammen ca. 15 Minuten.

---

## 1. Supabase einrichten (Datenspeicherung)

1. Gehe zu [supabase.com](https://supabase.com) und erstelle einen kostenlosen
   Account, dann ein neues Projekt (Name z.B. "studio-log", Region z.B.
   Frankfurt).
2. Öffne im Projekt links **SQL Editor** → **New query** und führe dieses
   SQL aus, um die Tabelle für deine Daten anzulegen:

   ```sql
   create table public.app_data (
     user_id uuid primary key references auth.users(id) on delete cascade,
     data jsonb not null default '{}'::jsonb,
     updated_at timestamptz not null default now()
   );

   alter table public.app_data enable row level security;

   create policy "select own data"
     on public.app_data for select
     using (auth.uid() = user_id);

   create policy "insert own data"
     on public.app_data for insert
     with check (auth.uid() = user_id);

   create policy "update own data"
     on public.app_data for update
     using (auth.uid() = user_id);
   ```

   Diese Policies stellen sicher, dass jeder Account ausschließlich seine
   eigenen Daten lesen/schreiben kann.

3. Supabase hat seine Einstellungsseiten umstrukturiert; die beiden Werte
   liegen jetzt an zwei Stellen:

   - **Project URL**: Sidebar links → **Integrations → Data API**. Dort
     oben steht die **Project URL** (z.B. `https://abc123.supabase.co`) →
     kommt in `VITE_SUPABASE_URL`.
   - **API-Key**: Sidebar links → **Configuration → API Keys**.
     - Bei neueren Projekten siehst du dort einen **Publishable key**
       (beginnt mit `sb_publishable_...`).
     - Bei älteren Projekten bzw. im Tab **Legacy API Keys** findest du den
       klassischen **`anon` `public`-Key** (beginnt mit `eyJ...`).
     - Beide Varianten funktionieren mit diesem Projekt gleich gut → kommt
       in `VITE_SUPABASE_ANON_KEY`.

   Den Menüpunkt **JWT Keys** brauchst du hier nicht.

4. (Empfohlen, optional) Gehe zu **Authentication → Sign In / Providers →
   Email** und deaktiviere "Confirm email", damit du dich direkt nach der
   Registrierung einloggen kannst, ohne eine Bestätigungsmail zu brauchen.
   Falls aktiviert, bekommst du nach der Registrierung eine Bestätigungsmail
   von Supabase.

5. (Empfohlen, optional, für später) Nachdem du dir selbst einmal in der App
   einen Account angelegt hast, kannst du unter **Authentication → Sign In /
   Providers → Email** die Option "Allow new users to sign up" deaktivieren.
   Dann kann sich niemand außer dir mehr registrieren – die URL bleibt aber
   öffentlich erreichbar.

---

## 2. Lokal testen (optional, aber empfehlenswert)

```bash
npm install
cp .env.example .env
# .env öffnen und die beiden Werte aus Schritt 1.3 eintragen
npm run dev
```

Öffne die angezeigte URL (meist `http://localhost:5173`), registriere dich
einmal mit deiner E-Mail-Adresse und einem Passwort, und teste die App.

---

## 3. Deployment als Website (Vercel)

Empfohlen, weil kostenlos für diesen Anwendungsfall, automatisches HTTPS, und
direkt mit GitHub verknüpfbar.

1. Lade dieses Projekt in ein neues **GitHub-Repository** hoch (privat oder
   öffentlich, beides geht):

   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/DEIN-USERNAME/studio-log.git
   git push -u origin main
   ```

2. Gehe zu [vercel.com](https://vercel.com), melde dich mit GitHub an und
   klicke **Add New → Project**. Wähle dein `studio-log`-Repository aus.
   Vercel erkennt Vite automatisch (Build Command `vite build`, Output
   `dist`) – das musst du nicht ändern.

3. Unter **Environment Variables** trägst du die gleichen zwei Werte wie in
   deiner `.env`-Datei ein:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

4. Klicke **Deploy**. Nach ca. 1 Minute bekommst du eine Live-URL wie
   `studio-log.vercel.app`. Diese kannst du dir aufs Handy als App-Icon auf
   den Homescreen legen ("Zum Home-Bildschirm hinzufügen" im Browser-Menü).

Jeder weitere `git push` auf `main` deployt automatisch ein Update.

**Alternativen zu Vercel** (falls gewünscht, funktionieren genauso, da es ein
normales Vite-Projekt ist): **Netlify** oder **Cloudflare Pages** – jeweils
Repo verbinden, Build-Command `npm run build`, Output-Ordner `dist`, gleiche
zwei Umgebungsvariablen eintragen.

---

## Wie die Datenspeicherung funktioniert

- Jede Änderung (neuer Satz, neue Übung, …) wird sofort in `localStorage`
  geschrieben → die App funktioniert auch offline und lädt sofort.
- Kurz danach (ca. 1 Sekunde, debounced) wird der komplette Datenstand
  zusätzlich in deine Supabase-Datenbank geschrieben.
- Beim Öffnen der App auf einem anderen Gerät wird der Stand aus Supabase
  geladen und überschreibt den lokalen Stand.
- Das kleine Cloud-Symbol oben rechts in der App zeigt den Sync-Status:
  grün = synchronisiert, grau pulsierend = lädt/synchronisiert gerade,
  gelb = offline/Fehler (Daten bleiben dann lokal gespeichert, bis wieder
  eine Verbindung besteht).

### Einschränkung
Wenn du auf zwei Geräten **gleichzeitig** und **offline** trainierst, gilt
"der letzte Schreibvorgang gewinnt" – es findet kein intelligentes
Zusammenführen von Konflikten statt. Für die normale Nutzung (ein Gerät zur
gleichen Zeit) ist das kein Problem.

---

## Projektstruktur

```
src/
  App.tsx               Login/Registrierung (Supabase Auth)
  FitnessApp.tsx         Die eigentliche App (dein Original-Code + Sync-Logik)
  lib/supabaseClient.ts  Supabase-Verbindung
  index.css              Tailwind
  main.tsx               Einstiegspunkt
```
