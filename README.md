# DarijaGo

A modern, mobile-first AI translation web app for **Moroccan Darija**, **Modern Standard Arabic**, **French**, and **English** — styled in a clean Moroccan emerald-and-white theme with full dark mode and trilingual UI (`EN`, `FR`, `AR` with RTL).

## Features

- **Smart Moroccan Darija Translation** — natural everyday Darija in both **Arabic script** and **Arabizi (Latin script)**, plus pronunciation guides, tone variants (`Natural`, `Casual`, `Polite`), and cultural tips.
- **Automatic Language Detection** — distinguishes Moroccan Darija (Arabic script & Arabizi) from Modern Standard Arabic, French, and English.
- **Secure Backend Proxy** — API keys live strictly in server environment variables and are never sent to the browser. Includes Helmet security headers, CORS restrictions, rate limiting, and input validation.
- **Multi-Provider AI Support + Built-In Local Engine** — supports **Google Gemini**, **OpenAI**, **Groq**, and **Anthropic Claude** on the backend. When no API key is configured, the built-in server-side Moroccan Darija engine keeps the app working immediately.
- **Voice Input & Text-to-Speech** — microphone dictation (Web Speech API) and spoken audio playback with normal (`1x`) and slow learner (`0.75x`) speed toggles.
- **Copy, Share, History & Favorites** — one-tap copy, native Web Share (with WhatsApp & copy fallback sheet), searchable local history, and starred favorites.
- **Curated Moroccan Phrasebook** — 32 everyday expressions across 6 categories with instant listen, copy, and open-in-translator actions.
- **Trilingual Interface & Themes** — instant `EN` / `FR` / `AR` (RTL) interface switching, light & dark modes, and iPhone/Android PWA support.

## Quick Start

```bash
npm install
cp .env.example .env
npm start
```

Open `http://localhost:3000`.

## Enabling Live AI Translation

Add any one of these keys to `.env` (server-side only — never committed to git or exposed in frontend code):

```env
GEMINI_API_KEY=...
# or
OPENAI_API_KEY=...
# or
GROQ_API_KEY=...
# or
ANTHROPIC_API_KEY=...
```

Restart the server with `npm start`. The status badge in the app header will switch from **Local** to the connected AI provider automatically.

## Testing

```bash
npm test
```

## Project Structure

```
darijago/
├── server/
│   ├── index.js                 # Secure Express API server & static hosting
│   ├── config.js                # Safe .env loader & provider resolution
│   ├── services/
│   │   ├── aiTranslator.js      # Gemini / OpenAI / Groq / Anthropic adapters
│   │   └── localEngine.js       # Auto-detection & built-in Darija engine
│   ├── data/
│   │   ├── darijaDictionary.js  # Curated Moroccan Darija phrase & word bank
│   │   └── phrasebook.js        # 6-category Moroccan phrasebook
│   └── tests/api.test.js        # Unit & HTTP integration tests
├── public/
│   ├── index.html               # Mobile-first semantic HTML5 app shell
│   ├── manifest.json            # PWA manifest
│   ├── sw.js                    # Offline shell service worker
│   ├── css/styles.css           # Emerald & white design system (Light/Dark/RTL)
│   ├── js/                      # Modular app, i18n, speech, storage, icons
│   └── assets/                  # SVG brand mark & PWA/iOS icons
└── .env.example
```
