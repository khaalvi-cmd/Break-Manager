# Break Manager — Deployment Guide

## Deploy FREE on Replit (5 minutes)

### Step 1 — Create a Replit account
Go to https://replit.com and sign up for free.

### Step 2 — Create a new Repl
1. Click **+ Create Repl**
2. Choose **Node.js** as the template
3. Name it: `break-manager`
4. Click **Create Repl**

### Step 3 — Upload the files
You have two options:

**Option A — Upload files directly:**
1. In the Replit file panel (left side), delete any existing files
2. Upload `server.js` and `package.json` from this folder
3. Create a folder called `public` and upload `index.html` inside it

**Option B — Copy-paste (if upload doesn't work):**
1. Click on `index.js` in Replit → rename it to `server.js`
2. Copy-paste the contents of `server.js` into it
3. Do the same for `package.json`
4. Create folder `public`, add file `index.html`, paste the HTML

### Step 4 — Install dependencies
In the Replit Shell (bottom panel), run:
```
npm install
```

### Step 5 — Run it
Click the green **Run** button.

You'll see: `✅ Break Manager is live!`

Replit gives you a public URL like:
`https://break-manager.yourname.repl.co`

Share this URL with your whole team!

---

## Default Logins

| Username  | Password    | Role  |
|-----------|-------------|-------|
| admin     | admin123    | Admin |
| mawra     | mawra123    | Agent |
| laiba     | laiba123    | Agent |
| zesnish   | zesnish123  | Agent |
| mudassar  | mudassar123 | Agent |
| sheeraz   | sheeraz123  | Agent |
| faysal    | faysal123   | Agent |
| saad      | saad123     | Agent |
| zeeshan   | zeeshan123  | Agent |

Change all passwords from the **Admin → Agents** tab after first login.

---

## Features

- **Real-time sync** — when any agent starts/ends a break, all admin screens update instantly (WebSocket)
- **Agent view** — each agent sees their own schedule, starts/ends breaks, sees live timer
- **Monitor tab** — admin sees all agents live: who's on break, which break, how long, overtime alerts
- **History tab** — pick any month, see full break log, export to Excel
- **Agents tab** — add/remove agents, change passwords
- **Schedule tab** — edit each agent's break times from the admin panel

---

## Data
All data is saved in `data.json` in the project folder. It persists automatically.
To reset all data, delete `data.json` and restart — it will recreate with defaults.

---

## Running Locally
```bash
npm install
node server.js
# Open http://localhost:3000
```
