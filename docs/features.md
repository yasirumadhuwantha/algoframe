# Feature inventory

Status and dated evidence live only in [the progress record](progress.md). This inventory describes capabilities and acceptance boundaries; presence in source is not proof of browser behavior.

| ID | Capability | Acceptance boundary |
| --- | --- | --- |
| P01 | Singly linked list insertion traces | Ordered values, pointer splice, valid synchronized source lines and trace invariants |
| P02 | Doubly linked list insertion traces | Ordered values, bidirectional splice, trace invariants |
| P03 | Dynamic array insertion traces | In-place shifts and full-capacity reallocation preserve the inserted sequence and reported moves |
| P04 | Binary search tree insertion traces | Inserted value appears with tree coordinates and valid trace structure |
| P05 | Simulation API and visual playback | API invokes Python; structure selection, parameters, playback, phase/step controls, inspector, and code highlight agree |
| P06 | Themes, responsive UI, and keyboard controls | Existing visual conventions, larger readable text and header branding, title-case headings/short labels with sentence-case explanations, readable progress, shared pointer/disabled cursors, narrow/wide layouts, accessible controls, theme switching, and documented shortcuts work |
| P07 | Centralized theme palette | Current neutral/coral/cyan tokens cover surfaces, controls, diagrams, and code; matching dark tokens, readable text, visible focus, and narrow-screen wrapping |
| P08 | Python learning workspace | 37 operations across seven topics: arrays, singly/doubly linked lists, stacks, circular queues, BSTs, chained hash tables and graphs; explicit boundary errors |
| P09 | Synchronized side-by-side code | Actual operation line events, shared step cursor, source highlight and canvas state; desktop right-side panel and stacked mobile view |
| P10 | Concise complexity and optional analysis | Worst-case time and extra space first; expandable best/average time, structure storage, actual line-event counts and illustrative memory assumptions |
| P11 | Initialization and top playback | Automatic predefined examples with explicit empty/custom reset, shared sticky-header playback, compartmentalized linked nodes, responsive transitions and reduced-motion support |
| P12 | Circular wave theme transition and interactive visual effects | Dark expands from the theme button on entry and contracts into it on return to light; correct snapshot layering, pointer cursor, interrupted-transition cleanup, and reduced-motion/unsupported-browser fallback; active node states |
| P13 | Initialized structures and cumulative exploration | Automatic Python definition per lesson/load/refresh, restart examples/empty starts and guarded custom reset, editable custom setup, immediate results in Explore, cumulative values/edges/capacity/front state, inspection, and playback speed control |
| P14 | Canvas-first guided playground | Learn/Explore/Predict modes, automatic key-step playback, Python-line detail with shared cursor, optional code/variables/analysis, human captions, moving array copies, animated references/tree/graph focus, circular queue and stack transitions |
| P15 | Direct manipulation and prediction | Array editing/insertion gaps, linked/tree actions, graph endpoint selection with real edge editing, deterministic prediction questions with retry/explanation/reveal, keyboard access and reduced motion |
| P16 | Edge-case experiments and comparison | Two runnable scenarios per lesson, explicit replacement of example state, array/list front-insertion comparison using engine-reported element moves with honest complexity and timing boundaries |
| P17 | Simple glass workspace and navigation | Eight-lesson header/mobile navigation, keyboard-operated custom operation/speed dropdowns, normal always-visible Learning Tools section, icon-only Python toggle in the canvas title bar, smooth section/card lift and icon/arrow feedback, gradient/glass surfaces in both themes, readable diagrams, reduced motion and a real SVG favicon |
| P18 | Remembered preferences and clear icon controls | Theme and selected lesson survive refresh; early dark background, invalid/blocked-storage fallbacks, 28 px navigation / 24 px standalone icons, at least 44 px main control targets and a clearly bounded/selected Python button |
| P19 | Floating repository link | Bottom-right GitHub link to AlgoFrame, exact filled reference glyph, borderless red/brown/black glass gradient with blur and soft shadow, single-pass hover/focus shine and lift/zoom, keyboard label/access, protected new-tab navigation, safe-area positioning and reduced-motion support |
| P20 | Header labels and popup navigation | Every desktop destination shows its icon/name, with balanced spacing between brand/navbar/theme controls on wide headers and centered rows on compact desktops; mobile hamburger opens a body-level modal with backdrop, compact single-column icon rows, focus protection/return, scroll lock, close/Escape/backdrop/selection dismissal and short-screen scrolling; no selection stripes, sidebar or reserved gutter |
| P21 | Progressive content reveals | Gentle portfolio-inspired viewport fade/rise, once-only document-order batches with capped delay, new-content registration, immediate focus/tap visibility, reduced-motion/print bypass and visible fallback if observation or animation fails |
| W01 | Reusable development instructions | Concise root rules; separate project context; discoverable TDD, planning, UI, security/cleanup, and explicit-push skills; summary maintained |
| W02 | Aggregate quality gate | Existing scripts preserved; typecheck, existing lint, engine/workflow tests, and build run sequentially and propagate failure |
| W03 | Conversation-local backup | Only active conversation visible text; internal records excluded; ignored local output; identity, privacy, failure, and live snapshot verification |
| W04 | Dependency and cleanup review | Actual advisory result when resolvable; secrets/artifact review and uncertain-file decisions recorded without unsupported safety claims |
| R01 | Portable local startup | Normal locked installation, `npm run dev` serves frontend/API, built server resolves assets/Python correctly, and Windows start/clean commands work |
| R02 | Vercel Python deployment support | Vite frontend plus native Python health/simulation functions, shared engine with all eight lessons and four legacy generators, bounded/validated JSON requests and responses, pinned cloud runtime, documented settings and live probes; cloud deployment requires separate verification |
