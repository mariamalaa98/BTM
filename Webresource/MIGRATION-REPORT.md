# Web resource migration report — BTM (Business Transformation Manager)

Generated: 2026-12-17 (branch `remove-kpi-setup-and-pending-crs`) · Source: Power Apps Code App · Output: `Webresource/index.html` (431 KB, single file)

## Result
⚠️ **Ready to upload, with small limitations.** Every screen and every data operation was transferred. Nothing was stubbed. The only items to check are under "Behaviour differences": the Google font and running inside a model-driven app.

## How to upload
1. In the environment that holds the BTM data, open **Solutions → your BTM solution → New → More → Web resource**. Today that's `https://org319b4ea9.crm4.dynamics.com`, the same environment the Code App is pushed to.
2. Display name: `BTM`. Name: e.g. `<prefix>_/btm/index.html` (any name ending in `.html`).
3. Type: **Webpage (HTML)**. Upload `Webresource/index.html`. Save, then **Publish**.
4. Open it directly at `https://org319b4ea9.crm4.dynamics.com/WebResources/<name>`, or add it to a model-driven app's site map (Subarea → Web resource).

## Cross-environment calls
No cross-environment calls were found, so nothing was changed for this. The app reads and writes the environment that hosts it.

## What was converted
| Code App piece | In the web resource |
|---|---|
| `@microsoft/power-apps/data`: table reads/writes/deletes in `src/features/btm/dataverseHost.js` (`retrieveMultipleRecordsAsync`, `retrieveRecordAsync`, `createRecordAsync`, `updateRecordAsync`, `deleteRecordAsync`) | Dataverse Web API `/api/data/v9.2/…`, same environment, signed-in user's session. Paging via `@odata.nextLink` is kept. |
| `executeAsync({ dataverseRequest: { action: 'getEntityMetadata' } })`, used to discover primary keys, primary names, lookup navigation properties and numeric columns | `EntityDefinitions(LogicalName='…')` with `$expand=ManyToOneRelationships` or `$expand=Attributes` as requested. This is handled by a **BTM-specific shim**, `kit/shims/btm-power-apps-data.ts`, because the app passes entity *set* names and needs the relationships. The set-to-logical name mapping comes from `power.config.json`. |
| `uploadFileToRecord` / `downloadFileFromRecord` (Workflow BPMN file on `btm_workflow`) | Web API file column `PATCH …/<column>` and `GET …/<column>/$value` |
| `@microsoft/power-apps/app` `getContext()` (user name and email in the header) | `WhoAmI` + `systemusers` lookup (`fullname`, Entra object id, `domainname`) |
| Path aliases `@app`, `@features`, `@core`, `@shared`, `@generated` | Same aliases in `kit/vite.webresource.config.ts` |

## Could not transfer
Nothing. Every feature was transferred. The app uses only Dataverse tables: no Office 365 Users, SQL, SharePoint or other connectors.

## Behaviour differences to check
- **Security:** the web resource acts as the signed-in user, not through a connection. Every user needs a security role in the hosting environment with read/write on the BTM tables (KPIs, processes, driver bindings, org linkage, workflows, …) and read on departments, functions, sections, roles, regions, business units and users. It also needs read on table metadata, which standard roles include.
- **Google font:** `index.html` loads the *Urbanist* font from `fonts.googleapis.com`. If your environment's Content Security Policy blocks external stylesheets, the app falls back to the system font. Only the look changes.
- **Inside a model-driven app:** the page runs in an iframe. The app's navigation uses `#/…` addresses inside its own frame, so it works there. Browser back/forward then moves inside the frame.
- **Not tested against real Dataverse yet:** the smoke test used a mocked Web API. After upload, open the KPI Catalogue, Driver Bindings, Org Linkage and Processes once. Org Linkage relies most on metadata discovery (lookup navigation properties). Save one record in each to confirm.
- **Size:** 431 KB, well under the default 5 MB web resource limit.

## Files written
Everything is in one folder, `Webresource/`:
- `Webresource/index.html`: the web resource (upload this one file)
- `Webresource/MIGRATION-REPORT.md`: this report
- `Webresource/kit/`: build kit (shims + Vite config). Rebuild any time with `npm run build:webresource`.
  - `kit/shims/btm-power-apps-data.ts` is BTM-specific (metadata handling). Keep it when the kit is updated.

Outside the folder:
- `package.json`: added the `build:webresource` script and the `vite-plugin-singlefile` dev dependency.
- `.eslintrc.cjs`: added `Webresource` to `ignorePatterns`, so the kit's vendor shims don't fail `npm run lint`.

The app's own source (`src/`) was not changed. The Code App build (`npm run build` / `npm run push`) works as before.

## Checks run
- Web resource build: ok, one output file (`Webresource/index.html`, 431 KB, 121 KB gzipped)
- Code App build (`npm run build`): ok · lint: clean
- Smoke test (headless Chromium, mocked Dataverse, no sample rows):
  - rendered: yes. Navigation shows KPI Catalogue, Driver Bindings, Org Linkage and Processes (KPI Setup and Pending Change Requests are removed in this version)
  - console errors: 0
  - calls to other orgs: 0
  - external calls: 0
  - files referenced outside the single file: 0
