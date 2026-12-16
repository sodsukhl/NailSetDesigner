# Nail Set Designer — setup guide

Follow these steps in order. Don't skip step 6 (testing) — it saves a lot of confusion later.

## 1. Install the tools (one time)
- **Node.js** (LTS version) from nodejs.org. Check it worked: open a terminal and run `node --version`.
- **VS Code** from code.visualstudio.com.
- **Git** from git-scm.com, plus a free **GitHub** account.

## 2. Set up MongoDB Atlas (your database)
1. Sign up at mongodb.com/atlas (Google sign-in is fine).
2. Create a cluster and choose the **Free** tier. Pick a region near Toronto (e.g. AWS us-east-1 or ca-central-1).
3. **Create a database user**: pick a username and password. Write the password down; you'll need it.
4. **Network access**: add the IP address `0.0.0.0/0` ("Allow access from anywhere"). Vercel needs this to reach your database.
5. Click **Connect → Drivers**, and copy the connection string. It looks like
   `mongodb+srv://USERNAME:<db_password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`

## 3. Open the project
1. Unzip this folder somewhere easy (e.g. Documents).
2. In VS Code: File → Open Folder → pick `nail-set-designer`.
3. Open the terminal: Terminal → New Terminal.

## 4. Add your secret connection string
1. Make a copy of `.env.example` and rename the copy to `.env`.
2. Paste your connection string after `MONGODB_URI=`.
3. Replace `<db_password>` (including the < >) with your real password.
4. Add `nailsets` right after `.mongodb.net/` so your data goes in a database called nailsets:
   `...mongodb.net/nailsets?retryWrites=true&w=majority`
5. **(Project 3)** Add a second line for sign in: `JWT_SECRET=` followed by any long random text
   (at least 32 letters and numbers, no spaces). The server uses it to sign the "you're signed in" pass.
   Keep it secret, like the database password.

## 5. Install and run
```
npm install
npm run dev
```
You should see `Nail Set Designer running at http://localhost:3000`.
Open that address in your browser.

## 6. Test it
1. On the Create page, rename the design, pick a shape, colour, finish and length (click a nail to change just that one), then click **Save**.
   The terminal should say `Connected to MongoDB`.
2. Go to **Saved Designs**. Your set should be there.
3. Click **Open**, change something, save again (that's Update).
4. Delete it (that's Delete).
5. In MongoDB Atlas, click **Browse Collections** to see your saved data. Great screenshot for your process document!

## 7. Put it on GitHub
1. Create a new empty repo on GitHub called `nail-set-designer`.
2. In the VS Code terminal:
```
git init
git add .
git commit -m "Starter project"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/nail-set-designer.git
git push -u origin main
```
`.env` is NOT uploaded (it's in `.gitignore`). That's correct — your password stays private.

## 8. Deploy to Vercel
1. Sign in at vercel.com with GitHub.
2. **Add New → Project**, import `nail-set-designer`.
3. Before deploying, open **Environment Variables** and add:
   - Name: `MONGODB_URI`, Value: the same full string from your `.env`
   - Name: `JWT_SECRET`, Value: the same random text from your `.env` (Project 3)
4. Click **Deploy**. You'll get a public URL like `nail-set-designer.vercel.app`.

## Project 3 features
- **Sign in**: `signin.html` (sign in or create an account). Passwords are hashed with bcrypt and never stored as plain text.
  Signing in gives the browser a signed token (JWT) in an httpOnly cookie, so page scripts can't read it.
- **Your designs are private to you**: saving needs an account, and you can only edit or delete your own designs.
  Without an account you can still design and export, but not save or post. If you press Save as a guest,
  your design waits for you after you sign in.
- **Community**: press **Post publicly** (Saved page) or **Post to community** (Create page) to share a design.
  Anyone can view it, export it, or open it and save their own copy. **Make private** takes it back off.
- **Export**: download a picture of any design as PNG (see-through or white background) or JPG, at 1080 or 2160 px wide.
  It all happens in the browser: no outside service.
- Designs saved before Project 3 have no owner, so they don't show on anyone's Saved page (they can still be opened by link).

### API routes
| Method + route | What it does | Needs sign in? |
|---|---|---|
| `POST /api/auth/register` | Create an account | No |
| `POST /api/auth/login` | Sign in | No |
| `POST /api/auth/logout` | Sign out | No |
| `GET /api/auth/me` | Who is signed in | No |
| `GET /api/sets` | Your saved designs | Yes |
| `GET /api/sets/:id` | One design (yours, or a public one) | No |
| `POST /api/sets` | Save a new design | Yes |
| `PUT /api/sets/:id` | Update your design | Yes (owner only) |
| `PATCH /api/sets/:id/visibility` | Post publicly / make private | Yes (owner only) |
| `DELETE /api/sets/:id` | Delete your design | Yes (owner only) |
| `GET /api/community` | Everyone's public designs | No |

## What each file does
| File | Job |
|---|---|
| `server.js` | The API: accounts, design CRUD, posting, community |
| `models/NailSet.js` | The schema: what a saved nail set looks like (now with `owner`, `isPublic`, `postedAt`) |
| `models/User.js` | The schema for an account (email, username, password hash) |
| `public/common.js` | Builds the nav bar on every page and checks who is signed in |
| `public/signin.html` + `signin.js` | Sign in / Create account page |
| `public/community.html` + `community.js` | Community page: everyone's public designs |
| `public/export.js` | The Export pop-up: turns a design into a PNG or JPG download |
| `public/hand.js` | Shows the hand images and draws the nails on top (shape, length, colour, finish) |
| `public/hands/` | The Figma hand images (4 skin tones, one hand and both hands) |
| `public/popup.js` | The site-styled pop-up used by Reset, Delete, Post and Sign in |
| `public/theme.js` | Light / dark mode switch (remembers the choice in the browser) |
| `public/logo-dark.svg` | Logo with light outlines, used in dark mode |
| `public/index.html` + `studio.js` | Create page: design, save, post and export |
| `public/saved.html` + `saved.js` | Your Saved Designs page: open, export, post / make private, delete |
| `public/logo.svg` | The Nail Set Designer logo in the nav bar (sharp at any size) |
| `public/style.css` | All the styling (colours and fonts from your Style Tile) |

## Common problems
- **"MONGODB_URI is missing"** → `.env` isn't named exactly `.env`, or it's not in the main folder.
- **"bad auth" / authentication failed** → wrong password, or you left the `< >` in.
- **Timeout connecting** → check Network Access in Atlas has `0.0.0.0/0`.
- **"JWT_SECRET is missing" / can't sign in** → add `JWT_SECRET` to `.env` (locally) and to Vercel's Environment Variables, then redeploy.
- **Works locally but not on Vercel** → you forgot the environment variable in Vercel, or need to redeploy after adding it.
