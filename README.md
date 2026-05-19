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
