# Project memory

## Product intent & audience

- Browser-based incremental/strategy game (post-apocalyptic base-builder, State of Survival–like daytime wasteland style) with persistent save state (remote database + local browser copy).
- Core loop: buildings produce resources over time; production computed from building type/level data.
- Two scenes: player base (Citadel + Resource fields) and a global wasteland map (player base, infected lairs, resource points) with dispatch-party window (attack/scout/gather).

## Brand personality & voice

- Not yet established.

## Visual design & UX direction

- 3D scenes (Three.js): bright daylight look — warm DirectionalLight with PCFSoftShadowMap, HemisphereLight sky/ground, `THREE.FogExp2` horizon haze, light sky background (no black void).
- Citadel: detailed multi-part post-apocalyptic buildings inside perimeter walls (towers/gate); wasteland map is a large seamless terrain with scorched earth, grass patches, roads, sparse props, wrecked cars.
- Building discovery pattern changed (latest): no floating HTML name labels and no foundation pads with "+". On start only «Командный бункер» (Ур. 1) stands inside the walls; a bottom-screen «Строить» button opens a build menu of 8 buildings (Военный штаб, Складской комплекс, Торговый терминал, Радарная вышка, Казармы, Автозавод, Дипломатический центр, Лаборатория «Рубеж») with cost/build time; choosing one places it on a free slot and starts construction. Clicking an existing building still opens info/upgrade window. Resource fields allow building mining structures the same way.
- HUD layering rule: containers over the 3D canvas must be `pointer-events-none`; `pointer-events-auto` only on interactive controls.
- Camera UX: free pan (mouse + touch) and zoom (wheel + pinch) across the full map; click vs. drag disambiguated by <5px mouse movement threshold; raycasting is recursive (`intersectObjects(buildings, true)`).
- Global map: no per-frame camera reset in the render loop — camera stays where the user drags it; return-to-base only via the «Моя база» button; current camera X:Y coordinates shown at the top of the map.
- Resilience: missing data must degrade gracefully in UI, never crash the render (blank-page crash in top-bar resource display previously took down the app).

## Decisions, constraints & rationale

- Framework: Vite + React.
- Decision: all loaded saves (database and local browser copy) pass through a sanitization step before use.
  - Rationale: a stale save referencing a removed building type crashed production lookup (undefined level data).
- Decision: unknown/obsolete building entries in saves are skipped rather than crashing; lookups handle missing data with fallbacks. Trade-off: players lose obsolete entries, other progress preserved.
- Decision: keep resource, save/DB, and top HUD logic untouched when changing scene files — those systems are considered stable (reconfirmed in latest Citadel/map rework).
- Decision: discovery via build button instead of HTML markers/raycast redundancy — markers and foundation pads were removed as visual clutter.

## Open questions & assumptions

- Assume save schema may drift between game versions; sanitization should fill missing fields with defaults.
- No authoritative `.bolt/prompt` yet; branding and audience details remain undefined.
- Placement rule for the 8 new buildings on free slots needs validation against save schema (new building types in existing saves).
- Verify performance of shadows and free dragging on larger scenes; confirm intended playable map bounds vs. the 100×100-tile design goal.
- Terrain details (roads with markings, texture variety) may need iteration.