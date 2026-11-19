# Contributing

## Adding a new feature
1. Create `features/<name>/` with: `pages/ components/ hooks/ services/ types/ mappers/`.
2. Reuse existing shared components/hooks before creating new ones.
3. Add the route in `src/app/routes.tsx`.
4. Keep the feature isolated — no `Feature A → Feature B` imports.

## Adding a new Dataverse datasource
1. Use the Power Apps CLI to add the datasource — this generates models/services under `src/generated/`.
2. **Never** edit generated files by hand.
3. Create an application service/adapter under the relevant feature.
4. Add a mapper if the Dataverse model should not leak upward.

## Adding a shared component
- Only if it is truly generic and feature-agnostic.
- Must not import from any `features/*`.

## Dependency direction (enforced)
```
UI → Hooks → Application Services → Adapters → Generated / SDK → Dataverse
```
Never reverse it.

## Definition of Done
- `npm run typecheck` passes
- `npm run lint` passes
- No generated files modified
- No unrelated refactors
- Errors handled via the shared mechanism
