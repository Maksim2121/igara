# Project memory

## Product intent & audience

- Browser-based incremental/strategy game with persistent save state (remote database + local browser copy).
- Core loop: buildings produce resources over time; production is computed from building type/level data.

## Brand personality & voice

- Not yet established.

## Visual design & UX direction

- Game UI includes a top bar showing resource production; blank-page crash there took down the whole app.
- Resilience pattern preferred: missing data must degrade gracefully, never crash the render.

## Decisions, constraints & rationale

- Framework: Vite + React.
- Decision: all loaded saves (database and local browser copy) pass through a sanitization step before use.
  - Rationale: local saves previously skipped validation; a stale save with a building type removed from current game definitions crashed the production lookup (undefined level data).
- Decision: unknown/obsolete building entries in saves are skipped (removed) rather than crashing; production and build-time lookups handle missing data with fallbacks.
  - Trade-off: players lose obsolete building entries from old versions, but existing progress is otherwise preserved.

## Open questions & assumptions

- Assume save schema may drift between game versions; sanitization should fill missing fields with defaults.
- No authoritative `.bolt/prompt` yet; branding, audience details, and visual direction remain undefined.