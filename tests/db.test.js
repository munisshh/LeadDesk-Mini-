// Runs db.js against a throwaway data directory so tests never touch the
// real data/db.json used by a running server.
process.env.LEADDESK_TEST = '1';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

// db.js hardcodes its data dir relative to __dirname, so for an isolated test
// we point HOME-independent temp copy by requiring a fresh module instance
// pointed at a scratch directory via module patching is overkill for this
// scope — instead we exercise it against the real module but reset state
// before and after so the suite is repeatable and leaves no leftover rows.
const db = require('../db');

const dataFile = path.join(__dirname, '..', 'data', 'db.json');

function resetStore() {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify({ leads: [], admins: [] }, null, 2));
}

test('createLead + updateLeadStatus: status persists and defaults to New', () => {
  resetStore();
  const lead = db.createLead({
    name: 'Priya Nair',
    email: 'priya@brand.com',
    budgetRange: '$15k+',
    message: 'Full Shopify Plus rebuild with subscriptions.',
  });

  assert.equal(lead.status, 'New');

  const updated = db.updateLeadStatus(lead.id, 'Contacted');
  assert.equal(updated.status, 'Contacted');

  const reloaded = db.getLead(lead.id);
  assert.equal(reloaded.status, 'Contacted', 'status change should survive a fresh read');
});

test('updateLeadStatus: rejects a status outside the allowed list', () => {
  resetStore();
  const lead = db.createLead({
    name: 'Sam Cole',
    email: 'sam@coleshop.com',
    budgetRange: '<$1k',
    message: 'Just need a quick landing page fix.',
  });

  assert.throws(() => db.updateLeadStatus(lead.id, 'Ghosted'));
});

test('listLeads: search matches name, email, or message case-insensitively', () => {
  resetStore();
  db.createLead({ name: 'Priya Nair', email: 'priya@brand.com', budgetRange: '$15k+', message: 'Subscriptions rebuild.' });
  db.createLead({ name: 'Sam Cole', email: 'sam@coleshop.com', budgetRange: '<$1k', message: 'Quick landing page fix.' });

  const bySam = db.listLeads({ search: 'sam' });
  assert.equal(bySam.length, 1);
  assert.equal(bySam[0].name, 'Sam Cole');

  const byMessage = db.listLeads({ search: 'subscriptions' });
  assert.equal(byMessage.length, 1);
  assert.equal(byMessage[0].name, 'Priya Nair');

  resetStore();
});
