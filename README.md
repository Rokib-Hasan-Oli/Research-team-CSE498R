# 498R Team Web

A website for the **Real-Time Bangla License Plate Recognition** team (CSE/EEE/ETE 498R, NSU ECE), built from `498R_Team_Workbook.html`. It works on PC and on phones, and can be added to the phone home screen like an app.

## How the team works now

For **Weeks 1–4** every member does the **same research cycle every week**:

1. Choose the dataset together (vote on the Research board; the team leader marks the choice for the week).
2. Each member picks **2 papers** for the week (8 per week, 32 over 4 weeks). A paper can only be picked once in the whole project.
3. Read both papers and take notes.
4. Find the code.
5. Train the model on the chosen dataset.
6. Compare the results.

These are the **suggested tasks** in My Work. Everyone can also add **their own tasks** to any week. **Weeks 5–7 are "to be planned"**: the team leader gives them a title and adds team tasks in the app (My Work → *Edit week* and *Team task*), with no code change needed. The plan text lives in `shared/plan.js`.

| Page | Login? | What it does |
|---|---|---|
| **Home** | No | How the team works, this week's tasks with live team progress, the Research board summary, the 7-week road map, how we work (from the workbook), final checklist and faculty Q&A. |
| **My Work** | Yes | Your week: the goal, **Suggested for everyone** (plan + team tasks) and **My own tasks** (add, edit, delete, tick). Unfinished tasks from earlier weeks are **carried over** to the top. Live countdown, and tabs for **For you** (personal suggestions, including Research board reminders), **Tips**, **Follow**, **Maintain** and **Warnings**. Mark yourself **blocked** so the team can help. The team leader can **Edit week** and add **team tasks**. Between weeks it shows the **break screen**. |
| **Research board** | Read: no · Change: yes | Three tabs. **1 Selection:** the week at a glance (chosen or leading dataset, who voted, everyone's picks), the dataset vote (the leader marks the choice) and everyone's 2 papers. **2 All datasets:** every dataset with size, license notes, links and the weeks it was chosen. **3 All papers:** all 32 papers from the research plan plus the team's own, with paper and code links, the PDF location in the Papers folder, who picked it, filters and a one-tap "Pick". |
| **Progress** | No | Everyone's progress per week (suggested + own tasks): comparison bars with an "expected by now" marker, status, each member's tasks and papers, a 7-week heat map and recent activity. Share on WhatsApp. |
| **Weekly Chat** | Yes | **All weeks in one timeline**, with week chips to filter (W1–W7) and a "to W…" picker for new messages. **Attach files up to 15 MB** (images show inline). **Pin** important messages. History is capped at **120 MB**: the oldest unpinned messages are deleted automatically, pinned messages never are. If only pinned messages are left over the limit, the team leader is asked in the chat before anything pinned is deleted. Only the team leader can delete a pinned message (with a confirmation). **@mention** teammates (type `@`, or `@everyone`). Message types, replies, 👍, "Mark solved", filters, and a WhatsApp share button on every message. |
| **Account** | Yes | Change your password (2–10 characters) and your name (also from the ✎ in My Work). The team leader can reset a teammate's password: pick the teammate, keep or type a temporary password, and the app shows it (with a copy button) to send to them. Their old password stops working at once. |

### Daily summary pop-up

The first time a member opens the site each day (Bangladesh date), a short 3-step pop-up shows: **1 Today** (what the weekly rhythm says to do today and the next tasks), **2 This week** (tasks done, time left, dataset vote and paper picks), **3 Team** (new messages, mentions and teammates' progress). After *Skip* or *Open My Work* it stays away until the next day, on every device.

### How we work

Home has step-by-step guides: the weekly rhythm, how to read a paper (3 passes), how to take notes, how to find and run the code, how to train and compare fairly, the Tuesday update and the GitHub workflow. They live in `client/src/lib/guides.js`.

### Notifications and the week health bar

- **Unread count** on the Weekly Chat menu item (`@` when someone mentioned you), in the browser tab title, and on the app icon when installed.
- **Pop-up** in the corner for new messages while you are on another page (tap it to open the chat).
- **Phone / desktop notifications**, even when the site is closed (web push). Each member turns them on once per device: *Account → Chat notifications → Turn on*, or the prompt at the top of Weekly Chat. On iPhone, add the site to the Home Screen first and open it from there.
- **Health bar** in the sidebar: the week's time as a game-style bar that empties toward the deadline (green → amber → red, live seconds). Between weeks it "recharges" in blue until the next week opens. Phones show a thin version under the top bar.

Push needs two keys on the server (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`). Create them once with `npx web-push generate-vapid-keys`, put them in `server/.env` and in Vercel's Environment Variables, then redeploy. Without them everything else still works, and notifications only show while the site is open.

The original role-based workbook is still available read-only at `/plan/m1/1` (linked at the bottom of Home) as a source of ideas for later weeks.

Extra features: **Daily stand-up** button (the ＋ in the middle of the phone menu) posts a *Done / Next / Blocked* message and suggests the tasks you ticked today; unread-chat dot; light and dark theme; installable as an app (PWA).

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

**Vercel (free):** follow **[VERCEL_DEPLOY.md](VERCEL_DEPLOY.md)**. The project is ready for it: `vercel.json` builds the website and sends `/api/*` to the serverless function in `api/index.js`. Set `MONGODB_URI`, `JWT_SECRET`, `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in Vercel's Environment Variables.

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

## Updating the plan and the suggestions

- **Weekly plan (Weeks 1–4):** edit `shared/plan.js`. Keep step ids (`w1-s1` …) stable once people have ticked them.
- **Weeks 5–7:** no code needed. The team leader uses *Edit week* and *Team task* in My Work.
- **Suggested papers and datasets** come from `498R_Research_Plan.md`. After editing it, regenerate with:
  ```bash
  python scripts/make_research.py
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
