# CROWD:MIX

Musique collaborative en live pour concerts. Les spectateurs votent depuis leur téléphone pour chaque catégorie de stem (bass, drums, hihat, synth, sample). Les stems gagnants sont mixés et joués sur la sono, calés au BPM.

## Stack
- Monorepo pnpm workspaces, TypeScript
- API : Node + Express + Socket.io + Multer + Drizzle/Postgres + JWT
- Frontends : React + Vite + Tailwind
- Audio : Web Audio API (app `output`)
- Deploy : Railway (4 services + volume + Postgres)

## Apps
- `apps/api`     — Express + Socket.io, port 4000
- `apps/admin`   — Régisseur (desktop), port 4173
- `apps/spectator` — Public mobile (QR code), port 4174
- `apps/output`  — Régie audio (sortie sono), port 4175

## Dev (depuis le container `crowdmix`)
```bash
# Démarrer Postgres (depuis WSL host)
docker compose -f docker-compose.dev.yml up -d

# Installer
pnpm install

# DB
pnpm db:generate && pnpm db:migrate && pnpm db:seed

# Tout lancer
pnpm dev
# ou par app
pnpm dev:api      # http://localhost:4000
pnpm dev:admin    # http://localhost:4173
pnpm dev:spectator
pnpm dev:output
```

## Container dev
Voir `~/docker-crowdmix/Dockerfile`. Image `crowdmix-dev`, container `crowdmix`. Exec : `docker exec -it crowdmix bash`.

## Cycle de vote
`WAITING` → `VOTING` (timer) → `COUNTDOWN` (calé BPM) → `PLAYING` (stems gagnants mixés) → `VOTING`...

## Déploiement Railway

1. **Créer le projet** sur https://railway.app/ → New project → Deploy from GitHub repo → `AntoGoo/crowdmix`.
2. **Ajouter le plugin Postgres** : New → Database → Postgres. Railway fournit `DATABASE_URL` auto.
3. **Configurer les 4 services** (Railway lit `railway.toml`) : `api`, `admin`, `spectator`, `output`. Chacun a son `Dockerfile`.
4. **Volume persistant** : déjà déclaré dans `railway.toml` (`stems-storage` → `/uploads` sur le service `api`).
5. **Variables d'environnement** :
   - Service `api` :
     - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
     - `JWT_SECRET` = chaîne aléatoire 32+ chars (genre `openssl rand -hex 32`)
     - `ADMIN_EMAIL` / `ADMIN_PASSWORD` = creds admin partagés
     - `UPLOAD_DIR` = `/uploads`
     - `CORS_ORIGINS` = URLs Railway des 3 frontends (séparées par virgules)
     - `PORT` = `4000`
   - Services `admin`/`spectator`/`output` :
     - `VITE_API_URL` = URL publique du service `api`
     - `VITE_WS_URL` = idem
     - `admin` uniquement : `VITE_SPECTATOR_URL` = URL publique du service `spectator`
6. **Premier déploiement** : Railway construit chaque Dockerfile et expose les services. Ports internes : api=4000, admin=4173, spectator=4174, output=4175.
7. **Migrations + seed** : se connecter au shell du service `api` (Railway UI → Deploy → Shell) et lancer `pnpm --filter @crowdmix/api db:migrate && pnpm --filter @crowdmix/api db:seed`.

## Sécurité — accès des services

- **spectator** : public (URL Railway dans le QR code)
- **admin** : URL non devinable + login JWT obligatoire
- **output** : URL non devinable + login JWT obligatoire (mêmes creds qu'admin)
- **api** : interne, CORS limité aux 3 frontends

## Test E2E rapide

```bash
TOKEN=$(curl -s -X POST $API/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@crowdmix.live","password":"admin123"}' \
  | jq -r .token)

# Créer session
curl -X POST $API/api/sessions -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Test","bpm":128,"totalBars":8,"voteDuration":15}'

# Upload stem (multipart)
curl -X POST $API/api/stems/upload -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/loop.wav" -F "sessionId=$SID" -F "category=bass"

# Lancer un round de vote
curl -X POST $API/api/sessions/$SID/start-vote -H "Authorization: Bearer $TOKEN"
```
