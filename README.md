# UnstableAI

An unofficial, consequence-free AI-interface parody full of runaway thread dogs, quantum model buttons, falling updates, celestial projects, fictional profile chaos, and Plugipedia. The website never launches Goblin Battle by itself; once you open the battle, wave one auto-starts after a random 3–10 second setup window.

The new local arcade adds:

- Brain Scoop, where a thread's letters fall down and must be scooped back into an AI brain.
- Button Therapy and Specificity Court, because opening a thread should never simply open a thread.
- Four distinct Project Lab anomalies with exactly zero deliverables.
- A 100-wave goblin tower-defense campaign with auto-waves enabled by default, ten chapters, lane walls, ten defenses, safe intermission auto-merging and auto-upgrading, Sam's first-ten-wave build memos, four clickable first-name-only fictional parody heroes with dialogue and Last Stands, and a packetized 1,000-goblin finale that still restores everything afterward.
- A session-only Chaos Passport whose badges disappear when the tab closes.

For the quickest start, open `index.html` directly in a modern browser.

Or serve this directory with any basic static server, for example:

```powershell
python -m http.server 8080 --directory codex-whimsy
```

Then open the local address printed by the server. No dependencies, accounts, operating-system access, or real product functionality are involved.

## Netlify deployment

This repository is deployment-ready. For a dedicated Netlify project, use:

- Production branch: `main`
- Base directory: leave blank
- Build command: leave blank
- Publish directory: `.`

Netlify serves `index.html` directly; there is no build step. A manual release should contain only `index.html`, `styles.css`, `games.css`, `app.js`, `thread-arcade.js`, `project-lab.js`, `goblin-campaign.js`, `goblin-siege.js`, `unstable-ai-social-card.png`, and `_headers`. The client contains no telemetry, analytics, browser storage, service workers, third-party scripts, authentication, or app-initiated requests to APIs or third parties. Netlify necessarily serves the static files and may process ordinary access and security logs. The `connect-src 'none'` policy blocks script-initiated Fetch, XHR, WebSocket, and EventSource connections.

Local `.env` and `.env.*` files are excluded by this project’s `.gitignore`; the tracked `.env.example` contains only an empty placeholder. `.netlifyignore` also excludes credentials, repository metadata, and Netlify’s local `.netlify/` state from deploy uploads. Do not drag-and-drop the local working folder, because it intentionally contains local-only files.

The Profile account switcher is fictional parody. It never generates or stores a real password and never accesses any real person’s account, inbox, messages, or data.

## License

UnstableAI is open source under the [MIT License](LICENSE). UnstableAI is an unofficial parody and is not affiliated with or endorsed by OpenAI.
