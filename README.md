# 🎬 GitHub Replay

> **Watch your repository's development history come alive** — a cinematic, animated visualization of a day's worth of GitHub activity.

GitHub Replay transforms pull requests, commits, reviews, and issues into a living simulation where contributors are actors moving through a shared workspace, picking up tasks, collaborating, and shipping code.

![GitHub Replay Demo](public/next.svg)

---

## ✨ What It Does

Enter any public GitHub repository and a date, and GitHub Replay will:

- **Fetch** all PRs, commits, reviews, and issues from that day via the GitHub API
- **Build a narrative** — turning raw events into a sequenced story (who worked on what, when reviews happened, when things merged)
- **Animate it** on a 2D stage — contributors walk around, pick up tasks, hand them to reviewers, and celebrate merges
- **Show a timeline** at the top so you can scrub through the day's events

It's part engineering tool, part art project.

---

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- npm (comes with Node)

### Installation

```bash
git clone https://github.com/YOUR_USERNAME/repo-replay.git
cd repo-replay
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🎮 How to Use

### GitHub Mode
1. Paste any GitHub repo URL (e.g. `https://github.com/facebook/react`) or `owner/repo` shorthand
2. Pick a date — days with a lot of PR activity look best
3. Click **Load & Prepare Data**
4. Hit **Start Visualization** and watch the day unfold

### Demo Mode
Click **View Demo** to run a pre-baked high-velocity scenario with multiple PRs, reviews, and merge events — no GitHub account needed.

---

## 🔑 GitHub API Rate Limits

The GitHub API allows **60 requests/hour** for unauthenticated users. For larger repos or repeated use, you'll hit this quickly.

**To increase limits to 5,000 req/hour:**

1. Go to [github.com/settings/tokens](https://github.com/settings/tokens)
2. Generate a new token — **no scopes needed** for public repos
3. Paste it into the **GitHub Token** field in the app

> Your token is stored only in your browser's `localStorage` — it never leaves your machine.

---

## 🏗️ Tech Stack

| Layer | Tech |
|---|---|
| Framework | [Next.js 16](https://nextjs.org/) (App Router) |
| UI | [React 19](https://react.dev/) + [Tailwind CSS v4](https://tailwindcss.com/) |
| Animation | [Framer Motion](https://www.framer.com/motion/) |
| 3D (future) | [React Three Fiber](https://r3f.docs.pmnd.rs/) + [Three.js](https://threejs.org/) |
| Data | GitHub REST API (no backend — runs entirely in the browser) |
| Language | TypeScript |

---

## 🗂️ Project Structure

```
repo-replay/
├── app/
│   ├── page.tsx          # Main UI: controls, loading, replay orchestration
│   ├── layout.tsx        # Root layout
│   └── globals.css       # Global styles & Tailwind config
├── components/
│   ├── Stage.tsx         # The animated 2D workspace
│   ├── Actor.tsx         # Individual contributor character
│   ├── Item.tsx          # PR / Issue card on the board
│   ├── Person.tsx        # Avatar rendering
│   ├── Timeline.tsx      # Scrubber bar at the top
│   ├── Inspector.tsx     # Click an actor/item to see details
│   ├── WorldMap.tsx      # Overview minimap
│   └── lib/
│       ├── engine.ts           # Pure state machine: applies events → state
│       ├── types.ts            # All shared TypeScript types
│       ├── events.ts           # Event definitions
│       ├── githubFetcher.ts    # GitHub API calls + 1hr localStorage cache
│       ├── githubNormalizer.ts # Raw API → internal ReplayEvent format
│       ├── githubIdentity.ts   # Resolve avatar URLs for contributors
│       ├── prNarrativeBuilder.ts # Sequences events into coherent stories
│       ├── runner.ts / runner-multi.ts / runner-time.ts  # Playback engines
│       ├── coordinates.ts      # Stage layout constants
│       └── demo-data.ts        # Hardcoded demo scenario
└── public/               # Static assets
```

---

## 🧠 How It Works (Architecture)

```
GitHub API
    │
    ▼
githubFetcher.ts      — fetch PRs, commits, reviews, issues for the day
    │
    ▼
githubNormalizer.ts   — normalize raw API data → ReplayEvent[]
    │
    ▼
prNarrativeBuilder.ts — group events into per-PR narratives, sequence them
    │
    ▼
engine.ts             — pure state machine, processEvent(state, event) → state
    │
    ▼
Stage / Actor / Item  — React components render the current EngineState
```

The engine is a **pure reducer** — given the current world state and an event, it returns the next world state. The playback loop just calls `processEvent` on a timer and pushes the new state into React.

---

## 🤝 Contributing

Contributions are very welcome! Here are some ideas:

- 🎨 Better character sprites / animations
- 📊 Analytics overlay (PR cycle time, review latency)
- 🌐 Support GitLab / Bitbucket APIs
- 📅 Multi-day replay ("replay the whole sprint")
- 🔊 Sound effects
- 📱 Mobile-friendly layout

### Development

```bash
npm run dev    # Start dev server with hot reload
npm run build  # Production build
npm run lint   # ESLint
```

### Submitting a PR

1. Fork the repo
2. Create a feature branch: `git checkout -b feat/my-cool-thing`
3. Make your changes and commit
4. Push and open a Pull Request against `main`

---

## 📄 License

MIT — do whatever you want with it. Attribution appreciated but not required.

---

## 🙏 Acknowledgements

- GitHub REST API for making all this data accessible
- [Framer Motion](https://www.framer.com/motion/) for the buttery animations
- [Next.js](https://nextjs.org/) for the zero-config setup
- The open source community for being endlessly inspiring

---

*Built with ☕ and a belief that code review should be as fun to watch as a heist movie.*
