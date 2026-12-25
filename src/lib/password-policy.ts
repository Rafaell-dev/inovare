import { randomInt } from "crypto";

const DEFAULT_ROTATION_DAYS = 90;
export const PASSWORD_HISTORY_LIMIT = 5;

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // sem I, O
const LOWER = "abcdefghijkmnopqrstuvwxyz"; // sem l
const DIGITS = "23456789"; // sem 0, 1
const SYMBOLS = "!@#$%&*-_+=";
const ALL_CHARS = UPPER + LOWER + DIGITS + SYMBOLS;

export function getPasswordRotationDays(): number {
  const raw = process.env.PASSWORD_ROTATION_DAYS;
  if (raw === undefined || raw.trim() === "") return DEFAULT_ROTATION_DAYS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_ROTATION_DAYS;
  return Math.floor(parsed);
}

/**
 * Gera senha aleatória forte usando `crypto.randomInt`, garantindo ao menos
 * 1 maiúscula, 1 minúscula, 1 dígito e 1 símbolo (sem caracteres ambíguos).
 */
export function generateRandomPassword(length = 14): string {
  const finalLength = Math.max(12, Math.min(32, Math.floor(length)));
  const chars: string[] = [
    UPPER[randomInt(UPPER.length)],
    LOWER[randomInt(LOWER.length)],
    DIGITS[randomInt(DIGITS.length)],
    SYMBOLS[randomInt(SYMBOLS.length)],
  ];

  while (chars.length < finalLength) {
    chars.push(ALL_CHARS[randomInt(ALL_CHARS.length)]);
  }

  // Embaralhamento Fisher-Yates criptograficamente seguro
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join("");
}

export function validatePasswordStrength(
  password: string
): { ok: true } | { ok: false; error: string } {
  if (password.length < 8) {
    return { ok: false, error: "A senha deve ter pelo menos 8 caracteres." };
  }
  if (password.length > 72) {
    return { ok: false, error: "A senha deve ter no máximo 72 caracteres." };
  }
  if (!/[A-Z]/.test(password)) {
    return { ok: false, error: "A senha deve incluir ao menos uma letra maiúscula." };
  }
  if (!/[a-z]/.test(password)) {
    return { ok: false, error: "A senha deve incluir ao menos uma letra minúscula." };
  }
  if (!/[0-9]/.test(password)) {
    return { ok: false, error: "A senha deve incluir ao menos um número." };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { ok: false, error: "A senha deve incluir ao menos um caractere especial." };
  }
  return { ok: true };
}

export function computePasswordExpiry(from: Date = new Date()): Date | null {
  const days = getPasswordRotationDays();
  if (days <= 0) return null;
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

export function isPasswordExpired(
  user: { passwordExpiresAt: Date | null; passwordChangedAt: Date },
  now: Date = new Date()
): boolean {
  if (user.passwordExpiresAt && user.passwordExpiresAt <= now) {
    return true;
  }
  const days = getPasswordRotationDays();
  if (days <= 0) return false;
  const maxAgeMs = days * 24 * 60 * 60 * 1000;
  return now.getTime() - user.passwordChangedAt.getTime() >= maxAgeMs;
}
