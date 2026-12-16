// =============================================================
// server.js — the backend (your API)
// It receives requests from the frontend, talks to MongoDB,
// and sends data back.
//
// Project 3 added:
//   • Accounts (sign up, sign in, sign out) — routes under /api/auth
//   • Every design now belongs to the person who saved it
//   • Community: designs can be made public, GET /api/community
// =============================================================
require("dotenv").config(); // loads MONGODB_URI and JWT_SECRET from the .env file
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const bcrypt = require("bcryptjs"); // scrambles (hashes) passwords
const jwt = require("jsonwebtoken"); // makes the "you're signed in" pass
const NailSet = require("./models/NailSet");
const User = require("./models/User");

const app = express();
app.use(express.json({ limit: "2mb" })); // lets the server read JSON sent from the browser
app.use(express.static(path.join(__dirname, "public"))); // serves the frontend locally

// ---------- Connect to MongoDB (reuses one connection) ----------
let connection = null;
async function connectDB() {
  if (connection) return connection;
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing. Check your .env file.");
  }
  connection = await mongoose.connect(process.env.MONGODB_URI);
  console.log("Connected to MongoDB");
  return connection;
}

// Make sure the database is connected before any /api route runs
app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not connect to the database" });
  }
});

// =============================================================
// SIGN IN SYSTEM
// When someone signs in, the server gives the browser a signed
// "token" inside a cookie. The cookie is httpOnly, so page scripts
// can't read it, and the browser sends it back with every request.
// =============================================================
const COOKIE = "nsd_token";
const WEEK = 7 * 24 * 60 * 60 * 1000;

function secret() {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing. Check your .env file.");
  return process.env.JWT_SECRET;
}

// Read one cookie from the request (small helper so we don't need another package)
function readCookie(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

function setSignInCookie(res, userId) {
  const token = jwt.sign({ sub: String(userId) }, secret(), { expiresIn: "7d" });
  res.cookie(COOKIE, token, {
    httpOnly: true, // page scripts can't read it
    sameSite: "lax", // not sent on requests from other websites
    secure: Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production", // https only when live
    maxAge: WEEK,
    path: "/",
  });
}

// Runs before every /api route: works out who (if anyone) is signed in
app.use("/api", async (req, res, next) => {
  req.user = null;
  const token = readCookie(req, COOKIE);
  if (!token) return next();
  try {
    const { sub } = jwt.verify(token, secret());
    req.user = await User.findById(sub);
  } catch {
    res.clearCookie(COOKIE, { path: "/" }); // old or broken token: sign them out
  }
  next();
});

// Use on routes that need an account
function requireSignIn(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Please sign in first" });
  next();
}

// Only send safe fields to the browser (never the password hash)
const publicUser = (u) => ({ id: u._id, email: u.email, username: u.username });

// SIGN UP: POST /api/auth/register  { username, email, password }
app.post("/api/auth/register", async (req, res) => {
  try {
    const username = String(req.body.username || "").trim().toLowerCase();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!/^[a-z0-9_.]{3,20}$/.test(username)) {
      return res.status(400).json({ error: "Usernames are 3–20 letters, numbers, dots or underscores." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Passwords need at least 8 characters." });
    }
    if (await User.findOne({ email })) {
      return res.status(409).json({ error: "An account with that email already exists. Try signing in." });
    }
    if (await User.findOne({ username })) {
      return res.status(409).json({ error: "That username is taken. Try another one." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, passwordHash });
    setSignInCookie(res, user._id);
    res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    console.error(err);
    if (err.code === 11000) return res.status(409).json({ error: "That email or username is already in use." });
    res.status(500).json({ error: "Could not create your account. Try again." });
  }
});

// SIGN IN: POST /api/auth/login  { email, password }
app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const user = await User.findOne({ email });
    // Same message either way, so nobody can test which emails have accounts
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    setSignInCookie(res, user._id);
    res.json({ user: publicUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not sign in. Try again." });
  }
});

// SIGN OUT: POST /api/auth/logout
app.post("/api/auth/logout", (req, res) => {
  res.clearCookie(COOKIE, { path: "/" });
  res.json({ message: "Signed out" });
});

// WHO AM I: GET /api/auth/me  -> { user } or { user: null }
app.get("/api/auth/me", (req, res) => {
  res.json({ user: req.user ? publicUser(req.user) : null });
});

// =============================================================
// DESIGNS (CRUD) — now tied to the signed-in person
// =============================================================

// Only copy the fields people are allowed to set themselves
// (so nobody can sneak in a different owner)
function designFields(body) {
  const out = {};
  for (const key of ["name", "skinTone", "view", "nails"]) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  return out;
}

const isOwner = (set, user) => Boolean(user && set.owner && String(set.owner) === String(user._id));

// READ all: GET /api/sets  -> your own saved designs (newest first)
app.get("/api/sets", requireSignIn, async (req, res) => {
  const sets = await NailSet.find({ owner: req.user._id }).sort({ updatedAt: -1 });
  res.json(sets);
});

// READ one: GET /api/sets/:id  -> yours, or anyone's public design
app.get("/api/sets/:id", async (req, res) => {
  try {
    const set = await NailSet.findById(req.params.id).populate("owner", "username");
    const mine = set && set.owner && req.user && String(set.owner._id) === String(req.user._id);
    // Designs from before accounts existed (no owner) can still be opened by link
    if (!set || !(mine || set.isPublic || !set.owner)) {
      return res.status(404).json({ error: "Design not found" });
    }
    const data = set.toObject();
    data.owner = undefined;
    data.ownerName = set.owner ? set.owner.username : null;
    data.mine = Boolean(mine);
    res.json(data);
  } catch {
    res.status(400).json({ error: "Invalid ID" });
  }
});

// CREATE: POST /api/sets  -> save a new design to your account
app.post("/api/sets", requireSignIn, async (req, res) => {
  try {
    const set = await NailSet.create({ ...designFields(req.body), owner: req.user._id });
    res.status(201).json(set);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// UPDATE: PUT /api/sets/:id  -> save changes to one of your designs
app.put("/api/sets/:id", requireSignIn, async (req, res) => {
  try {
    const set = await NailSet.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id }, // only finds it if it's yours
      designFields(req.body),
      { new: true, runValidators: true }
    );
    if (!set) return res.status(404).json({ error: "Design not found" });
    res.json(set);
  } catch (err) {
    res.status(400).json({ error: err.name === "CastError" ? "Invalid ID" : err.message });
  }
});

// POST / UNPOST: PATCH /api/sets/:id/visibility  { isPublic: true/false }
app.patch("/api/sets/:id/visibility", requireSignIn, async (req, res) => {
  try {
    const isPublic = req.body.isPublic === true;
    const changes = isPublic ? { isPublic, postedAt: new Date() } : { isPublic };
    const set = await NailSet.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      changes,
      { new: true, timestamps: false } // posting doesn't count as "editing"
    );
    if (!set) return res.status(404).json({ error: "Design not found" });
    res.json(set);
  } catch {
    res.status(400).json({ error: "Invalid ID" });
  }
});

// DELETE: DELETE /api/sets/:id  -> remove one of your designs
app.delete("/api/sets/:id", requireSignIn, async (req, res) => {
  try {
    const set = await NailSet.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!set) return res.status(404).json({ error: "Design not found" });
    res.json({ message: "Deleted" });
  } catch {
    res.status(400).json({ error: "Invalid ID" });
  }
});

// =============================================================
// COMMUNITY: GET /api/community -> everyone's public designs
// Anyone can view (no account needed). Emails are never sent.
// =============================================================
app.get("/api/community", async (req, res) => {
  const sets = await NailSet.find({ isPublic: true })
    .sort({ postedAt: -1 })
    .limit(100)
    .populate("owner", "username");
  res.json(
    sets.map((s) => ({
      _id: s._id,
      name: s.name,
      skinTone: s.skinTone,
      view: s.view,
      nails: s.nails,
      postedAt: s.postedAt,
      updatedAt: s.updatedAt,
      ownerName: s.owner ? s.owner.username : "unknown",
      mine: Boolean(req.user && s.owner && String(s.owner._id) === String(req.user._id)),
    }))
  );
});

// ---------- Start the server on your computer ----------
// (On Vercel this part is skipped; Vercel runs the exported app.)
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Nail Set Designer running at http://localhost:${PORT}`);
  });
}

module.exports = app;
