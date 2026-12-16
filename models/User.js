// =============================================================
// User model — one person's account
// The password is never stored. We only keep a "hash": a scrambled
// version made by bcrypt that can be checked but not turned back
// into the real password.
// =============================================================
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Shown on community posts as @username
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
