# Button Injector — Production-Grade Modular Extension

A production-level browser extension using a modular architecture pattern for easy maintenance and future extensibility.

## Project Structure

```
/Users/nikeshkumar/Documents/hackathon/
├── src/
│   ├── index.js              (Entry point for bundling)
│   ├── background.js         (Background service worker)
│   ├── ui/
│   │   ├── styles.js         (Design tokens and CSS rules)
│   │   ├── UIButton.js       (Button component)
│   │   └── UIManager.js      (Central UI orchestrator)
│   ├── core/
│   │   └── handlers.js       (Business logic handlers)
│   └── llm/
│       └── LocalLanguageModel.js (Prompt API wrapper)
├── dist/                     (Build output, generated)
│   └── content_script.js     (Bundled script for browser)
├── manifest.json             (Extension manifest)
├── package.json              (Build configuration)
└── README.md                 (This file)
```

## Architecture

- **src/ui/** — UI components (buttons, styles, manager)
- **src/core/** — Business logic and event handlers
- **src/llm/** — Language model integration (Prompt API wrapper)
- **src/index.js** — Entry point that bundles all modules
- **src/background.js** — Service worker for installation hooks
- **dist/content_script.js** — Generated bundled script (do not edit)

## Build & Setup

Install dependencies:

```bash
cd /Users/nikeshkumar/Documents/hackathon
npm install
```

Build the extension (esbuild bundles src/index.js into dist/content_script.js):

```bash
npm run build
```

Watch for changes during development:

```bash
npm run build:watch
```

## How to Load in Browser

1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable "Developer mode" (toggle in top-right).
3. Click "Load unpacked" and select: `/Users/nikeshkumar/Documents/hackathon`.
4. On supported platforms (ChatGPT, Gemini), a Minify button is injected near the chat input. No global buttons are injected at the top of `<body>`.