const ADMIN_SALT = 'al-andalus-kurikulum::';
const ADMIN_PASSWORD_SHA256 =
  'c23a8f3d9bfb8f5bf71c6eed92c8fd6f55ae0293d43ed84b738de5e1774b3485';
const ADMIN_SESSION_KEY = 'al_andalus_admin_unlocked';

export async function hashAdminSecret(input: string): Promise<string> {
  const payload = new TextEncoder().encode(`${ADMIN_SALT}${input}`);
  const digest = await crypto.subtle.digest('SHA-256', payload);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  const trimmed = password.trim();
  if (!trimmed) return false;
  const computed = await hashAdminSecret(trimmed);
  return computed === ADMIN_PASSWORD_SHA256;
}

export function isAdminSessionUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAdminSessionUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    } else {
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}
