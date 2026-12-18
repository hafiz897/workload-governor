# Local Development Guide

Run the full WorkloadGovernor stack — contract, backend, and frontend — in under 30 minutes.

Two setup paths are available:

| Path | Best for |
|---|---|
| [Devcontainer (recommended)](#devcontainer-setup-recommended) | Any OS — zero manual toolchain install |
| [Manual setup](#manual-setup) | macOS / Linux — you already have Rust and Docker |

---

## Devcontainer Setup (Recommended)

A devcontainer gives you a pre-configured Linux environment with every tool already installed. It works on Windows, macOS, and Linux and requires no manual Rust, Node.js, or Stellar CLI installation.

### Prerequisites

1. **Docker Desktop** ≥ 24 — [docker.com/get-started](https://www.docker.com/get-started)
   - Windows: enable WSL 2 backend in Docker Desktop settings.
2. **VS Code** with the [Dev Containers extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers), **or** GitHub Codespaces.

### Starting the devcontainer

1. Clone the repo and open it in VS Code:

   ```bash
   git clone https://github.com/FaveTeamz/workload-governor.git
   cd workload-governor
   code .
   ```

2. VS Code will detect `.devcontainer/devcontainer.json` and prompt:
   **"Reopen in Container"** — click it.  
   Alternatively, open the Command Palette (`Ctrl+Shift+P`) and run **Dev Containers: Reopen in Container**.

3. The first build takes 3–5 minutes while Docker pulls the base image and installs extensions. Subsequent opens take under 30 seconds.

4. When the container is ready the `post-create.sh` script runs automatically:
   - Adds the `wasm32v1-none` Rust target
   - Runs `npm ci` at the root and in `frontend/`
   - Copies `*.env.example` → `*.env` (if not already present)

5. Start the database services (PostgreSQL + Redis):

   ```bash
   docker compose up -d
   ```

6. Follow steps 3–6 of [Manual Setup](#manual-setup) (build contract, start backend, start frontend, configure Freighter) — the toolchain is already installed inside the container.

### What's included in the devcontainer

| Tool | Version |
|---|---|
| Rust (stable) | ≥ 1.78 |
| `wasm32v1-none` target | auto-added |
| Stellar CLI | ≥ 21.x |
| Node.js | 20 LTS |
| PostgreSQL client (`psql`) | via Docker Compose service |
| Redis client (`redis-cli`) | via Docker Compose service |

VS Code extensions installed automatically: `rust-analyzer`, `prettier`, `eslint`, `SQLTools`, Redis client, Docker.

### Windows-specific notes

- **WSL 2 is required.** Enable it before installing Docker Desktop:
  ```powershell
  # Run in PowerShell as Administrator
  wsl --install
  # Restart, then install Docker Desktop
  ```
- **Line endings:** The repo uses LF. Configure Git before cloning:
  ```powershell
  git config --global core.autocrlf input
  ```
- **File system performance:** Clone the repo *inside* WSL (e.g. `~/projects/`) rather than on the Windows `C:\` drive. Cross-filesystem mounts (`/mnt/c/...`) are significantly slower for Rust builds.
- **Port forwarding:** Docker Desktop and VS Code forward ports automatically. If a port doesn't appear, check Docker Desktop → Settings → Resources → WSL Integration.
- **Freighter wallet:** Install the Chrome extension normally on Windows; it connects to the Vite dev server at `http://localhost:5173`.

---

## Manual Setup

Use this path if you prefer to manage toolchain installations yourself (macOS / Linux).

### Prerequisites

Install and verify each tool before starting.

| Tool | Version | Install |
|---|---|---|
| Rust + Cargo | stable ≥ 1.78 | `curl https://sh.rustup.rs -sSf \| sh` |
| `wasm32v1-none` target | — | `rustup target add wasm32v1-none` |
| Stellar CLI | ≥ 21.x | [Install guide](https://developers.stellar.org/docs/tools/developer-tools/stellar-cli) |
| Node.js | ≥ 20 LTS | [nodejs.org](https://nodejs.org) |
| Docker + Compose | ≥ 24 | [docker.com](https://www.docker.com/get-started) |
| Freighter wallet | latest | [Chrome extension](https://www.freighter.app/) |

Verify:

```bash
rustc --version
stellar --version
node --version
docker compose version
```

---

## 1. Clone and prepare

```bash
git clone https://github.com/FaveTeamz/workload-governor.git
cd workload-governor
```

---

## 2. Start database dependencies

One command starts PostgreSQL, Redis, and pgAdmin:

```bash
cp .env.example .env          # uses safe defaults — edit if needed
docker compose up -d
```

Wait for healthy status (≈15 s):

```bash
docker compose ps             # postgres and redis should show "(healthy)"
```

pgAdmin is available at http://localhost:5050 (admin@example.com / admin).

---

## 3. Build the Soroban contract

```bash
stellar contract build
# WASM written to: target/wasm32v1-none/release/workload_governor.wasm
```

Run contract tests:

```bash
cargo test --features testutils
```

Deploy to testnet and note the contract ID printed at the end:

```bash
stellar contract deploy \
  --wasm target/wasm32v1-none/release/workload_governor.wasm \
  --network testnet \
  --source <your-account>
# outputs: C...CONTRACT_ID...
```

Initialize the contract:

```bash
stellar contract invoke \
  --id <CONTRACT_ID> \
  --network testnet \
  --source <admin-account> \
  -- initialize \
  --admin <ADMIN_ADDRESS>
```

---

## 4. Configure and start the backend

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env` — mandatory values:

```dotenv
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/workload_governor
REDIS_URL=redis://localhost:6379
CONTRACT_ID=<CONTRACT_ID from step 3>
GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxx
JWT_SECRET=<at least 32 random characters>
```

Install dependencies and run migrations + server:

```bash
npm install
npm run dev
# Server listening on http://localhost:3000
```

Confirm it's healthy:

```bash
curl http://localhost:3000/health
# {"status":"ok"}
```

---

## 5. Configure and start the frontend

```bash
cp frontend/.env.example frontend/.env
```

Edit `frontend/.env` — mandatory values:

```dotenv
VITE_API_URL=http://localhost:3000
VITE_CONTRACT_ID=<CONTRACT_ID from step 3>
VITE_STELLAR_NETWORK=testnet
VITE_STELLAR_RPC_URL=https://soroban-testnet.stellar.org
VITE_STELLAR_HORIZON_URL=https://horizon-testnet.stellar.org
```

Start the dev server:

```bash
cd frontend
npm install
npm run dev
# App available at http://localhost:5173
```

---

## 6. Configure Freighter

1. Open the Freighter extension.
2. Switch to **Testnet**.
3. Create or import an account and fund it via [friendbot](https://friendbot.stellar.org/?addr=<your-address>).
4. Navigate to http://localhost:5173 and connect your wallet.

---

## Environment Variables Reference

The root API reads the repository-root `.env`; the browser build reads
`frontend/.env`. Defaults below come from the current code unless the row says
the value is required. After changing a server value, restart that process.
Restart the frontend dev server or rebuild after changing a `VITE_` value.

### Root API and event indexer (`src/`)

| Variable | Required/default | Consumer and restart behavior |
|---|---|---|
| `PORT` | Optional; `3000` | `src/index.ts`; restart the root API |
| `NODE_ENV` | Optional; `.env.example` uses `development` | Error redaction, CORS/security, and database SSL behavior; restart the root API |
| `CORS_ORIGINS` | Optional; `http://localhost:5173` | Allowed browser origins in `src/app.ts`; comma-separated; restart the root API |
| `DATABASE_URL` | Required for the local PostgreSQL setup; no application connection-string fallback | Root API and migrations; restart after changing it |
| `DB_POOL_MIN`, `DB_POOL_MAX` | Optional; `2`, `20` | Root API PostgreSQL pool size; restart after changing |
| `DB_IDLE_TIMEOUT` | Optional; `30000` ms | Idle PostgreSQL connection timeout; restart after changing |
| `DB_CONNECTION_TIMEOUT` | Optional; `5000` ms. Legacy alias: `DB_ACQUIRE_TIMEOUT` | PostgreSQL connection acquisition timeout; restart after changing |
| `REDIS_HOST`, `REDIS_PORT` | Optional; `localhost`, `6379` | Root API cache connection; restart after changing |
| `CONTRACT_ID` | Required for real contract operations; unset code fallback is a placeholder | Contract reads, writes, and event indexer; use the same deployed contract as the frontend |
| `SOROBAN_RPC_URL` | Optional; public testnet RPC in code; root `.env.example` selects local port `8000` | Contract operations and event indexer; restart after changing |
| `STELLAR_NETWORK_PASSPHRASE` | Optional; testnet passphrase in code; root `.env.example` selects standalone | Transaction build and XDR verification; must match the selected network |
| `STELLAR_HORIZON_URL` | Optional; testnet Horizon URL | Account and ledger lookups; restart after changing |
| `ADMIN_TOKEN` | Required only for protected admin routes | Admin API authorization; keep secret and restart after rotation |
| `GITHUB_TOKEN` | Optional; required for authenticated GitHub sync or higher API limits | GitHub integration; keep secret and restart after changing |
| `GITHUB_WEBHOOK_SECRET` | Required only when accepting GitHub webhooks | Webhook signature verification; keep secret and restart after rotation |
| `METRICS_TOKEN` | Optional | If set, `/metrics` requires a bearer token; keep secret and restart after changing |
| `GLOBAL_COUNT_TTL` | Optional; `30` seconds | Contributor-count cache; restart after changing |
| `READ_REPLICA_URL` | Optional; unset disables replica lag checks | Health diagnostics; keep credentials secret and restart after changing |
| `REPLICA_LAG_THRESHOLD_BYTES` | Optional; `50000000` | Health diagnostics for the read replica; restart after changing |
| `API_KEY_ROTATION_GRACE_HOURS` | Optional; `1` hour | API-key rotation behavior; restart after changing |

### Frontend (`frontend/`)

| Variable | Required/default | Browser exposure and reload behavior |
|---|---|---|
| `VITE_API_URL` | Required by the example configuration; `http://localhost:3000` | Public API base URL. Use no trailing slash. Rebuild or restart Vite after changing. |
| `VITE_CONTRACT_ID` | Required by the example configuration | Public deployed contract address; must match the API. Rebuild or restart Vite. |
| `VITE_STELLAR_NETWORK` | Example default: `testnet` | Public network selector; rebuild or restart Vite. |
| `VITE_STELLAR_RPC_URL` | Example default: testnet Soroban RPC | Public RPC endpoint; rebuild or restart Vite. |
| `VITE_STELLAR_HORIZON_URL` | Example default: testnet Horizon | Public Horizon endpoint; rebuild or restart Vite. |
| `VITE_GITHUB_CLIENT_ID` | Optional; only for OAuth sign-in | Public OAuth client ID; rebuild or restart Vite. Never place an OAuth client secret here. |
| `VITE_ENABLE_ORG_SELECTOR` | Optional; example default `false` | Public feature flag; rebuild or restart Vite. |
| `VITE_SENTRY_DSN` | Optional | Public ingest DSN; rebuild or restart Vite. |

Every `VITE_` value is compiled into browser-delivered code and must be treated
as public. Do not put passwords, private keys, bearer tokens, or server-side
secrets in `frontend/.env`. `NetworkBanner.tsx` also contains legacy
`NEXT_PUBLIC_*` fallbacks; the active Vite source should use `VITE_` settings.

### Compose and support packages

| Variable | File and default | Consumer and restart behavior |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` | Root `.env`; example values are local development defaults | Docker Compose PostgreSQL. These are local credentials; replace them outside a disposable development environment and restart the container after changes. |
| `REDIS_PORT` | Root `.env`; `6379` | Docker Compose Redis port; restart the container after changes. |
| `HORIZON_URL`, `REDIS_URL`, `SOROBAN_SOURCE_SECRET`, `XRAY_ENABLED`, `SERVICE_NAME`, `LOG_LEVEL` | `backend/.env.example`; defaults and conditional requirements are documented there | `backend/src/` health/tracing support package. Its package manifest does not declare a standalone start command; do not confuse these with the root API configuration. `SOROBAN_SOURCE_SECRET` is private and must never be exposed to the browser. |

Use the checked-in `.env.example`, `backend/.env.example`, and
`frontend/.env.example` as the source for current sample values. Local `.env`
files are configuration inputs and must not be committed.
For a missing `DATABASE_URL`, see [database troubleshooting](#3-backend-exits-with-relation-does-not-exist).
For a missing or incorrect frontend API URL, see
[frontend API troubleshooting](#4-frontend-shows-network-error--api-calls-fail).
For network or RPC mismatches, see
[Freighter troubleshooting](#5-freighter-shows-invalid-network-or-transactions-simulate-but-never-submit).

---

## Stack Summary

| Service | URL | Started by |
|---|---|---|
| PostgreSQL | localhost:5432 | `docker compose up` |
| Redis | localhost:6379 | `docker compose up` |
| pgAdmin | http://localhost:5050 | `docker compose up` (tools profile) |
| Backend API | http://localhost:3000 | `npm run dev` (root) |
| Frontend | http://localhost:5173 | `npm run dev` (frontend/) |

---

## Troubleshooting

### 1. `pg_isready` fails / backend crashes with "ECONNREFUSED 5432"

Docker hasn't finished starting or the port is taken by a local Postgres instance.

```bash
# Check container status
docker compose ps

# Check if port 5432 is already occupied
lsof -i :5432

# Stop local postgres if running
sudo systemctl stop postgresql   # Linux
brew services stop postgresql    # macOS
```

Then re-run `docker compose up -d` and wait for `(healthy)`.

**Devcontainer note:** If you are in a devcontainer, run `docker compose up -d` from the container terminal — Docker commands are forwarded to the host Docker daemon.

---

### 2. `stellar contract build` fails — "target may not be installed"

The `wasm32v1-none` toolchain target is missing.

```bash
rustup target add wasm32v1-none
rustup update stable
stellar contract build
```

---

### 3. Backend exits with "relation does not exist"

Migrations haven't run. The `migrate()` function in `src/db.ts` runs at startup — check the startup logs:

```bash
npm run dev 2>&1 | head -30
```

If `DATABASE_URL` is wrong the connection will fail silently. Confirm the value matches your running container:

```bash
docker compose exec postgres psql -U postgres -c "\l"
```

---

### 4. Frontend shows "Network Error" / API calls fail

The `VITE_API_URL` doesn't match where the backend is listening, or the backend is not running.

```bash
# Confirm backend is up
curl http://localhost:3000/health

# Confirm .env value (must not have trailing slash)
grep VITE_API_URL frontend/.env
# should be: VITE_API_URL=http://localhost:3000
```

Restart the Vite dev server after editing `.env` — Vite bakes env vars at startup.

---

### 5. Freighter shows "Invalid network" or transactions simulate but never submit

Freighter's active network must match `VITE_STELLAR_NETWORK`.

1. Open Freighter → Settings → Network.
2. Select **Testnet** (or add a custom network pointing to your local node).
3. Ensure `VITE_STELLAR_RPC_URL` in `frontend/.env` matches the Freighter RPC endpoint.
4. Hard-refresh the browser tab (`Ctrl+Shift+R`).

If the contract was deployed to a different network than Freighter is connected to, transactions will always fail. Re-deploy to the correct network or switch Freighter to match.

---

### 6. Devcontainer build fails / hangs on first open

- Make sure Docker Desktop is **running** before opening VS Code.
- On Windows, confirm WSL 2 integration is enabled: Docker Desktop → Settings → Resources → WSL Integration → enable your distro.
- If the build hangs for more than 10 minutes, open the Docker Desktop dashboard, check container logs, and look for network timeouts pulling the base image.
- Run `docker system prune` to clear stale layers, then reopen in container.

---

### 7. `npm ci` fails inside the devcontainer with EACCES / permission errors

The `node_modules` directory might be owned by root from a previous build.

```bash
sudo chown -R vscode:vscode node_modules frontend/node_modules
npm ci
cd frontend && npm ci
```
