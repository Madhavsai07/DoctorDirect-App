export function validateProfileName(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 100) {
    throw Object.assign(new Error(`${label} must be between 1 and 100 characters.`), { status: 422 });
  }
  const trimmed = value.trim();
  if (!/^[a-zA-ZÀ-ÿ\s'-]+$/.test(trimmed)) {
    throw Object.assign(new Error(`${label} may only contain letters, spaces, hyphens, and apostrophes.`), { status: 422 });
  }
  return trimmed;
}

export function validateProfilePhone(value: unknown, label: string): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\+?[0-9]{7,15}$/.test(value.trim())) {
    throw Object.assign(new Error(`${label} must contain only digits (7 to 15 numbers).`), { status: 422 });
  }
  return value.trim();
}

export function validateProfileText(
  value: unknown,
  label: string,
  maxLength: number,
  required = false,
): string | null {
  if (value === undefined || value === null || value === '') {
    if (required) throw Object.assign(new Error(`${label} is required.`), { status: 422 });
    return null;
  }
  if (typeof value !== 'string' || value.trim().length > maxLength || (required && !value.trim())) {
    throw Object.assign(new Error(`${label} is invalid or exceeds ${maxLength} characters.`), { status: 422 });
  }
  return value.trim();
}

export function validateProfileDateOfBirth(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    throw Object.assign(new Error('Date of birth must use YYYY-MM-DD format.'), { status: 422 });
  }
  const [year, month, day] = value.trim().split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw Object.assign(new Error('Date of birth is not a valid calendar date.'), { status: 422 });
  }
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (date > today) {
    throw Object.assign(new Error('Date of birth cannot be in the future.'), { status: 422 });
  }
  return value.trim();
}
