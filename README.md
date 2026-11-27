<p align="center">
  <img src="docs/banner.png" alt="Airlock: design a habitat your crew can live in, and get out of" width="100%">
</p>

<p align="center">
  <a href="https://rknishanth152-lgtm.github.io/airlock-habitat-layout/"><img alt="Open the live demo" src="https://img.shields.io/badge/Live_demo-Open_Airlock-46a758?style=for-the-badge"></a>
  &nbsp;
  <a href="https://github.com/rknishanth152-lgtm/airlock-habitat-layout/blob/main/docs/Airlock_Algorize_SW4.pdf"><img alt="View the pitch deck PDF" src="https://img.shields.io/badge/Pitch_deck-View_PDF-d9b45a?style=for-the-badge"></a>
  &nbsp;
  <a href="https://github.com/rknishanth152-lgtm/airlock-habitat-layout/raw/main/docs/Airlock_Algorize_SW4.pptx"><img alt="Download the pitch deck PPTX" src="https://img.shields.io/badge/Pitch_deck-Download_PPTX-2456c7?style=for-the-badge"></a>
</p>

<p align="center">
  <a href="https://rknishanth152-lgtm.github.io/airlock-habitat-layout/"><b>Live demo</b></a>
  &nbsp;·&nbsp;
  <a href="#pitch-deck"><b>Pitch deck</b></a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
  &nbsp;·&nbsp;
  <a href="#how-the-checks-work">How the checks work</a>
  &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a>
  &nbsp;·&nbsp;
  <a href="#team-algorize">Team</a>
</p>

<p align="center">
  <img alt="StarForge 2026" src="https://img.shields.io/badge/StarForge_2026-SW--4_Habitat_Layout_Creator-13224a?style=flat-square">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=61dafb">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white">
  <img alt="GSAP" src="https://img.shields.io/badge/GSAP-3.13-0ae448?style=flat-square">
  <img alt="Runs offline" src="https://img.shields.io/badge/backend_for_the_demo-none-46a758?style=flat-square">
</p>

---

A space habitat has to keep a crew healthy for weeks or years, and every cubic metre costs launch mass. Most layout tools check whether the modules **fit**. Airlock also checks whether the people inside can **sleep, stay healthy, and get out when something goes wrong**.

You set the crew, the mission length and the hull, then drag modules onto the deck. Every move is re-scored against NASA-based rules for volume, neighbour clashes, noise and escape routes, with a fix for each failure. Then the **Mission Stress Test** starts a fire or jams a hatch and shows, crew member by crew member, who reaches an airlock.

<p align="center">
  <img src="docs/editor.jpg" alt="The Airlock editor: mission brief, cargo manifest, deck plan, score and issues" width="100%">
</p>

## Pitch deck

The Round 1 deck for StarForge 2026 covers the problem, the features mapped to the brief, the process flow, the full system design including the planned backend, the rule sources, the technology choices and the 24-hour build plan.

| Format | Link |
|---|---|
| PDF (opens in the browser) | [**View Airlock_Algorize_SW4.pdf**](https://github.com/rknishanth152-lgtm/airlock-habitat-layout/blob/main/docs/Airlock_Algorize_SW4.pdf) |
| PowerPoint (download) | [**Download Airlock_Algorize_SW4.pptx**](https://github.com/rknishanth152-lgtm/airlock-habitat-layout/raw/main/docs/Airlock_Algorize_SW4.pptx) |

## The problem in three numbers

| | |
|---|---|
| **25 m³** | NASA's minimum net habitable volume per person for long missions. A layout can fit every module and still fall below it. |
| **NC-30** | The noise level NASA recommends where the crew sleeps. ISS sleep stations averaged about NC-50. |
| **2 exits** | What every room should be able to reach. In a fire or a jammed hatch, one route is not enough. |

## A layout that passes on paper, and fails in a fire

The draft lunar dome below looks reasonable. Then the galley catches fire. Stowage blocks the east airlock, smoke closes the west one, and all four crew are trapped. One click of **Auto-fix** rearranges the deck; the same drill then ends with everyone out in 10.6 seconds.

<table>
  <tr>
    <td width="50%"><img src="docs/drill-trapped.jpg" alt="Fire drill on the draft layout: four crew trapped"></td>
    <td width="50%"><img src="docs/drill-clear.jpg" alt="Same fire drill after auto-fix: all crew reach an airlock"></td>
  </tr>
  <tr>
    <td align="center"><b>Draft:</b> score 45, 4 of 4 crew trapped</td>
    <td align="center"><b>After auto-fix:</b> score 100, 4 of 4 out in 10.6 s</td>
  </tr>
</table>

## What it does

**Mission brief.** Crew seats from 1 to 8, a mission timeline from 1 to 1,200 days, and three hulls: an orbital module, a lunar surface dome and a Mars surface habitat. The rule set changes as you move the sliders: exercise becomes mandatory after 14 days, medical after 30, and crews above four switch to staggered shifts.

**Deck editor.** Drag modules from the cargo manifest onto a 0.5 m grid. Resize, rotate, undo, or press `+` and Airlock finds the best free berth. Seven zone types: crew quarters, exercise, hygiene, galley, work, medical and stowage.

**Live checks.** Net volume per crew, zone sizes that scale with crew and days, four clash pairs, a noise model with distance and wall losses, and a search for two 1 m wide escape routes from every room. Each failure is drawn on the plan where it happens.

**Score with fixes.** A 0 to 100 score across five categories. Every issue explains itself, cites the source behind the rule, and offers a one-click fix. Auto-fix repairs a whole layout in about 0.13 s.

**Mission Stress Test.** Start a fire in any room or jam a hatch. Crew leave their daytime posts and run for the nearest usable exit; anyone without a route is flagged. A 24-hour run shows the hours when exercise or the galley is loud enough to wake someone asleep.

**Revisions and compare.** Save versions of a layout, compare up to three on a radar chart and a side-by-side table, and move layouts between machines as JSON.

<table>
  <tr>
    <td width="50%"><img src="docs/noise-map.jpg" alt="Noise map overlay with ripples from loud zones"></td>
    <td width="50%"><img src="docs/compare.jpg" alt="Compare view with radar chart and side-by-side table"></td>
  </tr>
  <tr>
    <td align="center">Noise map: loud zones and the quiet quarters they reach</td>
    <td align="center">Compare: two revisions of the same habitat</td>
  </tr>
</table>

## How the checks work

Where NASA gives a number, Airlock uses it. Where it does not, the rule is ours and the app says so under **Why this rule**.

| Check | Rule in Airlock | Changes with | Basis |
|---|---|---|---|
| Habitable volume | Net volume per crew of at least 10, 15, 20 or 25 m³ for missions up to 14, 60, 180 and beyond 180 days | Mission length | NASA HRP consensus sets 25 m³; shorter tiers are our assumption |
| Zone sizes | Sleep 2.5 m² per crew, galley 2 + 1.2 m² per crew, work 1.5 m² per crew, stowage from crew-days | Crew and days | Team rule, informed by NASA-STD-3001 Vol. 2 |
| Required zones | Exercise after 14 days, medical after 30, a larger medical bay after 180 | Mission length | Team rule |
| Neighbours | Fail: gym beside sleep, hygiene beside galley. Warn: gym beside galley or medical | Layout | Burke and Howard, lunar habitat internal layout (2022) |
| Noise | At most 40 dBA in crew quarters (about NC-30). Sources fall off with distance and walls | Crews above 4 add shifts | NASA acoustics brief, ISS sleep station data |
| Escape routes | Every room reaches two hatches on a path at least 1 m wide, within 12 m; hatches kept clear | Layout | Team design rule |

The score weights volume and egress at 25% each, acoustics and adjacency at 20% each, and fit at 10%.

## Architecture

The whole rules engine is plain TypeScript with no UI code in it, so the browser can re-score a layout on every drag, and the same package can run on a server later.

```mermaid
flowchart LR
  subgraph Client["Browser (React 19, works offline)"]
    UI["Deck editor, manifest,<br/>score rail, stress test, compare"]
    Store["Zustand store<br/>mission, zones, undo, drills"]
    Engine["Rules engine<br/>requirements, evaluate, score,<br/>noise, egress, optimise, drills"]
    Local["localStorage revisions<br/>JSON import / export"]
  end
  subgraph Later["Planned backend (finale)"]
    API["Fastify API + Supabase Auth"]
    Rules["Rules service<br/>versioned NASA rule packs"]
    Workers["BullMQ simulation workers"]
    DB[("PostgreSQL<br/>layouts, revisions, results")]
  end
  UI -->|drag| Store --> Engine -->|score and fixes, under 1 ms| UI
  Store --> Local
  Store -. save revision .-> API --> Rules --> DB
  API -. heavy drills .-> Workers --> DB
```

**What happens on every drag**

1. A pointer drag moves a zone on the deck.
2. The store records the change and keeps the previous layout for undo.
3. `evaluate()` runs the five rule families against the current mission.
4. `score()` weights the results and attaches a fix to each failure.
5. The plan, the issue rail and the cargo manifest re-render.
6. Saving writes a revision to localStorage, or to a JSON file.

**Planned for the 24-hour finale:** a Fastify API that imports the same engine package, so the server re-checks every saved revision with the exact rules the browser used. Revisions and rule packs live in PostgreSQL, long drills run on BullMQ workers, and results come back to the team over WebSocket.

## Run it locally

You need Node.js 20 or newer.

```bash
git clone https://github.com/rknishanth152-lgtm/airlock-habitat-layout.git
cd airlock-habitat-layout
npm install
npm run dev
```

Open http://localhost:5173. No account, API key or server is needed.

To try the full story quickly: choose **Lunar dome** on the entrance page, press **Cycle the airlock**, then press **Sound the alarm** in the stress test panel. Afterwards press **Auto-fix all** and run the drill again.

```bash
npm run build     # production build in dist/
npm run preview   # serve the build locally
```

## Project structure

| Path | What lives there |
|---|---|
| `src/model.ts` | Rules engine: hull shapes, requirements, `evaluate`, `score`, noise model, egress search, optimiser |
| `src/sim.ts` | Fire and jammed-hatch drills, crew pathfinding, the 24-hour schedule |
| `src/store.ts` | Zustand store: mission, zones, history, drills, revisions, CAPCOM log |
| `src/Plan.tsx` | SVG deck plan, dragging, overlays, drill rendering, conflict seams |
| `src/Sidebar.tsx` | Mission brief, crew seats, mission timeline, vessels, cargo manifest |
| `src/Rail.tsx`, `src/vignettes.tsx` | Score dial, issues with fixes, the small scene drawn for each failure |
| `src/Stress.tsx` | Incident picker, evacuation board, 24-hour noise timeline |
| `src/Landing.tsx`, `src/brand.tsx` | Story landing page, mission patch, airlock-cycle transition |

## Roadmap

- [x] Deck editor with three hulls and seven zone types
- [x] Rules engine that scales with crew size and mission length
- [x] Score, one-click fixes and auto-fix
- [x] Fire and jammed-hatch drills, 24-hour noise run
- [x] Revisions, compare, JSON import and export
- [ ] Fastify API, Supabase Auth and PostgreSQL revisions
- [ ] Server-side re-validation with versioned rule packs
- [ ] Simulation workers for long drills and large hulls
- [ ] Live co-editing, PDF design-review report, glTF and IFC export
- [ ] Multi-deck habitats and custom hull sizes

## Sources

1. NASA Human Research Program. Minimum acceptable net habitable volume for long-duration exploration missions. NTRS 20140016951.
2. Simon, M., Whitmire, A., Otto, C. Habitable Volume Workshop summary. NTRS 20110023287.
3. NASA-STD-3001 Volume 2, Rev A. Crew health and performance.
4. NASA Office of the Chief Health and Medical Officer. Acoustics technical brief (2023).
5. ISS acoustics and crew quarters noise measurements. NTRS 20170011521.
6. Burke, C., Howard, R. Internal layout of a lunar surface habitat. ASCEND 2022, NTRS 20220013669.

Built with React 19, TypeScript, Vite, Zustand, GSAP 3.13 and Motion. Fonts: Archivo and Martian Mono.

## Team Algorize

Built for **StarForge 2026** at BMSIT&M, Software track, problem statement **SW-4: Habitat Layout Creator**.

- Raghu Kavitha Nishanth R K
- Sukhee Sakthivel
- Athithya S
