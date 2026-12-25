export async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** "ana@correo.com" -> "an***@correo.com": suficiente para reconocerlo, sin guardarlo entero. */
export function maskEmail(email: string) {
  const [local, domain = ''] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}
