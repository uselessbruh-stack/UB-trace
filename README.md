# UB-Trace

**An interactive mathematical graphing workspace that turns equations into animated plots.**

UB-Trace is a browser-based graphing application built with React and TypeScript. Enter mathematical expressions, plot them on an interactive coordinate plane, and control how each curve is drawn. Equations, display settings, and graph state can be revisited through local history or shared using a URL.

## Features

- **Equation editor** — enter mathematical expressions in the graphing workspace.
- **Unified equation parsing** — parse supported input formats and equation metadata.
- **Animated plotting** — watch curves render progressively, with controls to play, pause, and restart animations.
- **Graph customization** — adjust plot speed, line thickness, visibility, and equation color.
- **Interactive graph controls** — work with the graph viewport and coordinate system.
- **Math keyboard** — use an on-screen keyboard for mathematical input.
- **History** — save plotted equations locally and restore previous entries.
- **Shareable graphs** — generate a URL that encodes the equations and viewport settings so a graph can be reopened by another user.
- **Multiple equations** — manage and plot multiple expressions in the same workspace.

## Technology stack

- React 18
- TypeScript
- Vite
- mathjs
- HTML Canvas-based graph rendering

## Getting started

### Prerequisites

- Node.js (an active LTS release is recommended)
- npm

### Installation

```bash
git clone https://github.com/uselessbruh-stack/UB-trace.git
cd UB-trace
npm install
```

### Run locally

Start the development server:

```bash
npm run dev
```

Open the local URL printed by Vite.

### Production build

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## How to use

1. Open the equation editor.
2. Enter an expression using the supported mathematical syntax.
3. Plot the expression to add it to the graph.
4. Adjust its appearance and animation speed in the controls.
5. Use the playback controls to pause, resume, or restart the drawing animation.
6. Restore a previous expression from history, or copy a share link to reopen the current graph elsewhere.

The parser defines the supported input syntax. Refer to the implementation in `src/parser/equationParser.ts` for the current grammar and input handling.

## Project structure

```text
src/
├── components/
│   ├── EquationEditor/
│   ├── GraphCanvas/
│   ├── GraphControls/
│   ├── ControlPanel/
│   ├── HistoryPanel/
│   ├── MathKeyboard/
│   └── Header/
├── graph/
│   ├── animation.ts
│   ├── coordinateSystem.ts
│   └── renderer.ts
├── parser/
│   ├── equationParser.ts
│   ├── metadataParser.ts
│   └── unicodeNormalizer.ts
├── state/
├── types/
└── utils/
    ├── sharing
    └── storage
```

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and build the production application |
| `npm run preview` | Preview the production build |

## Notes

- Equation support is determined by the parser and graphing implementation; not every mathematical notation is necessarily supported.
- History is stored locally in the browser.
- Share links contain graph state. Anyone with a link may be able to view the encoded equations and viewport settings, so avoid putting private information in them.

## License

No license is specified in this repository. Unless a license is added, the source is not automatically granted permission for reuse or redistribution.
