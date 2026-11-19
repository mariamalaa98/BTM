# BTM Code App

A production Power Apps Code App (React + TypeScript + Dataverse) built on a
feature-based architecture with a strict dependency boundary between the UI and
generated Power Platform code.

## Stack
- React 18 + TypeScript (strict)
- Power Apps Code Apps SDK (`@microsoft/power-apps`)
- Vite
- React Router
- Dataverse (via generated models/services)

---

## How to use this scaffold

Each developer takes their **own isolated copy** of this scaffold and works on a
single module independently. Copies do not share a codebase — there is no shared
`main`, no merging between developers.

### 1. Get your copy
Either unzip the provided `andalusia-codeapp.zip`, or clone and detach:
```bash
git clone <repo-url> my-module
cd my-module
rm -rf .git        # detach from the origin — your copy is now fully your own
```

### 2. Install dependencies
```bash
npm install
```

### 3. Connect to the Power Platform environment (one-time)
You need auth + access to the Andalusia environment before local data works:
```bash
pac auth create          # sign in with your Power Platform account
pac env select --environment <environment-id>
```
> Ask the team lead for the correct `environment-id` if you don't have it.

### 4. Initialize the code app (if not already initialized)
```bash
npx power-apps init
```
This creates `power.config.json` and the `.power/` folder locally.
(`.power/` and `node_modules/` are git-ignored — never commit them.)

### 5. Run locally
```bash
npm run dev
```
Open the **Local Play** URL (not the plain localhost URL) in the *same browser
profile* as your Power Platform tenant.

### 6. Add your Dataverse data source
```bash
npx power-apps add-data-source
```
This generates typed models/services under `src/generated/`.
**Never edit generated files by hand** — regenerate them via the CLI.

---

## Scripts
- `npm run dev` — start dev server
- `npm run build` — typecheck + production build
- `npm run typecheck` — TypeScript only
- `npm run lint` — ESLint

---

## Project layout
```
src/
├── app/          bootstrap, routing, providers, layouts
├── features/     business domains (one folder per BTM module)
├── core/         cross-cutting infra (auth, permissions, power-platform, logging, errors)
├── shared/       generic reusable UI + utilities
└── generated/    auto-generated Power Platform code (READ-ONLY)
```

## Read before contributing
- `ARCHITECTURE.md` — why the architecture is shaped this way
- `AGENTS.md` — the engineering contract (also governs any AI assistant)
- `CONTRIBUTING.md` — how to add features / datasources / components

## Generated code
`src/generated/` is treated as an external dependency and is **read-only**.
Regenerate it via the Power Apps CLI; never edit it by hand.

> The current `src/generated/` contents are **mock/stubbed** so the app runs
> out-of-the-box. Replace them with real PAC-generated output when connecting
> to Dataverse.
