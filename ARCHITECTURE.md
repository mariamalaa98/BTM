# Architecture

## Why this architecture

The single most important decision in this project:

**The UI must never know that data comes from Dataverse directly.**

Every read/write flows through a fixed chain, and the direction is one-way:

```
Page
 ↓
Hook
 ↓
Application Service
 ↓
Infrastructure Adapter
 ↓
Generated Service
 ↓
Power Platform SDK
 ↓
Dataverse
```

Architecture here exists to **protect us from change**, not to create work.
The only abstraction we insist on from day one is:

```
Generated Code
      ↑
   Adapter / Application Service
      ↑
        UI
```

That single boundary lets us change the implementation later without touching the UI.

## Layers

```
┌──────────────────────────────────────────────────────────────┐
│                       APP / UI LAYER                         │
│  Pages • Layouts • Components • Shared UI                    │
└─────────────────────────────┬────────────────────────────────┘
                              ▼
┌──────────────────────────────────────────────────────────────┐
│                        HOOKS LAYER                           │
│  State • UI Logic • Effects • Data Fetching • Reusable Logic │
└─────────────────────────────┬────────────────────────────────┘
                              ▼
┌──────────────────────────────────────────────────────────────┐
│                   APPLICATION SERVICES                       │
│  Use Cases • Validation • Mapping • Business Orchestration  │
└─────────────────────────────┬────────────────────────────────┘
                              ▼
┌──────────────────────────────────────────────────────────────┐
│                  INFRASTRUCTURE ADAPTERS                     │
│  Generated-Service Wrappers • Error Handling • Logging      │
└─────────────────────────────┬────────────────────────────────┘
                              ▼
┌──────────────────────────────────────────────────────────────┐
│                POWER PLATFORM / CODE APP SDK                 │
│       @microsoft/power-apps • Connectors • Client APIs       │
└─────────────────────────────┬────────────────────────────────┘
                              ▼
┌──────────────────────────────────────────────────────────────┐
│                         DATAVERSE                            │
│ Tables • Relationships • Security • Plugins • Business Rules│
└──────────────────────────────────────────────────────────────┘
```

## Feature-based, not layer-based

With dozens of screens, top-level `services/`, `components/`, `hooks/` folders
become chaos. Instead, each business domain is isolated:

```
features/
  offers/
    pages/ components/ hooks/ services/ types/ mappers/
  collection/
  cash-flow/
  claims/
```

## Generated ≠ Application code

`/generated` is treated as an **external dependency**. It is read-only.
Application services wrap generated services so that use cases like
`getPendingOffers()`, `approveOffer()`, `searchOffers()` live in our code —
not in generated CRUD.

## core vs shared

- **core/** — cross-cutting infrastructure (auth, permissions, power-platform, logging, errors, config).
- **shared/** — generic reusable UI + utilities. Must not depend on any business feature.

Rule: don't put something in `shared/` just because you don't know where it goes.
If `OfferStatusBadge` belongs to Offers, it lives in `features/offers/components`.

## Alignment with Microsoft Code Apps

This matches Microsoft's own model: generated models/services and the Power Apps
client library are part of the base infrastructure; the host handles runtime,
auth, and loading; and adding a Dataverse datasource auto-generates the
models/services via the Power Apps CLI.
