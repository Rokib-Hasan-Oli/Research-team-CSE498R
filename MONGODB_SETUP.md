# Connect the website to MongoDB Atlas (beginner guide)

Time needed: about 15 minutes. Cost: free (Atlas "M0 Free" cluster, 512 MB is far more than this team needs).

Until you do this, the site saves everything in `server/data/db.json` on your PC. That file is **not** copied to Atlas, so the team starts fresh once Atlas is connected.

> Atlas changes its menus from time to time. If a button name below looks a little different, pick the closest one.

---

## Step 1 — Create an Atlas account

1. Open https://www.mongodb.com/cloud/atlas/register
2. Sign up (Google sign-in is fine).
3. If it asks a few questions about your project, any answers are OK (e.g. "Learning", "JavaScript").

## Step 2 — Create a free cluster (the database server)

1. Click **Create** (or **Build a Database**).
2. Choose **M0 / Free**.
3. Provider: **AWS**. Region: the closest one to Bangladesh, e.g. **Mumbai (ap-south-1)** or **Singapore (ap-southeast-1)**.
4. Name: `team498r` (any name works).
5. Click **Create Deployment**. It takes 1–3 minutes.

## Step 3 — Create a database user (the website logs in with this)

Atlas usually shows a **Connect / Security quickstart** box right after creating the cluster. If not, go to **Security → Database Access → Add New Database User**.

1. Authentication: **Password**.
2. Username: `team498r_app`
3. Password: click **Autogenerate** and **copy it somewhere safe**.
   - Use only letters and numbers. Symbols like `@ : / ? # %` break the connection string unless you encode them.
4. Role: **Read and write to any database**.
5. Click **Create Database User**.

This is *not* a team member's login. It's the password the server uses to reach the database.

## Step 4 — Allow connections (Network Access)

Go to **Security → Network Access → Add IP Address**.

- Testing on your PC: click **Add Current IP Address**.
- Hosting the site online (Render, Railway…): click **Allow Access from Anywhere** (`0.0.0.0/0`). The database stays protected by the user and password from Step 3.

Click **Confirm**. Wait until the status says **Active**.

## Step 5 — Copy the connection string

1. Go to **Database** (or **Clusters**) → click **Connect** on your cluster.
2. Choose **Drivers** → Driver: **Node.js**.
3. Copy the string. It looks like:
   ```
   mongodb+srv://team498r_app:<db_password>@team498r.ab12cd.mongodb.net/?retryWrites=true&w=majority&appName=team498r
   ```
4. Replace `<db_password>` (including the `< >`) with the password from Step 3.

Keep this string private: anyone who has it can read and change the team's data. Don't post it in group chats.

## Step 6 — Put it in the project

1. In the `Research team web` folder, copy the example settings file. In PowerShell:
   ```powershell
   Copy-Item server\.env.example server\.env
   ```
   (Or copy `server/.env.example` in File Explorer and rename the copy to `.env`.)

2. Make a random secret for login tokens:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Open `server/.env` in VS Code / Notepad and fill it in:
   ```ini
   MONGODB_URI=mongodb+srv://team498r_app:YOUR_PASSWORD@team498r.ab12cd.mongodb.net/?retryWrites=true&w=majority&appName=team498r
   DB_NAME=research_team_web
   JWT_SECRET=paste-the-random-text-from-step-2
   DEFAULT_PASSWORD=
   LEADER_ID=m1
   PORT=5000
   ```
   - `DEFAULT_PASSWORD`: first-login password for new accounts (2–10 characters). Leave it empty to use the one in `server/src/members.js`.
   - `LEADER_ID`: the login ID of the team leader (can reset teammates' passwords). Leave it empty if you don't want this.
   - No spaces around `=`, and no quotes.

4. **Before the first start**, open `server/src/members.js` and set each member's login ID and name if you want real ones (e.g. NSU IDs). Accounts are created only once, on the first start.

## Step 7 — Start and check

```bash
npm run dev
```

In the terminal you should see:

```
[db] Connected to MongoDB (database "research_team_web")
[db] Created account "m1" (m1)
...
```

Then in Atlas: **Database → Browse Collections** → `research_team_web`. You'll see `users` now, and `progress` and `messages` appear after the first tick and the first chat message.

Open http://localhost:5173, log in, tick a step, and refresh Atlas: the tick is there.

---

## Troubleshooting

| What you see | What to do |
|---|---|
| `MONGODB_URI is empty: using local file storage` | The `.env` file is missing or in the wrong place. It must be `server/.env` (not `server/.env.txt`). In File Explorer, turn on **View → File name extensions** to check. Restart `npm run dev`. |
| `bad auth : authentication failed` | Wrong username or password in the string, or `<db_password>` was not replaced. If the password has symbols, make a new one with letters and numbers only (Database Access → Edit → Edit Password). |
| `Server selection timed out` / `ECONNREFUSED` / `IP ... not whitelisted` | Network Access (Step 4). Your IP changes on mobile data and many Wi-Fi networks: add the new one or use `0.0.0.0/0`. |
| `querySrv ENOTFOUND` or `ETIMEOUT` | Your network's DNS can't resolve `mongodb+srv` addresses. Try another network (phone hotspot), or set your PC's DNS to `8.8.8.8` / `1.1.1.1`. |
| Old accounts / names still show | Accounts are only created once. Change names on the Account page, or delete the `users` collection in Atlas and restart to recreate them from `members.js`. |
| Someone forgot their password | `npm run reset-password -- m2` (from the project folder), or the team leader uses the Account page (it sets a temporary password and shows it to the leader). |

## Putting the site online

On the hosting service (Render, Railway, …) add the same values as **Environment Variables**: `MONGODB_URI`, `JWT_SECRET`, `LEADER_ID`, optionally `DEFAULT_PASSWORD`, plus `NODE_ENV=production`. Build command `npm install && npm run build`, start command `npm start`. Remember Step 4: allow `0.0.0.0/0`.
