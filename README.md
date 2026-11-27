# Airlock

A habitat layout studio for StarForge 2026 (Software track, SW-4: Habitat Layout Creator), by team Algorize.

You set the crew size, mission length and hull, then drag modules (sleep, exercise, hygiene, galley, work, medical, stowage) onto the deck. Airlock re-scores the layout on every move against NASA-based rules for volume, neighbour clashes, noise and escape routes, and offers a fix for each failure. Then the Mission Stress Test starts a fire or jams a hatch and shows which crew members reach an airlock.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173. Everything runs in the browser; no server or account is needed.

## What it does

- Mission brief: crew 1 to 8, mission length 1 to 1,200 days, three hulls (orbital module, lunar dome, Mars base)
- Editor: pointer drag from the cargo manifest onto a 0.5 m grid, resize, rotate, undo, auto-place
- Checks: net habitable volume per crew, zone minimums that scale with crew and days, clash pairs, a noise model with wall losses, and a two-route egress search with 1 m clearance
- Score: 0 to 100 across five categories, with a source for each rule and one-click fixes
- Stress test: fire and jammed-hatch drills with crew pathfinding, plus a 24-hour noise run across shifts
- Save revisions, compare up to three, import and export JSON

## Code map

| Path | What lives there |
|---|---|
| `src/model.ts` | Rules engine: requirements, evaluate, score, noise, egress, optimiser |
| `src/sim.ts` | Drill simulation and the 24-hour schedule |
| `src/store.ts` | Zustand store: mission, zones, history, drills, revisions |
| `src/Plan.tsx` | SVG deck plan, drag, overlays, drill rendering |
| `src/Landing.tsx`, `src/brand.tsx` | Story landing page, mission patch, airlock transition |

## Rule sources

- NASA HRP net habitable volume consensus (NTRS 20140016951): 25 m³ per person for long missions
- NASA-STD-3001 Volume 2
- NASA acoustics technical brief and ISS crew quarters data (NC-30 for sleep)
- Burke and Howard, Internal Layout of a Lunar Surface Habitat (NTRS 20220013669)

Thresholds below 180 days, adjacency weights and noise levels are our own design assumptions, and the app labels them that way.

## Stack

React 19, TypeScript, Vite, Zustand, GSAP 3.13, Motion.

## Team Algorize

Raghu Kavitha Nishanth R K (lead), Sukhee Sakthivel, Athithya S
