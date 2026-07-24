const test = require('node:test');
const assert = require('node:assert/strict');
const { validateLead } = require('../lib/validateLead');

test('happy path: a fully valid lead has no errors', () => {
  const { errors, values } = validateLead({
    name: 'Jamie Rivera',
    email: 'jamie@example.com',
    budgetRange: '$5k-$15k',
    message: 'We need a full Shopify migration with a loyalty program.',
  });

  assert.deepEqual(errors, {});
  assert.equal(values.name, 'Jamie Rivera');
  assert.equal(values.email, 'jamie@example.com');
});

test('failure: invalid email is rejected', () => {
  const { errors } = validateLead({
    name: 'Jamie Rivera',
    email: 'not-an-email',
    budgetRange: '$5k-$15k',
    message: 'We need a full Shopify migration with a loyalty program.',
  });

  assert.ok(errors.email, 'expected an email error');
  assert.equal(Object.keys(errors).length, 1, 'only the email field should fail');
});

test('failure: message below minimum length is rejected', () => {
  const { errors } = validateLead({
    name: 'Jamie Rivera',
    email: 'jamie@example.com',
    budgetRange: '$5k-$15k',
    message: 'too short',
  });

  assert.ok(errors.message, 'expected a message-length error');
});

test('failure: budget range outside the allowed list is rejected', () => {
  const { errors } = validateLead({
    name: 'Jamie Rivera',
    email: 'jamie@example.com',
    budgetRange: 'a million dollars',
    message: 'We need a full Shopify migration with a loyalty program.',
  });

  assert.ok(errors.budgetRange, 'expected a budget-range error');
});

test('edge case: fields are trimmed before validation', () => {
  const { errors, values } = validateLead({
    name: '  Jamie Rivera  ',
    email: '  jamie@example.com  ',
    budgetRange: '$5k-$15k',
    message: '  We need a full Shopify migration with a loyalty program.  ',
  });

  assert.deepEqual(errors, {});
  assert.equal(values.name, 'Jamie Rivera');
  assert.equal(values.email, 'jamie@example.com');
});

test('failure: empty body produces an error on every field', () => {
  const { errors } = validateLead({});
  assert.equal(Object.keys(errors).length, 4);
});
