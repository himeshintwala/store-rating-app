import test from 'node:test';
import assert from 'node:assert/strict';
import { validPassword, validateDetails, validRating, validId } from '../src/validation.js';
import { hashPassword, verifyPassword } from '../src/password.js';

const details = { name: 'Normal Customer Demo User', email: ' USER@Example.com ', address: 'Ahmedabad', password: 'Demo@123' };
test('valid details and normalized email', () => {
  const result = validateDetails(details);
  assert.deepEqual(result.errors, []);
  assert.equal(result.email, 'user@example.com');
});
test('name, email and address boundaries', () => {
  for (const name of ['a'.repeat(19), 'a'.repeat(61)]) assert.ok(validateDetails({...details,name}).errors.length);
  for (const name of ['a'.repeat(20), 'a'.repeat(60)]) assert.equal(validateDetails({...details,name}).errors.length, 0);
  assert.ok(validateDetails({...details,email:'bad-email'}).errors.length);
  assert.ok(validateDetails({...details,address:'a'.repeat(401)}).errors.length);
  assert.equal(validateDetails({...details,address:'a'.repeat(400)}).errors.length, 0);
});
test('password policy', () => {
  for (const password of ['Aa@1234','lower@123','Upper123','A@'+'x'.repeat(15)]) assert.equal(validPassword(password),false);
  assert.equal(validPassword('Demo@123'), true);
  assert.equal(validPassword('A@'+'x'.repeat(14)), true);
});
test('rating and id validation', () => {
  for (const score of [0,6,1.5,'3',null]) assert.equal(validRating(score),false);
  for (const score of [1,2,3,4,5]) assert.equal(validRating(score),true);
  assert.equal(validId(1),true);
  assert.equal(validId(-1),false);
});
test('password hash is salted and verifies only the correct password', async () => {
  const first = await hashPassword('Demo@123');
  const second = await hashPassword('Demo@123');
  assert.notEqual(first, second);
  assert.equal(await verifyPassword('Demo@123', first),true);
  assert.equal(await verifyPassword('Wrong@123', first),false);
});
