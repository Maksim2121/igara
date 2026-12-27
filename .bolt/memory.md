# Project memory

## Product intent & audience

- Browser-based incremental/strategy game (post-apocalyptic base-builder, State of Survival–like daytime wasteland style) with persistent save state (remote database + local browser copy).
- Core loop: buildings produce resources over time; production computed from building type/level data.
- Two scenes: player base (Citadel + Resource fields, ~9 building types) and a global wasteland map (player base, infected lairs, resource points) with dispatch-party window (attack/scout/gather).

## Brand personality & voice

- Not yet established.

## Visual design & UX direction

- 3D scenes (Three.js): bright daylight look — warm DirectionalLight with PCFSoftShadowMap, HemisphereLight sky/ground, `THREE.FogExp2` horizon haze, light sky background (no black void).
- Wasteland map: large seamless terrain with scorched earth, grass patches, dirt/asphalt roads, sparse props; base scene has detailed multi-part post-apocalyptic buildings (roofs, windows, antennas, barrels, sandbags, trees, wrecked cars, perimeter walls with towers/gate).
- HUD layering rule: containers over the 3D canvas must be `pointer-events-none`; `pointer-events-auto` only on interactive controls (buttons, panels).
- Interaction patterns: HTML label markers ("Командный бункер Ур.1") projected above 3D buildings, clickable to open build/upgrade/function windows (recruit, exchange, research); empty build slots shown as foundation pads with "+" sign opening the build menu.
- Camera UX: free pan (drag in XZ plane, mouse + touch) across the full map and zoom (wheel + pinch); click vs. drag disambiguated by <5px mouse movement threshold; raycasting is recursive (`intersectObjects(buildings, true)`).
- Resilience: missing data must degrade gracefully in UI, never crash the render (blank-page crash in top-bar resource display previously took down the app).

## Decisions, constraints & rationale

- Framework: Vite + React.
- Decision: all loaded saves (database and local browser copy) pass through a sanitization step before use.
  - Rationale: local saves previously skipped validation; a stale save referencing a removed building type crashed production lookup (undefined level data).
- Decision: unknown/obsolete building entries in saves are skipped (removed) rather than crashing; production and build-time lookups handle missing data with fallbacks.
  - Trade-off: players lose obsolete building entries from old versions, but existing progress is otherwise preserved.
- Decision: keep resource and save systems untouched when changing 3D interaction, camera, or rendering — those systems are considered stable.
- Decision: dual building selection (recursive raycaster + HTML markers) as redundancy — HTML markers guarantee discoverability even if raycast misses.

## Open questions & assumptions

- Assume save schema may drift between game versions; sanitization should fill missing fields with defaults.
- No authoritative `.bolt/prompt` yet; branding, audience details, and visual direction remain undefined.
- Global map bounds: current drag limits (±65 units) cover the declared map with headroom; confirm intended playable area size vs. the 100×100-tile design goal.
- Terrain details (roads with markings, texture variety) may need iteration; verify performance of shadows on larger scenes.