# 498R Team Web

A website for the **Real-Time Bangla License Plate Recognition** team (CSE/EEE/ETE 498R, NSU ECE), built from `498R_Team_Workbook.html`. It works on PC and on phones, and can be added to the phone home screen like an app.

| Page | Login? | What it does |
|---|---|---|
| **Home** | No | Everything in the workbook: 7-week road map, roles, "7 weeks at a glance", every week's full plan (goal, steps, code, papers, errors, tips, warnings), hand-offs, how we work, final checklist, faculty Q&A. |
| **My Work** | Yes | Only *your* tasks for the week. Tick steps as you finish them. Steps you missed in earlier weeks are **carried over** to the top of the current week. Live countdown, plus tabs for **For you** (personal suggestions), **Tips**, **Follow** (what to do today), **Maintain** (good habits) and **Warnings**. **Team connections** lists who you must give something to, who you're waiting for, and shared tasks, with a one-tap "Message @name". Mark yourself **blocked** so the team can help. Between weeks it shows the **break screen** instead (see below). |
| **Progress** | No | How every teammate is doing: comparison bars with an "expected by now" marker, status (On track / Behind / Blocked / Done), each person's ticked steps, a 7-week heat map and recent activity. Share a summary on WhatsApp. |
| **Weekly Chat** | Yes | **All weeks in one timeline**, with week chips to filter (W1–W7) and a "to W…" picker for new messages. **Attach files up to 15 MB** (images show inline). **Pin** important messages. History is capped at **200 MB**: the oldest unpinned messages are deleted automatically, pinned messages never are. If only pinned messages are left over the limit, the team leader is asked in the chat before anything pinned is deleted. Only the team leader can delete a pinned message (with a confirmation). **@mention** teammates (type `@`, or `@everyone`); mentions are highlighted, show an @ badge in the menu and appear in My Work. Message types (Need help, Update, Stand-up, Resource), replies, 👍, "Mark solved", "Mentions me" and "Open questions" filters, and a WhatsApp share button on every message. |
| **Account** | Yes | Change your password (2–10 characters) and your name (also from the ✎ in My Work). The team leader can reset a teammate's password. |

Extra features: **Daily stand-up** button (the ＋ in the middle of the phone menu) posts a *Done / Next / Blocked* message and suggests the steps you ticked today; unread-chat dot; light and dark theme; installable as an app (PWA).

### Week schedule (Bangladesh time)

Each week **closes Monday 12:00 PM** (12, 19, 26 Oct, 2, 9, 16, 23 Nov 2026). The next **24 hours are a break**: My Work shows a countdown to the next week and a checklist (weekly report, slide, faculty update, GitHub, team sync, read next week). The next week **opens Tuesday 12:00 PM** (Week 2: 13 Oct 12:00 PM → 19 Oct 12:00 PM, and so on). Week 1 runs 5 Oct 12:00 PM → 12 Oct 12:00 PM. Edit `shared/weeks.js` to change the dates.

To preview another moment while developing, open any page with `?now=2026-10-12T15:00:00%2B06:00` (break) or `?now=2026-10-14T10:00:00%2B06:00` (Week 2); `?now=off` goes back. This only works in `npm run dev`.

---

## 1. Run it on your PC

Needs [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. To try it on your phone, connect it to the same Wi-Fi and open the "Network" address that Vite prints (for example `http://192.168.0.40:5173`).

Until you add a MongoDB connection string, data is saved in `server/data/db.json` so you can test everything.

### Logins

The server creates four accounts the first time it starts. The login IDs and the first-login password are in [`server/src/members.js`](server/src/members.js) (you can override the password with `DEFAULT_PASSWORD` in `server/.env`). Everyone sees a reminder to set their own password after logging in.

To use real names or different IDs, edit `MEMBERS` in that file **before the first start** (or let each member change their name on the Account page).

## 2. Connect MongoDB Atlas

Follow the step-by-step beginner guide: **[MONGODB_SETUP.md](MONGODB_SETUP.md)**. In short: create a free cluster, a database user and a Network Access rule, then put the connection string in `server/.env` as `MONGODB_URI` and restart. The log should say `Connected to MongoDB`.

## 3. Put it online

**Vercel (free):** follow **[VERCEL_DEPLOY.md](VERCEL_DEPLOY.md)**. The project is ready for it: `vercel.json` builds the website and sends `/api/*` to the serverless function in `api/index.js`. Set `MONGODB_URI` and `JWT_SECRET` in Vercel's Environment Variables.

**Any Node host** (Render, Railway, a VPS): one web service is enough, because the server also hosts the built website.

| Setting | Value |
|---|---|
| Build command | `npm install && npm run build` |
| Start command | `npm start` |
| Environment | `MONGODB_URI`, `JWT_SECRET`, optionally `LEADER_ID`, `DEFAULT_PASSWORD`, `NODE_ENV=production` |

## Useful commands

```bash
npm run dev                      # website + API for development
npm run build                    # build the website into client/dist
npm start                        # production server (API + built website)
npm run reset-password -- m2     # reset one member's password to the first-login password
```

## Updating the workbook content

The site reads `shared/workbook.json`, which is generated from `../498R_Team_Workbook.html`. After editing the workbook, regenerate it with Python 3:

```bash
python scripts/parse_workbook.py ../498R_Team_Workbook.html shared/workbook.json
```

Tick IDs (like `m1-w2-s3`) come from the workbook, so keep step order stable once the team has started ticking.

## Project layout

```
client/          React (Vite) website
  src/pages/     Home, MyWork, Progress, Chat, Account, Login, PlanWeek
  src/components Layout (sidebar + phone menu), week blocks, stand-up sheet
api/index.js     Vercel serverless entry (wraps the Express app)
server/          Express API
  src/app.js     the Express app (shared by the Node server and Vercel)
  src/routes/    login, password, progress, chat
  src/db/        MongoDB store + local file store (same methods)
  src/members.js team accounts
shared/          workbook.json (content) and weeks.js (deadlines)
scripts/dev.mjs  starts API + website together
```
