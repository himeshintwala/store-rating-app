export function validPassword(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 16 &&
    /[A-Z]/.test(value) && /[^A-Za-z0-9\s]/.test(value);
}

export function validateDetails(input = {}, needsPassword = true) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const address = typeof input.address === 'string' ? input.address.trim() : '';
  const errors = [];
  if (name.length < 20 || name.length > 60) errors.push('Name must be 20–60 characters.');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Enter a valid email address.');
  if (!address || address.length > 400) errors.push('Address is required and must not exceed 400 characters.');
  if (needsPassword && !validPassword(input.password)) errors.push('Password must be 8–16 characters with an uppercase letter and a special character.');
  return { name, email, address, errors };
}

export function validRating(value) {
  return Number.isInteger(value) && value >= 1 && value <= 5;
}
export function validId(value) {
  return Number.isInteger(value) && value > 0 && value <= 2147483647;
}
