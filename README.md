# Ja Platform Frontend

Next.js 16 frontend application for managing Kubernetes projects and applications via GitOps.

## Prerequisites

- Node.js 24 (see `.node-version`)
- pnpm
- Backend API (`ja-platform-api`) reachable — the frontend cannot start
  without it, see Configuration

## Getting Started

### Recommended: run the whole stack with compose

The frontend is normally started from the parent `jas/` directory together with
the API and MCP server, which is the only path that needs no per-repo env setup:

```bash
cd ..                    # the jas/ root, where compose.yaml lives
docker compose up -d
```

Then visit [http://localhost:3000](http://localhost:3000). The Next dev server
hot-reloads from the mounted source. See `jas/AGENT.md` § "Running the Stack
Locally" for the `.env` keys and the Authentik details.

### Standalone

### 1. Install Dependencies

```bash
make setup
```

### 2. Configure Environment Variables

Create a `.env.local` file in the root directory:

```bash
# Backend API URL (required)
# Should be the base URL without /api/v1 suffix
NEXT_PUBLIC_API_URL=http://localhost:8080

# Service key used to load config from the JAS API at startup (required)
JAS_SERVICE_API_KEY=your_service_key

# NextAuth Configuration (required)
AUTH_SECRET=your_random_secret_string
```

**Important Notes:**
- `NEXT_PUBLIC_API_URL` should be the base URL of your backend server (without the `/api/v1` path)
- `AUTH_SECRET` can be generated with `openssl rand -base64 32` (or `npx auth secret`)
- There are **no `AUTHENTIK_*` variables**. The OIDC client id, secret and issuer are
  fetched from the JAS API with `JAS_SERVICE_API_KEY` — see "Authentik" below
- Without `JAS_SERVICE_API_KEY` the server throws at startup — `instrumentation.ts`
  refuses to boot rather than run without config
- The Authentik app must whitelist `http://localhost:3000/api/auth/callback/authentik`

### 3. Run Development Server

```bash
make run
```

Visit [http://localhost:3000](http://localhost:3000) to see the application.

### 4. Build for Production

```bash
make build
pnpm start
```

### Available Make Commands

```bash
make run      # Run development server (validates .env.local first)
make setup    # Install dependencies
make build    # Build for production
make test     # Run vitest
make lint     # Run all linting (knip, eslint, tsc)
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | Yes | `http://localhost:8080` | Backend API server base URL (without /api/v1) |
| `JAS_SERVICE_API_KEY` | Yes | - | Service key used to fetch OIDC creds and agent config from the JAS API; startup fails without it |
| `AUTH_SECRET` | Yes | - | Random secret for NextAuth session encryption |
| `AUTH_URL` | Yes in dev | `http://localhost:3000` | Pins the canonical origin so the PKCE/state cookie is written and read on the same host |
| `AUTH_TRUST_HOST` | Yes in dev | - | Set `true` locally; without it Auth.js can build the callback under a different host than the cookie |

There are no `LLM_*` env vars. The chat route fetches `llm_base_url` and
`llm_api_key` from `GET /api/v1/agent/config` on every request, and the model
comes from the request body, falling back to the `DEFAULT_MODEL` constant in
`app/api/chat/route.ts`. Setting `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL`
has no effect — nothing reads them.

## Project Structure

```
app/
├── (authenticated)/                # Routes behind auth
│   ├── apps/                       # Apps list, new app, [appName] detail + tabs
│   ├── projects/                   # Projects list, [projectId] detail + code editor
│   ├── chat/                       # AI chat
│   └── profile/
├── (public)/                       # Landing, /auth/signin, /cli/auth
└── api/                            # auth ([...nextauth]), chat, health routes

lib/
├── http/                           # Typed HttpClient (auth headers attached here)
├── services/                       # API service layer + per-request factory
├── schema/                         # JSON-schema driven forms + YAML handling
├── validations/                    # Zod schemas
├── types/ constants/ hooks/ utils/ providers/

components/
├── editors/                        # Code/values editors, PR preview
├── layout/                         # Navbar etc.
├── auth/ ui/
```

## Architecture

### Service Layer Pattern

The application follows a service layer architecture where all backend API calls are made through service classes:

```
UI Components (Server/Client)
    ↓
ProjectsService (lib/services/)
    ↓
Backend API
```

### Key Features

- **Type-safe**: Full TypeScript with Zod schema validation
- **Server Components**: Default for data fetching (better performance)
- **Client Components**: Only where interactivity is needed
- **Error Handling**: Comprehensive error handling with user-friendly messages
- **Caching**: Automatic cache revalidation with Next.js

## API Endpoints Used

The frontend calls the following backend API endpoints:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/deploy/apps` | GET | List all apps (with filtering) |
| `/api/v1/deploy/apps/detail` | GET | Get single app details |
| `/api/v1/deploy/apps` | POST | Create new app |
| `/api/v1/deploy/apps/values` | PUT | Update Helm values |
| `/api/v1/deploy/apps/sync` | POST | Trigger ArgoCD sync |
| `/api/v1/deploy/apps/status` | GET | Get app sync/health status |
| `/api/v1/deploy/apps/files` | GET/POST/PUT/DELETE | Manage app resource files |
| `/api/v1/deploy/apps/releases` | GET | List Helm releases |
| `/api/v1/deploy/apps/releases/values` | GET | Get merged Helm values |
| `/api/v1/deploy/apps/inspect` | GET | Get rendered K8s manifests |
| `/api/v1/deploy/apps/pods` | GET | List pods |
| `/api/v1/deploy/apps/describe` | GET | Get pod details |
| `/api/v1/deploy/apps/logs` | GET | Get pod logs |
| `/api/v1/deploy/apps/events` | GET | Get K8s events |
| `/api/v1/deploy/apps/pull-requests` | GET | List open PRs for app |
| `/api/v1/rbac/policy` | GET | Get user permissions |

## Development

### Type Checking

```bash
pnpm tsc --noEmit
```

### Linting

```bash
make lint
```

### Check Specific File

```bash
# Type check one file
pnpm tsc --noEmit path/to/file.tsx

# Lint one file
pnpm eslint path/to/file.tsx
```

## Authentik

Auth is **Authentik** — `auth.config.ts` registers only the Authentik provider.
There is no Okta path in this app any more.

### How config is loaded

There are **no `AUTHENTIK_*` environment variables**, in any environment. The
client id, secret and issuer come from `GET /api/v1/agent/config` on the JAS API,
authenticated with `JAS_SERVICE_API_KEY`, which is therefore mandatory.

`lib/agent-config.ts` is the single loader. It memoises the **in-flight promise**
for the lifetime of the process, so concurrent cold callers share one request and
a rotated secret needs a restart — the same contract the JAS API gives itself,
since it loads its own secrets only at boot. It fails closed: a missing service
key, a non-2xx, or any empty OIDC field throws rather than yielding a
half-configured provider.

`auth.ts` uses next-auth's async config form, `NextAuth(async () => …)`, so the
provider is built from that config **at request time**. `instrumentation.ts` still
runs at startup, retrying up to 10 times, but only to warm the cache and fail the
boot loudly — it is no longer the mechanism.

This is what makes dev and production identical. Previously `instrumentation.ts`
assigned `process.env.AUTHENTIK_*`, which works under `output: "standalone"` (one
process) but not under `next dev`, where the hook runs in a different worker from
the request handlers — so local dev had to hand-copy the three values into `.env`.
Nothing does that now.

### The dev Authentik app

Local dev uses the `just-advance-hosting-services-dev` application, issuer:

```
https://authentik.justadvancetechnology.dev/application/o/just-advance-hosting-services-dev/
```

It whitelists the localhost callback:

```
http://localhost:3000/api/auth/callback/authentik
```

Both are stored in Infisical at `/apps/authentik/just-advance-hosting-services`, which
is what the API serves. To confirm what the frontend will actually receive:

```bash
curl -s -H "Authorization: Bearer $JAS_SERVICE_API_KEY" -H 'X-Client-Type: frontend' \
  http://localhost:8080/api/v1/agent/config | jq '{oidc_client_id, oidc_issuer}'
```

### Pointing at a different Authentik app

Change the values in Infisical at `/apps/authentik/just-advance-hosting-services` for
the environment the API is reading (`SECRET_ENV`, `dev` locally), make sure the new
app whitelists the same callback URL, then restart **both** — the API caches secrets
at boot and the frontend caches the config for the life of its process:

```bash
docker compose restart api && docker compose restart frontend
```

## Troubleshooting

### "Failed to load projects" Error

**Cause:** Cannot connect to backend API.

**Solutions:**

1. Verify backend API is running
2. Check `NEXT_PUBLIC_API_URL` in `.env.local` points to correct backend
3. Check browser console for detailed error messages
4. Verify backend CORS settings allow requests from frontend

### Projects Not Displaying

**Cause:** Backend API response format doesn't match expected schema.

**Solutions:**

1. Check browser console for validation errors
2. Verify backend API returns data matching the schema in `lib/types/project.types.ts`
3. Check server logs for API errors

### Cannot Edit Configuration Files

**Cause:** PUT endpoint not accessible or returns error.

**Solutions:**

1. Verify backend API PUT `/api/v1/deploy/apps/files` and `/api/v1/deploy/apps/values` endpoints are accessible
2. Check authentication/authorization if required
3. Review backend logs for errors

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript 5.x
- **Styling:** Tailwind CSS 4.x
- **Validation:** Zod 4.x
- **React:** React 19

## License

[Add your license here]
