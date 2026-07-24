// db.js — tiny file-backed data layer.
//
// Why a JSON file instead of Postgres/MySQL/Mongo here: this sandbox's network
// egress doesn't allow installing native modules (better-sqlite3, etc. fail to
// build) or reaching a hosted database. A flat JSON file gives the same shape
// as a real table (rows, ids, atomic-enough writes) with zero external deps,
// so the app runs anywhere Node runs. Swapping this module for a real
// Postgres/Supabase client later is a drop-in change — every other file only
// calls the functions exported below, never touches the file format directly.
// See README "Data model" section for the production swap-out notes.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const VALID_STATUSES = ['New', 'Contacted', 'Closed'];
const VALID_BUDGETS = ['<$1k', '$1k-$5k', '$5k-$15k', '$15k+'];

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ leads: [], admins: [] }, null, 2));
  }
}

function read() {
  ensureStore();
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  try {
    return JSON.parse(raw);
  } catch (err) {
    // Corrupt file shouldn't crash the whole app — start fresh but don't
    // silently eat the old file, keep a .bak so nothing is truly lost.
    fs.copyFileSync(DB_FILE, DB_FILE + '.bak');
    return { leads: [], admins: [] };
  }
}

function write(data) {
  // Write to a temp file then rename — avoids leaving a half-written,
  // corrupt db.json if the process dies mid-write.
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

// ---------- Leads ----------

function createLead({ name, email, budgetRange, message }) {
  const data = read();
  const lead = {
    id: crypto.randomUUID(),
    name,
    email,
    budgetRange,
    message,
    status: 'New',
    createdAt: new Date().toISOString(),
  };
  data.leads.unshift(lead); // newest first
  write(data);
  return lead;
}

function listLeads({ search = '', status = '' } = {}) {
  const data = read();
  let rows = data.leads;

  if (status && VALID_STATUSES.includes(status)) {
    rows = rows.filter((l) => l.status === status);
  }

  if (search) {
    const q = search.trim().toLowerCase();
    rows = rows.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.message.toLowerCase().includes(q)
    );
  }

  return rows;
}

function getLead(id) {
  const data = read();
  return data.leads.find((l) => l.id === id) || null;
}

function updateLeadStatus(id, status) {
  if (!VALID_STATUSES.includes(status)) {
    throw new Error(`Invalid status: ${status}`);
  }
  const data = read();
  const lead = data.leads.find((l) => l.id === id);
  if (!lead) return null;
  lead.status = status;
  write(data);
  return lead;
}

// ---------- Admins ----------

function findAdminByUsername(username) {
  const data = read();
  return data.admins.find((a) => a.username === username) || null;
}

function createAdmin({ username, passwordHash }) {
  const data = read();
  if (data.admins.some((a) => a.username === username)) return;
  data.admins.push({ id: crypto.randomUUID(), username, passwordHash });
  write(data);
}

module.exports = {
  VALID_STATUSES,
  VALID_BUDGETS,
  createLead,
  listLeads,
  getLead,
  updateLeadStatus,
  findAdminByUsername,
  createAdmin,
};
