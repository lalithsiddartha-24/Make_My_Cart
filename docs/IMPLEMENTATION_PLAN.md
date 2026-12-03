# Make My Cart — Implementation Plan (v1, portfolio)

_Written 2026-12-02. Companion to the spec agreed in the planning interview._

---

## 0. Version check (done 2026-12-02) and what changed

| Item | Finding | Decision |
|---|---|---|
| **Next.js** | 16.x is the current major and LTS line; 16.3 is the newest feature release; a security release shipped 2026-11-03. | Use latest **16.x** patch. Confirm with `npm view next version` at scaffold time. |
| **Auth.js v5** | Still beta (~5.0.0-beta.3x). Since Sept 2025 it is maintained by the **Better Auth** team, which recommends Better Auth for new projects. A critical v5-beta-only bypass advisory was published in July 2026. | **Proposed change: use Better Auth instead of Auth.js.** It is still self-hosted and free, supports Prisma, Google, magic links and anonymous (guest) users. ⚠️ Needs your OK — this replaces decision 10A. |
| **Prisma** | Prisma 8 was a release candidate as of Oct 2026 but already `prisma@latest`; 7.x is the mature line. | At scaffold: if `npm view prisma dist-tags` shows 8.x as a final release (not RC), use 8; otherwise **pin `prisma@7`**. Never install a bare `@latest`. |
| **Best Buy API** | Free key, but Best Buy has asked keys registered with **Gmail/Yahoo addresses** to move to company email, and commercial use may need partner approval. | Apply in Phase 0. If refused, **eBay Browse API becomes the primary source** and Best Buy becomes a "browse-only" site. |
| **Local machine** | Node 24 ✅, Docker 29 ✅, pnpm ❌. | Run `corepack enable` to get pnpm. Use Docker Compose for Postgres and Redis locally. |

---

## 1. System architecture

```
┌───────────────────────────── User's browser ─────────────────────────────┐
│ Next.js UI: Chat │ Live Browser (canvas + overlays) │ Activity           │
└──────┬─────────────────────────────────────────────────▲─────────────────┘
       │ HTTPS (pages, server actions, /api)             │ WebSocket (wss)
       ▼                                                 │ frames + events
┌──────────────────────────────┐   BullMQ job   ┌────────┴──────────────────────┐
│ apps/web  (Vercel)           │ ─────────────▶ │ apps/worker (Railway/Fly.io)  │
│ • Better Auth (+ guests)     │                │ • Job consumer + agent loop   │
│ • Conversations / tasks CRUD │ ◀── Redis ──── │ • Claude tool calling         │
│ • Quota check, rate limits   │   pub/sub      │ • Retailer API adapters       │
│ • Stripe Checkout / webhooks │   (control:    │ • Playwright → Browserbase    │
│ • Issues stream token (JWT)  │  pause/stop)   │ • CDP screencast → WS server  │
└───────────┬──────────────────┘                └──────────┬────────────────────┘
            │                 Prisma                       │
            └──────────────▶ PostgreSQL (Neon) ◀───────────┘
                             Redis (queue, cache, rate limit, pub/sub)
```

### How the pieces communicate
1. **Starting a task:** The UI calls the `createTask` server action. It checks auth, quota and rate limit, writes `AgentTask(status=QUEUED)`, enqueues a BullMQ job (Pro jobs get higher priority), and returns `{taskId, streamToken, wsUrl}`.
2. **Stream token:** A short-lived (10 min) JWT signed with `STREAM_TOKEN_SECRET`, shared by web and worker. It carries `{userId, taskId}`. The worker rejects WebSocket connections whose token doesn't match the task's owner. **This is what stops one user watching another user's browser.**
3. **Live data:** The worker sends two kinds of WebSocket messages:
   - `frame`: JPEG screencast frames, around 5–10 fps at 1280×800, quality 60.
   - `event`: typed agent events (see §4).
   Every `event` is also written to `AgentEvent`, so a reload or reconnect replays them with `?after=seq`. Frames are never stored, except the last frame per step (kept as a thumbnail).
4. **Controls:** pause, resume and stop go UI → server action → Redis pub/sub `task:{id}:control` → worker. The worker checks for control messages between steps. Stop also aborts the in-flight tool call via `AbortController`.
5. **Results:** Products and scores are written to Postgres. The final `task.completed` event tells the UI to fetch results through a normal server component.

### Why this split
- Vercel functions can't hold a several-minute agent loop or a WebSocket.
- The worker is the only process that touches browsers, LLM tool loops and retailer keys, so the web app stays simple and stateless.

---

## 2. Folder structure (pnpm workspace monorepo)

```
make-my-cart/
├─ apps/
│  ├─ web/                         # Next.js 16 App Router (Vercel)
│  │  ├─ app/
│  │  │  ├─ (marketing)/           # landing, pricing  (SEO)
│  │  │  ├─ (auth)/sign-in/
│  │  │  ├─ (app)/                 # protected layout
│  │  │  │  ├─ workspace/[conversationId]/   # 3-panel agent workspace
│  │  │  │  ├─ history/  saved/  settings/  billing/
│  │  │  ├─ api/
│  │  │  │  ├─ auth/[...all]/      # Better Auth handler
│  │  │  │  ├─ stripe/webhook/
│  │  │  │  └─ tasks/[id]/events/  # replay endpoint (owner-checked)
│  │  ├─ components/
│  │  │  ├─ ui/                    # shadcn primitives
│  │  │  ├─ workspace/             # ChatPanel, BrowserView, ActivityFeed, ...
│  │  │  └─ products/              # ProductCard, ComparisonTable, LabelBadge
│  │  ├─ lib/                      # auth, db, stripe, quota, ratelimit, actions
│  │  └─ e2e/                      # Playwright end-to-end tests
│  └─ worker/                      # Node service (Railway/Fly.io)
│     └─ src/
│        ├─ index.ts               # boot: queue consumer + WS server + health
│        ├─ agent/                 # loop.ts, prompts.ts, limits.ts, state.ts
│        ├─ tools/                 # one file per tool + registry.ts
│        ├─ browser/               # provider.ts (local|browserbase), screencast.ts, overlays
│        ├─ retailers/             # bestbuy.ts, ebay.ts, adapter.ts (interface)
│        ├─ security/              # allowlist.ts, untrusted.ts
│        ├─ stream/                # ws-server.ts, token.ts, publisher.ts
│        └─ replay/                # recorded demo sessions
├─ packages/
│  ├─ db/                          # Prisma schema, migrations, client, seed
│  ├─ shared/                      # zod schemas, event types, plan config, ranking
│  └─ config/                      # tsconfig, eslint presets
├─ docker-compose.yml              # postgres + redis for local dev
├─ .env.example
└─ docs/                           # ARCHITECTURE.md, SETUP.md, DEPLOY.md, TESTING.md
```

The **ranking engine lives in `packages/shared`** as pure functions, so the worker runs it and the web app's tests cover it without a browser.

---

## 3. Data model (Prisma, abridged)

| Model | Key fields | Notes |
|---|---|---|
| `User` | id, email (unique), name, image, `isAnonymous`, plan (`GUEST/FREE/PRO`) | Better Auth core plus our fields |
| `Session`, `Account`, `Verification` | per Better Auth schema | generated with Better Auth's CLI |
| `Subscription` | userId (unique), stripeCustomerId (unique), stripeSubscriptionId, stripePriceId, status, currentPeriodEnd, cancelAtPeriodEnd | |
| `StripeEvent` | id (= Stripe event id, PK), type, processedAt | makes webhook handling idempotent |
| `UsageRecord` | userId, taskId, periodStart, browserSeconds, llmInputTokens, llmOutputTokens | index `(userId, periodStart)` |
| `Conversation` | userId, title, createdAt, updatedAt | index `(userId, updatedAt)` |
| `Message` | conversationId, role, content, taskId? | |
| `AgentTask` | conversationId, userId, status (`QUEUED/RUNNING/PAUSED/COMPLETED/FAILED/CANCELLED`), requirements (JSON, zod-validated), parentTaskId?, stepCount, startedAt, endedAt, error | index `(userId, createdAt)` |
| `AgentEvent` | taskId, seq, type, payload (JSON), createdAt | unique `(taskId, seq)` |
| `BrowserSession` | taskId (unique), provider, providerSessionId, status, startedAt, endedAt | |
| `Product` | retailer, retailerProductId, name, brand, url, imageUrl, specs (JSON) | unique `(retailer, retailerProductId)` |
| `ProductSnapshot` | productId, price (Decimal), currency, rating?, reviewCount?, availability, source (`API/PAGE`), checkedAt | index `(productId, checkedAt)` |
| `TaskProduct` | taskId, productId, snapshotId, score, scoreBreakdown (JSON), label?, explanation | unique `(taskId, productId)` |
| `SavedProduct` | userId, productId, snapshotIdAtSave, note | unique `(userId, productId)` |
| `UserPreference` | userId (unique), defaultBudget?, preferredBrands[], excludedBrands[] | |
| _(v2)_ `RetailerConnection` | userId, retailer, encryptedState, status | designed now, **not built** |

- **Ownership:** every user-data query goes through helpers that require `userId` (for example `getTaskForUser(taskId, userId)`). A unit test checks that a cross-user access attempt returns 404.
- **Deletion:** cascade deletes from `User`. `Product` and `ProductSnapshot` are shared catalog data and are kept.

---

## 4. Agent design

### Loop
```
parse request (Haiku, structured output) → plan (Sonnet)
loop until done/limit:
  check control channel (pause/stop) → Sonnet chooses tool → validate args (zod)
  → enforce allowlist & limits → execute with timeout → observation (truncated, wrapped)
  → emit events → persist
rank (pure code) → explanations (Haiku, grounded in snapshot fields only) → complete
```

### Tools (each is `{name, description, zodInput, execute(ctx, input)}`)
| Tool | Purpose |
|---|---|
| `search_products` | Retailer **API** search (source of truth for price, rating, stock) |
| `open_page` | Navigate the live browser to an allowlisted product or search URL |
| `scroll` / `click` | Visible browsing; `click` only on elements found in the latest observation |
| `extract_product` | Read the page (Haiku) → zod `ProductDetails`; cross-checked against API data |
| `get_product_details` | Retailer API detail lookup |
| `finish` | Agent declares a candidate set and ends the loop |

There are **no tools for forms, login, cart or checkout.** The agent physically can't buy anything.

### Safety in code
- **Allowlist:** `security/allowlist.ts` parses each URL and checks the protocol is `https` and the host exactly matches an allowed host per retailer. Redirects are re-checked using Playwright's `route` handler.
- **Untrusted page text:** it reaches the model only inside `<untrusted_page_content>` blocks. The system prompt says such content is data, and output is truncated (around 6k tokens).
- **Bot detection:** if a CAPTCHA, block page or 403 is detected, the agent emits `browser.blocked`, stops browsing that site and continues with API data. It never tries to get around the block.
- **Limits:** per plan, the worker enforces max steps, max browser seconds, a per-tool timeout (20 s) and max LLM tokens per task.
- **Recovery:** a failed tool call retries once with backoff, then the failure goes back to the model as an observation (`{error, recoverable}`). Three failures in a row end the task as FAILED with a partial result.
- **Cleanup:** browser sessions are closed in a `finally` block. A watchdog kills any Browserbase session older than its max time plus 60 s.

### Event protocol (`packages/shared/events.ts`)
`task.started · task.plan · step.started · tool.called · tool.result · browser.navigated{url} · browser.action{type,x,y,selector} · browser.blocked · product.found · task.paused · task.resumed · error{recoverable} · task.completed · task.failed · task.cancelled`

`browser.action` carries coordinates so the UI can draw the cursor and click ripple at the right place over the frame.

### Ranking (pure function in `shared/ranking.ts`)
`score = 0.35·priceFit + 0.30·featureMatch + 0.25·ratingConfidence + 0.10·availability`, where `ratingConfidence` is a Bayesian average weighted by review count.

| Label | Rule |
|---|---|
| Best Overall | Top score, **requires** price, rating and featureMatch to all be present |
| Best Budget | Lowest price among those with featureMatch ≥ 0.6 |
| Best Features | Highest featureMatch |
| Best Value | Highest `score / price` |

A label is skipped when its required data is missing. Each label is given at most once, and at least 2 candidates are needed.

---

## 5. Hardest engineering problems and how we handle them

| Challenge | Approach |
|---|---|
| Retailer sites block automated browsers | Phase 0 spike; API data as the source of truth; `browser.blocked` handling; labeled demo replay |
| Low-latency streaming that also looks good | CDP `Page.startScreencast` → JPEG over WebSocket → `<canvas>`; overlays drawn in a separate DOM layer using `browser.action` coordinates, scaled to the canvas |
| Prompt injection from page text | Read-only tool set, allowlist enforced in code, untrusted wrapping, extracted data cross-checked against API values |
| No made-up product data | Prices, ratings and stock shown only from `ProductSnapshot`; explanations generated only from given fields; tests that fail if an explanation mentions a number not in its input |
| Controlling cost with public guests | Quotas, per-IP guest limits, token caps, Anthropic spend limit, Browserbase per-session timeout |
| Cleaning up resources after crashes | `finally` cleanup, watchdog, BullMQ stalled-job handling marks tasks FAILED |

---

## 6. Phases

Each phase ends with a **working, demoable build**, passing checks (`pnpm typecheck lint test`) and a short "what I learned and why" note for interview prep.

### Phase 0 — Accounts and risk spike (1–2 days)
- **Your accounts:** Anthropic (with a spend limit), eBay Developer, Best Buy Developer, Browserbase, Stripe (test mode), Google Cloud OAuth client, Resend, Neon, Railway, Sentry.
- **Spike script `spikes/browse.ts`:** open 3 search pages and 3 product pages on bestbuy.com and ebay.com with (a) local Playwright and (b) Browserbase, and record blocked or OK for each.
- **Spike for the screencast:** a minimal CDP screencast → WebSocket → canvas page.
- **Exit:** a decision on the retailer list and the role of the browser, written down in `docs/ARCHITECTURE.md`.

### Phase 1 — Foundation
- pnpm workspace, TypeScript strict, ESLint, Prettier, Vitest; GitHub Actions CI running typecheck, lint and test.
- Next.js 16, Tailwind, shadcn/ui, Motion, Lucide; theme tokens (dark default plus toggle).
- `docker-compose.yml` (Postgres 17, Redis 7); Prisma schema for **all** models in §3; first migration; seed script.
- Better Auth: Google, magic link (Resend), anonymous plugin for guests, upgrading a guest to a real account while keeping their data.
- App shell: marketing layout, protected `(app)` layout, sidebar, an empty 3-panel workspace, mobile tabs.
- **Done when:** sign in with Google and magic link works locally, "Try demo" creates a guest, and protected routes redirect.

### Phase 2 — AI shopping chat
- Chat panel (streaming text), conversation list, persistence of `Conversation` and `Message`.
- `parseRequirements` (Haiku with zod structured output) shown as an editable "requirements chip" card (budget, category, features).
- Plan config (`shared/plans.ts`) plus `quota.ts` (read and write `UsageRecord`) plus Redis rate limits on create-task and sign-in.
- **Done when:** a typed request becomes validated requirements, the conversation persists, and quota-exceeded shows an upgrade prompt.

### Phase 3 — Browser agent (worker)
- `apps/worker`: BullMQ consumer, task state machine, health endpoint.
- Retailer adapter interface plus the eBay adapter (and Best Buy if approved), with a Redis cache (30 min).
- Browser provider interface: `local` (Playwright Chromium) and `browserbase`.
- Tools, registry, allowlist, untrusted wrapping, limits, retries, cleanup, event persistence.
- **Tests:** the agent loop runs against a **recorded** session (fake LLM responses plus saved HTML fixtures, clearly labeled test data).
- **Done when:** running a task from a CLI script produces real products from the eBay API plus visited pages, with events in the DB.

### Phase 4 — Real-time visualization
- WebSocket server in the worker plus stream-token verification; screencast; reconnect and replay from `AgentEvent`.
- `BrowserView`: canvas, URL bar, status, fullscreen, animated cursor and click ripple, scroll indicator.
- `ActivityFeed`: current step, timeline, sites visited, products found, errors and recovery.
- Pause, resume and stop through the Redis control channel.
- Demo replay mode (labeled "Replay of a recorded session").
- **Done when:** you can watch a full task live in the web app, reload mid-task and get the same view back, and stopping frees the browser within 5 s.

### Phase 5 — Product comparison
- Snapshots, ranking engine plus labels (unit-tested), grounded explanations.
- `ProductCard`, `ComparisonTable` (sortable, shows "checked X min ago"), refresh button.
- Follow-up tasks (`parentTaskId`) reuse candidates; saved products show "price then vs. now"; history page.
- **Done when:** a request returns labeled recommendations with sources and timestamps, and a follow-up narrows them.

### Phase 6 — Stripe (test mode)
- Plans driven by `STRIPE_PRICE_PRO_MONTHLY`; Checkout session; Customer Portal (upgrade, downgrade, cancel, invoices).
- Webhook route: verify signature → `StripeEvent` idempotency → sync `Subscription` → update `User.plan`. Handles `checkout.session.completed`, `customer.subscription.updated` and `.deleted`, and `invoice.payment_failed`.
- Billing page with plan, usage bars and billing history (from Stripe).
- **Done when:** the full lifecycle passes with the Stripe CLI (`stripe listen` plus `stripe trigger`), and integration tests cover each event type.

### Phase 7 — Production readiness
- Sentry (web and worker), pino structured logs with `taskId` and `userId`, product analytics events.
- Security pass: authorization on every action and route, headers/CSP, secrets only on the server, cross-user WebSocket test, dependency audit.
- Playwright end-to-end test: a guest runs a task against the replay provider and sees results.
- Deploy: Vercel (web), Railway (worker plus Redis), Neon (DB); `prisma migrate deploy` in CI; production Google OAuth and Stripe webhook endpoint.
- Docs: `README` (with GIF), `ARCHITECTURE.md`, `SETUP.md`, `DEPLOY.md`, `TESTING.md`, `.env.example` fully commented.
- Polish the landing page; record a 60–90 s demo video.
- **Done when:** a stranger opens the public URL, clicks "Try demo", and gets real recommendations in under 2 minutes.

---

## 7. Environment variables (planned)

```
# shared
DATABASE_URL, REDIS_URL, STREAM_TOKEN_SECRET
# web
BETTER_AUTH_SECRET, BETTER_AUTH_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
RESEND_API_KEY, EMAIL_FROM, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET,
STRIPE_PRICE_PRO_MONTHLY, NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_WORKER_WS_URL, SENTRY_DSN
# worker
ANTHROPIC_API_KEY, AGENT_MODEL, EXTRACT_MODEL, BROWSER_PROVIDER (local|browserbase|replay),
BROWSERBASE_API_KEY, BROWSERBASE_PROJECT_ID, EBAY_CLIENT_ID, EBAY_CLIENT_SECRET,
BESTBUY_API_KEY, SENTRY_DSN
```

Only the two `NEXT_PUBLIC_*` values reach the browser, and neither is a secret.

---

## 8. Open decisions before Phase 1
1. **Better Auth instead of Auth.js** (recommended, see §0).
2. Results of the Phase 0 spike (retailer list, and whether the live browser is reliable on each site).
3. Whether the Best Buy key is approved.
