# AlgoFrame

An interactive data structures and algorithms learning lab, adapted from a third-semester DSA course and implemented in Python. Step through data changes on the canvas while the executed Python line highlights alongside it.

## Run locally

Requirements: Node.js 22.12+ (or 20.19+) and Python 3.11+. Check `python3 --version` for the server and `python --version` for tests.

For dependency updates and release validation, use Node.js 22 with npm 10, matching CI. Verify a clean `npm ci` on Linux after lockfile changes; a successful Windows install with a newer npm does not establish cloud compatibility. Keep required peers in the lockfile, including peers of optional platform packages.

```sh
npm ci
npm run dev
```

Open **http://localhost:3000**. No API key or separate backend command is needed. Stop with `Ctrl+C`. After changing server/Python API integration, restart `npm run dev`; Vite refreshes frontend changes automatically.

On Windows, new VS Code terminals use Command Prompt through workspace settings. An existing PowerShell terminal that blocks `npm.ps1` can use `npm.cmd` instead of `npm`, without changing execution policy.

For a local production run, use `npm run build` then `npm start`. Keep `python_engine/` alongside `dist/`: the built server still executes Python modules. `npm run clean` removes generated build output.

## Deploy to Vercel

The Vite frontend and native Python functions deploy in one project. Vercel provisions Python automatically: `.python-version` selects Python 3.12, and `api/health.py` / `api/simulate.py` expose `/api/health` / `/api/simulate`. The engine needs no third-party Python packages or API key. The local Express server and its commands remain available.

After publishing these files to your repository, import it in Vercel with these settings (also specified in `vercel.json`):

| Setting | Value |
| --- | --- |
| Framework Preset | Vite |
| Root Directory | Repository root (`./`) |
| Install Command | `npm ci` |
| Build Command | `npx vite build` |
| Output Directory | `dist` |
| Production Branch | `master` |
| Environment Variables | None required |

Remove conflicting dashboard overrides, then deploy the commit containing the Python handlers. A redeploy of an older commit will not add them. Vercel builds only the frontend; native Python functions call `python_engine` directly, without running Express or looking for a `python3` executable from Node. No catch-all rewrite is needed for the current single-page/hash navigation, so API routes retain their function responses.

Check the deployed `/api/health` for `{"ok":true,"engine":"python3"}`. Then open `/api/simulate?structure=stack&operation=push&values=&insertValue=7` and confirm `metadata.final_values` is `[7]`; also run **Try This Example** in the website. Health imports the engine but does not generate a simulation, so both checks matter. Inspect deployment build logs for build failures and function runtime logs for API failures.

Python functions accept at most 100 KiB of JSON input and return at most 4 MiB of trace JSON; Vercel's configured function duration is 10 seconds. Engine learning traces retain the existing 24-value / 48-edge / 800-frame limits. Invalid requests return JSON errors. Local Express retains its existing 5-second subprocess timeout and 8 MiB output limit. Development/static files are excluded from Python bundles; `.vercelignore` also excludes private local state from CLI uploads.

Run `python -m unittest discover -s tests -p test_vercel_api.py` for local HTTP contracts and `npm run check` for the full local gate. These do not establish that a cloud deployment succeeded. See Vercel's [Python function documentation](https://vercel.com/docs/functions/runtimes/python/api-directory) and [runtime version configuration](https://vercel.com/docs/functions/runtimes/python/python-version).

## Learning workspace

- Seven topics: the six course topics (arrays, linked lists, stacks, circular queues, trees, hash tables) plus Graphs. Singly and doubly linked lists are separate lessons within week 2.
- Choose a structure from the labeled desktop header navigation or open the hamburger popup on smaller screens. Every desktop destination shows its icon and full name; navigation uses a separate centered header row when needed. The mobile popup has a blurred backdrop, compact single-column icon rows and a close button. It keeps focus inside, locks background scrolling and closes on selection, Escape or backdrop click. Left/Right and Home/End move navigation focus; mobile Up/Down move to adjacent destinations. The workspace uses the available width without a sidebar. Thirty-seven operations use a styled dropdown with arrow-key navigation, typeahead, Enter and Escape. Each lesson opens with its populated canvas ready to use. Open **Operations** for actions, **Start Empty** or **Reset** for custom setup; select the lesson again to reload its predefined example; then insert/delete, search/access, push/pop/peek, enqueue/dequeue, inorder, graph editing, BFS and DFS.
- **Learn** automatically animates key changes with short explanations. The **Learn / Learning Tools** button opens a panel with **Explore**, **Predict**, step detail, speed, experiments, comparison and complexity. Explore shows immediate results; Predict pauses for a question, retries and an explanation. Key steps and individual Python lines stay synchronized.
- Edit array cells, choose insertion gaps, act on linked/tree nodes, or select two graph vertices to connect/disconnect them. Two experiments per lesson explore growth, collisions, wraparound, unbalanced trees, and other edge cases. Experiments replace the current example. Compare real array/list front-insertion traces and their element moves.
- Editable small inputs, full/empty/index errors, actual Python operation execution, post-line visualization snapshots, local variables, and final results.
- For arrays and linked lists, choose Insert or Delete, then use the separate Position selector for Start, End or Index. Only indexed choices require a numeric position; endpoints follow the current values automatically. Arrays also support first/last/indexed access. Other structures use names such as Push to Top, Dequeue from Front and Search by Key.
- Use the canvas camera controls for **Fit to View**, zoom and reset. Drag the background with a mouse, pan/pinch on touch screens, or focus the canvas and use arrow keys. The camera does not change the current step or data. The canvas uses the diagram's full height, with Live State floating over its corner; scrolling remains available with scrollbar tracks hidden.
- **Preview** in Operations highlights the proposed target without changing the structure. Cancel it or choose Run to execute. Invalid fields show their errors beside the input, with the current valid index range. On phones, Operations opens as a bottom sheet.
- **Undo / Redo** beside Operations restore successful structural changes in this tab. A new change after Undo replaces the redo branch; switching lessons or refreshing starts a fresh history. These controls pause while an operation is playing or a prediction is pending.
- **Share Example** creates a link that restores the exact example and your selected operation. Use Copy Link or select the link manually if clipboard access is unavailable. Example values are included in the URL; no external sharing service is used.
- The canvas leads the workspace; toggle optional Python with the code icon at the right of the visualization's title bar. Source appears beside the canvas on desktop or below on phones. Custom inputs, variables, memory, and analysis expand on demand. Linked nodes show separate value and pointer compartments. Compact playback, slider and replay sit inside the canvas header; keyboard shortcuts are arrows, Space, R and C when focus is outside controls. Animations honor reduced-motion preferences.
- Complexity starts with worst-case time and extra space; expand **How This Is Calculated** for the remaining costs and trace details. Memory addresses and byte sizes are illustrative, not CPython allocation/timing measurements.
- Gradient accents and translucent glass surfaces support light/dark themes, with a matching SVG favicon. Sections/cards lift smoothly within stable hover boundaries; icons scale and experiment arrows glide. Hover travel is limited to fine pointers and respects reduced motion. The canvas keeps a solid surface for clear diagrams.
- Larger text, readable diagram annotations and Python code, and a more prominent header logo/name make the workspace easier to scan. Navigation and controls wrap responsively while long diagrams and source scroll locally.
- Theme and the selected structure are remembered in this browser across refreshes; the mobile menu starts closed. A restored structure starts at setup. If local storage is blocked or contains invalid settings, the workspace still works with safe defaults.

Each run begins from the supplied values. The fixed Python examples can be copied, but arbitrary submitted code is not executed. See [the course map](docs/course-map.md) for lecture references, modeling assumptions, operation coverage, and advanced topics that remain extensions. The source PDFs are not bundled or published.

## Development workflow

- `npm test`: Python engine, workflow-helper/native Python API HTTP tests, and TypeScript workspace-helper tests.
- `npm run test:workspace`: focused input-validation, bounded-history and share-link boundary tests.
- `npm run check`: typecheck, existing compiler-based lint, tests, build, and real development/production HTTP smoke tests.
- `npm run test:smoke`: HTTP smoke tests after building.
- `npm run test:browser`: sequential playground, all-topic, initialization, cumulative-state, native slider/code, and theme regressions using Node 22+ and an installed Edge/Chromium/Chrome browser. Set `BROWSER_EXECUTABLE` for a nonstandard path. This optional check starts/stops its own servers and uses isolated temporary profiles; it does not install a browser.
- `npm run test:browser:visual`: capture responsive browser screenshots into ignored `.local/ui-review/` for visual inspection.
- `npm audit`: dependency advisory review using `package-lock.json`.
- `npm run chat:backup`: optional manual conversation snapshot; read [backup limits](docs/chat-backup.md) first.

Read [project context](docs/project-context.md), [workflow summary](docs/workflow-summary.md), [features](docs/features.md), and the single [progress record](docs/progress.md). Agent instructions start in [AGENTS.md](AGENTS.md), with reusable workflows in `.agents/skills/`.

Source repository: [yasirumadhuwantha/algoframe](https://github.com/yasirumadhuwantha/algoframe). Git publication requires an explicit push instruction; ordinary local development does not imply deployment or pushing.

## Launch checks and operations

- Quick Start & Feedback (the question-mark button) explains the three-step workflow and camera gestures, and links to GitHub issues. It opens only when requested. Got It remembers dismissal; camera hints can be dismissed independently. Live State can collapse into a small chip and remembers that choice across lessons and refreshes.
- Simulation failures show a friendly message and Retry when recoverable. Retry uses the failed request, preserves the current diagram until success, and honors server cooldowns. Requests time out after 15 seconds; lesson changes cancel obsolete requests. Comparison uses the same request boundary.
- `npm run test:browser` automatically discovers all `tests/browser/*.test.mjs` files, including zoom, code-scroll, captions and launch regressions. `npm run test:release` checks the production build on Chromium, Firefox, WebKit, Android emulation and iPhone emulation. Install engines with `npx playwright install chromium firefox webkit` (CI uses `--with-deps`), then run `npm run check:release` for the complete sequential gate. Physical iOS/Android and assistive-technology testing still need actual devices/users.
- `.github/workflows/quality.yml` runs that gate on pushes, pull requests and manual dispatch, with bounded time and retained failure traces/screenshots. Make **Release checks / release** a required GitHub branch/deployment check in the remote dashboards. This repository file alone does not block Vercel's independent automatic deployment; that setting requires project access.
- Production-only diagnostics send at most ten named numeric measurements per batch to `/api/telemetry`: supported LCP/INP/CLS, simulation duration/failures and client error counts. Payloads contain no inputs, shared URLs, code, messages, stack traces or identifiers. Diagnostic requests omit cookies and referrer URLs; no tracking cookies are created. Do Not Track and Help's diagnostic opt-out are respected, including session opt-out when storage is blocked. Optional Python and comparison UI are loaded on demand; metrics load separately. Unsupported browser metrics are omitted.
- Express and native Python handlers log structured `simulation` status/duration and accepted `client_metric` measurements to runtime logs. Inspect non-200 statuses, repeated `simulation_failed` or `client_error`, `rate_limit_unavailable`, and slow simulation durations. Core Web Vitals need representative production observations; local timings are not a field percentile or a performance certification.
- Both APIs limit simulations to 120 requests per minute per client and four concurrent simulations per instance; diagnostics allow 30 batches per minute. Memory is bounded to 4,096 active client/scope keys. Defaults are **per-instance protection**, not a global Vercel quota. Native Python trusts forwarded identity only on Vercel; Express ignores untrusted forwarded headers. Reverse-proxy Node deployments need an explicit trusted-proxy setup before relying on per-client limits.
- For shared limits, set the three server-only Redis variables shown in `.env.example` in Vercel. The atomic Redis window stores HMAC client keys, never raw IP addresses or input values. A configured shared limiter fails closed with a retryable 503 if unavailable. Do not expose those variables through frontend environment prefixes. Distributed limits are not active until configured; Vercel Firewall/usage alerts can add platform protection.
- Run `npm run probe -- https://algoframe.yasiru.dev/` for bounded health and real definition checks across all eight lessons. It exits nonzero on failure and can be invoked by an external uptime monitor. Alert routing and retention live in the hosting/monitoring account; no remote monitor is silently created.
- Canonical/search metadata describes all supported structures. `public/social-preview.png` is the 1200 x 630 export of the theme-matched SVG source; `robots.txt` and the sitemap reference only the canonical homepage. Shared example query data is not included in metadata.
