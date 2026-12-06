# RushHour Sim

[![CI](https://github.com/cezarnovaes/hora-do-pico/actions/workflows/ci.yml/badge.svg)](https://github.com/cezarnovaes/hora-do-pico/actions/workflows/ci.yml)

**Discrete-Event Queue Simulator** — an interactive, zero-framework web application for modeling multi-stage service operations, pinpointing rush-hour bottlenecks, and A/B-testing staffing or queue-policy changes against the exact same order stream.

When orders back up during the lunch rush, does adding one more person at the register or at the prep station actually move the needle? Configure a shift, pin a baseline, and measure the exact impact on wait times, P90 turnaround, peak queue length, and on-time delivery rate.

**Live Demo:** [horadopico.seusiteup.com.br](https://horadopico.seusiteup.com.br) *(also accessible via [rushhour.seusiteup.com.br](https://rushhour.seusiteup.com.br))*

![Station Coffee Shop dashboard at minute 38 of a simulated shift](docs/imagens/simulacao.png)

[Scenario comparison](docs/imagens/comparacao.png) · [Mobile interface](docs/imagens/celular.png)

## Features

- **Live operation playback.** Play, pause, adjust speed (1×–8×), or scrub the shift timeline second-by-second to watch queues form and workers stay busy across each stage.
- **Customizable multi-stage workflows.** Start from built-in presets (*Station Coffee Shop*, *Plaza Food Truck*, *Campus Canteen*) or customize demand, arrival profiles, random seed, delivery target, queue discipline, staffing, service times, and stage ordering (drag-and-drop or keyboard).
- **Paired baseline comparison.** Pin any shift as a baseline, tweak staffing or workflow stages, and inspect exact deltas across average turnaround, P90, peak queue, target compliance, and overtime — complete with an overlaid queue-length timeline chart.
- **CSV telemetry export.** Download a spreadsheet-safe CSV with one row per order-stage visit (arrival, enter, start, end, wait duration in seconds, and target status).
- **Accessible & responsive.** Built with semantic HTML, keyboard navigation, ARIA live announcements, zero horizontal overflow down to 320px viewports, and automated WCAG AA checks via axe-core.

## Try a Change in Two Minutes

1. Open **Station Coffee Shop**. Start playback or scrub the timeline to **38:00** to see a 9-order queue backing up at **Prep**.
2. Switch to **Compare** and click **Pin current scenario**.
3. Return to **Simulation**, increase **Prep** from 2 to 3 workers, and click **Apply changes**.
4. Open **Compare** to inspect the paired delta table and overlaid queue chart. Both runs process the exact same 37 orders.

| Metric | 2 workers at Prep | 3 workers at Prep |
| --- | ---: | ---: |
| Average turnaround (arrival to completion) | 7m 46s | 4m 54s |
| P90 turnaround | 14m 31s | 8m 06s |
| Peak simultaneous queue | 9 | 6 |
| Orders delivered within 10 min | 25/37 (67.6%) | 37/37 (100%) |

## How the Deterministic Simulation Works

- **Arrivals.** For every second before shift closing, the engine samples potential arrivals using a seeded PRNG (`mulberry32`) weighted by the chosen arrival profile (*Concentrated rush*, *Steady flow*, or *Two waves*). Orders per hour sets the expected rate while the seed ensures bit-for-bit reproducibility.
- **Service & queue discipline.** Every order traverses all configured stages in sequence. Each worker handles one order at a time. Service duration scales with order size (1–3) plus a deterministic per-order/per-stage variation hash. Queues dispatch by **FIFO** or **Shortest orders first** (ties break by stage entry order; active service is never preempted).
- **Discrete-event engine.** Rather than stepping through empty ticks, the engine jumps directly to the next arrival or service completion. For simultaneous events at the same timestamp, completions resolve and route downstream before new arrivals enqueue and idle workers start the next tasks. The shift runs until every accepted order finishes.
- **Paired comparison.** Deltas are calculated only when the arrival window, delivery target, and exact arrival sequence (timestamps and sizes) match. Changing worker counts preserves each order's exact service time at existing stages.
- **Metrics.** Average turnaround spans all orders in the shift. **P90** uses the value at index `ceil(0.90 × n)` of sorted turnaround times. **Peak queue** tracks the maximum simultaneous orders waiting across all stages. **Utilization** divides total busy worker-seconds by total available worker-seconds over the full shift.

*Note: The simulator models synthetic arrivals, linear stage routes, and fixed shift staffing. To extrapolate to a real-world venue, calibrate arrival rates and service-time distributions against empirical measurements.*

## Architecture

RushHour Sim runs 100% client-side with zero runtime UI frameworks—just modular ES JavaScript, HTML5 Canvas, CSS, and Vite for static bundling. Configuration state and pinned baselines persist locally in `localStorage`.

```mermaid
flowchart LR
  A["Shift config & seed"] --> B["Discrete-event engine"]
  B --> C["Timeline playback & stage queues"]
  B --> D["KPIs & paired comparison"]
  B --> E["CSV export"]
```

- [`src/simulation.js`](src/simulation.js) — Pure, DOM-free discrete-event simulation engine (runs identically in browsers and Node.js).
- [`src/scenarios.js`](src/scenarios.js) — Built-in demo presets, bounds definitions, and schema validation.
- [`src/app.js`](src/app.js), [`src/views.js`](src/views.js), and [`src/chart.js`](src/chart.js) — State orchestration, view rendering, keyboard/drag-and-drop editor, and HTML5 Canvas queue charts.
- [`src/export.js`](src/export.js) — Formula-safe RFC 4180 CSV serializer and download helper.
- [`src/storage.js`](src/storage.js) — Fault-tolerant `localStorage` persistence.

## Local Development

Requires **Node.js 24+** and `npm`.

```sh
git clone https://github.com/cezarnovaes/hora-do-pico.git
cd hora-do-pico
npm ci
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173).

## Tests & Build

```sh
npm test                                    # Unit tests (Node built-in test runner)
npm run build                               # Production bundle to dist/
npx playwright install chromium firefox     # Install E2E browsers (add --with-deps on Linux)
npm run test:e2e                            # End-to-end & axe WCAG AA suite
```

[GitHub Actions](.github/workflows/ci.yml) runs the unit tests, production build, and Playwright + axe-core E2E suite across Chromium and Firefox on every push and pull request.

After building, run `npm run preview` to inspect the production bundle locally or `npm run screenshots` to regenerate the documentation screenshots.
