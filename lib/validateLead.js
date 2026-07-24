// lib/validateLead.js — pure validation logic, separated from server.js so it
// can be unit tested without spinning up Express or touching the filesystem.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_BUDGETS = ['<$1k', '$1k-$5k', '$5k-$15k', '$15k+'];

function validateLead(body = {}) {
  const errors = {};
  const name = (body.name || '').trim();
  const email = (body.email || '').trim();
  const budgetRange = (body.budgetRange || '').trim();
  const message = (body.message || '').trim();

  if (name.length < 2 || name.length > 100) {
    errors.name = 'Enter a name between 2 and 100 characters.';
  }
  if (!EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!VALID_BUDGETS.includes(budgetRange)) {
    errors.budgetRange = 'Choose one of the listed budget ranges.';
  }
  if (message.length < 10 || message.length > 2000) {
    errors.message = 'Message must be between 10 and 2000 characters.';
  }

  return { errors, values: { name, email, budgetRange, message } };
}

module.exports = { validateLead, VALID_BUDGETS, EMAIL_RE };
