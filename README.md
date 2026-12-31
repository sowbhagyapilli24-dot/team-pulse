# Team Pulse — Team Availability Tracker

A live team availability dashboard where every team member can set their status (**Available**, **Busy**, or **Away**) with a short note, and every open screen updates in real time through Server-Sent Events (SSE) backed by persistent JSON database storage.

**Built for:** Workora Full Stack Development, Task 5 (Team Availability Tracker)

## Project Links

- **Live Demo:** [https://ais-pre-myqn6eeu6ppzarluiw7c3p-816883722213.asia-northeast1.run.app](https://ais-pre-myqn6eeu6ppzarluiw7c3p-816883722213.asia-northeast1.run.app)
- **GitHub Repository:** [https://github.com/sowbhagyapilli24-dot/team-pulse](https://github.com/sowbhagyapilli24-dot/team-pulse)
- **Deploy to Render:** [Create the free Render service](https://render.com/deploy?repo=https://github.com/sowbhagyapilli24-dot/team-pulse)

## Features

- Toggle your status between **Available**, **Busy**, and **Away** with an optional note (up to 80 characters)
- Real-time synchronization across every open browser tab via Server-Sent Events (`GET /api/events`)
- Automatic SSE reconnection and state catch-up after a dropped connection
- Live summary counts by status and team availability breakdown
- Interactive filtering by status, team, and text search, plus Grid and List view layouts
- Accessible status badges combining explicit text labels, icons, and color indicators
- Atomic file-based database persistence (`data/members.json`), seeded automatically from `data/members.seed.json`

## Start it on your computer

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Run `npm run dev` and open `http://localhost:3000`.
4. To reset all statuses back to the seed data, stop the server and run `npm run reset`.

## Database Schema

Each team member record stored in `data/members.json` has the following structure:

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Unique identifier slug (e.g., `aditi-rao`) |
| `name` | `string` | Full display name |
| `role` | `string` | Job title |
| `team` | `string` | Team name (`Design`, `Engineering`, `Support`, `Marketing`) |
| `status` | `'available' \| 'busy' \| 'away'` | Current availability state |
| `note` | `string` | Optional status note (whitespace-normalized, max 80 chars) |
| `updatedAt` | `string` | ISO 8601 timestamp of the last update |

## API Endpoints

| Method | Address | Description |
| --- | --- | --- |
| `GET` | `/api/members?status=&team=` | Returns the team sorted A to Z, optionally filtered. Responds `400` JSON for unknown values. |
| `PATCH` | `/api/members/:id/status` | Updates `{ status, note }`. Validates status and 80-char limit. Responds `200`, `400`, or `404` JSON and broadcasts `event: status`. |
| `GET` | `/api/summary` | Returns `{ total, available, busy, away, teams: [{ team, available, total }] }`. |
| `GET` | `/api/events` | Server-Sent Events stream emitting named `event: status` updates with the changed member JSON. |

All errors are returned as JSON: `{ "error": "what went wrong" }`.

## Verification

Run the automated API & live-stream check suite against the running server:

```bash
npm run check
```

Or test a deployed instance:

```bash
node check-api.mjs https://ais-pre-myqn6eeu6ppzarluiw7c3p-816883722213.asia-northeast1.run.app
```

## Production Build

```bash
npm run build
NODE_ENV=production npm start
```

## Deploy to Render

The root `render.yaml` configures a free Node web service. Use the Deploy to Render link above and approve the `team-pulse` web service. Free instances use ephemeral storage, so status changes saved to `data/members.json` may be reset after a restart or redeploy.
