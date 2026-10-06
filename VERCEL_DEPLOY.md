# Put the website online with Vercel (beginner guide)

On Vercel the React website is served as static files, and the API runs as a serverless function (`api/index.js`). Everything is already configured in `vercel.json`. You only need GitHub, Vercel and your MongoDB Atlas connection string.

Time needed: about 15 minutes. Cost: free (Vercel **Hobby** plan).

---

## Before you start

1. **MongoDB Atlas works on your PC.** Follow [MONGODB_SETUP.md](MONGODB_SETUP.md) first. When `npm run dev` prints `Connected to MongoDB`, you're ready.
2. **Atlas → Security → Network Access** has **`0.0.0.0/0` (Allow access from anywhere)**. Vercel's servers change IP addresses, so a single IP is not enough.
3. **Password check.** If your Atlas password has any of these characters, they must be encoded inside the connection string:

   | Character | Write it as |
   |---|---|
   | `:` | `%3A` |
   | `@` | `%40` |
   | `/` | `%2F` |
   | `?` | `%3F` |
   | `#` | `%23` |
   | `%` | `%25` |

   Only change the password part (between `username:` and `@`). Or simply make a new password with letters and numbers only (Atlas → Database Access → Edit → Edit Password).
4. A **GitHub** account (https://github.com/signup).

## Step 1 — Put the project on GitHub

1. On GitHub click **New repository**. Name: `research-team-web`. Choose **Private**. Don't add a README. Click **Create repository**.
2. Open a terminal in the `Research team web` folder and run these one by one (replace `YOUR-USERNAME`):
   ```bash
   git init
   ```
   ```bash
   git add .
   ```
   ```bash
   git commit -m "First version of the team website"
   ```
   ```bash
   git branch -M main
   ```
   ```bash
   git remote add origin https://github.com/YOUR-USERNAME/research-team-web.git
   ```
   ```bash
   git push -u origin main
   ```
3. Open the repository on GitHub and check that **`server/.env` is not there**. It's listed in `.gitignore` so your passwords stay on your PC.

## Step 2 — Create the Vercel project

1. Go to https://vercel.com/signup and **Continue with GitHub**. Pick the **Hobby** (free) plan.
2. Click **Add New… → Project**, find `research-team-web` and click **Import**.
3. On the setup screen:
   - **Framework Preset:** `Other`
   - **Root Directory:** `./` (if you pushed the whole `D:\498R` folder instead, choose `Research team web`)
   - **Build and Output Settings:** leave as they are (`vercel.json` sets them).
4. Open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `MONGODB_URI` | your full Atlas connection string (with the password encoded, see above) |
   | `JWT_SECRET` | a long random text. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `DB_NAME` | `research_team_web` (optional, this is the default) |
   | `LEADER_ID` | `m1` or the team leader's login ID (optional) |
| `VAPID_PUBLIC_KEY` | push key for chat notifications: copy it from `server/.env` |
| `VAPID_PRIVATE_KEY` | push key for chat notifications: copy it from `server/.env` (keep it secret) |
   | `DEFAULT_PASSWORD` | first-login password, 2–10 characters (optional) |

   Paste values without quotes and without spaces at the ends.
5. Click **Deploy** and wait 1–2 minutes.

## Step 3 — Check that it works

1. Open `https://YOUR-PROJECT.vercel.app/api/health`. You should see:
   ```json
   {"ok":true,"db":"mongodb"}
   ```
2. Open `https://YOUR-PROJECT.vercel.app`, log in, tick a step, and post a chat message.
3. In Atlas → **Browse Collections** → `research_team_web`, you'll see `users`, `progress` and `messages`.

If something is wrong, `/api/health` shows a message such as `Server setup problem: MONGODB_URI is not set…`. More detail is in Vercel → your project → **Logs**.

## Step 4 — Share it with the team

- Send the `…vercel.app` link in your WhatsApp group.
- On phones: Chrome menu ⋮ → **Add to Home screen**, or Safari Share → **Add to Home Screen**. It opens like an app.
- Optional: your own domain in Vercel → Settings → **Domains**.

---

## Updating the site later

Every `git push` to `main` deploys automatically:
```bash
git add .
```
```bash
git commit -m "Describe the change"
```
```bash
git push
```

If you change an **environment variable** in Vercel, it only takes effect after a redeploy: Vercel → **Deployments** → ⋯ on the latest one → **Redeploy**.

## Troubleshooting

| What you see | What to do |
|---|---|
| `Server setup problem: JWT_SECRET is not set` | Add `JWT_SECRET` in Settings → Environment Variables, then Redeploy. |
| `Server setup problem: MONGODB_URI is not set` | Add `MONGODB_URI`, then Redeploy. |
| `Could not connect to MongoDB: … unescaped characters` | Your password has `:` `@` `/` etc. Encode them (table above) or make a letters-and-numbers password. |
| `Could not connect to MongoDB: … timed out` / `IP … not whitelisted` | Atlas Network Access must include `0.0.0.0/0`. |
| `bad auth : authentication failed` | Wrong database username/password in the string. |
| The page works but the first click after a while is slow | Normal on the free plan: the API "wakes up" and reconnects to Atlas (1–3 seconds). |
| Build failed | Open the failed deployment → **Build Logs**. Make sure you didn't change the Build/Output settings and that `package-lock.json` was pushed. |

## Good to know

- Data lives in MongoDB Atlas. The local `server/data/db.json` file is never used on Vercel.
- The site checks for new chat messages every 4 seconds and for progress every 20 seconds, and only while the tab is open and visible. For a 4-person team that is well inside the free plan. You can watch it in Vercel → **Usage**.
- `npm run dev` on your PC keeps working exactly as before.
- Alternative without GitHub: install the Vercel CLI (`npm i -g vercel`), run `vercel` in the project folder, add the variables with `vercel env add MONGODB_URI` (and the others), then publish with `vercel --prod`.
