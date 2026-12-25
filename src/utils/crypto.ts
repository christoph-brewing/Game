/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const CODE_SALT = 'sektion_null_v2_salt_';

// Cryptographic SHA-256 digests (no plaintext passcodes stored in source)
const RECOVERY_CODE_DIGEST =
  '26609c17f460e4d8d932142578a6ed24b0bda92afe464abbbe081a38b932d388';
const SEASON_UNLOCK_DIGEST =
  '4da727e7648706b2efd7f23018707d0dae6be3f15a2667a53325b10e72ef4ba5';

export const ADMIN_EMAIL = 'felix.brewing@gmail.com';

const RESERVED_ADMIN_NAMES = [
  'admin',
  'administrator',
  'sysadmin',
  'root',
  'moderator',
  'mod',
  'support',
  'system',
  'chef',
  'direktor',
];

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashUsername(username: string): Promise<string> {
  return sha256Hex(CODE_SALT + 'user:' + username.trim().toLowerCase());
}

export async function hashPassword(username: string, password: string): Promise<string> {
  return sha256Hex(
    CODE_SALT + 'pw:' + username.trim().toLowerCase() + ':' + password
  );
}

export async function verifySeasonUnlockCode(input: string): Promise<boolean> {
  const digest = await sha256Hex(CODE_SALT + input.trim());
  return digest === SEASON_UNLOCK_DIGEST;
}

export async function verifyRecoveryCode(input: string): Promise<boolean> {
  const digest = await sha256Hex(CODE_SALT + input.trim());
  return digest === RECOVERY_CODE_DIGEST;
}

export function isReservedAdminName(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  return RESERVED_ADMIN_NAMES.some(
    (reserved) => normalized === reserved || normalized.includes('admin')
  );
}

export function isOwnerAdminEmail(email: string | null | undefined): boolean {
  return (email || '').trim().toLowerCase() === ADMIN_EMAIL;
}
