// seed.js — ensures at least one admin account exists.
// Run automatically on server start (see server.js). Safe to run repeatedly:
// it's a no-op if an admin with that username already exists.

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./db');

function seedAdmin() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  let password = process.env.ADMIN_PASSWORD;

  const existing = db.findAdminByUsername(username);
  if (existing) return { username, password: null, created: false };

  if (!password) {
    // No password configured — generate one and print it once so a fresh
    // deploy is never left with a guessable default credential.
    password = crypto.randomBytes(9).toString('base64url');
    console.log('\n[leaddesk] No ADMIN_PASSWORD set. Generated one for this run:');
    console.log(`[leaddesk]   username: ${username}`);
    console.log(`[leaddesk]   password: ${password}`);
    console.log('[leaddesk] Set ADMIN_USERNAME / ADMIN_PASSWORD in .env to control this.\n');
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  db.createAdmin({ username, passwordHash });
  return { username, password, created: true };
}

module.exports = { seedAdmin };
