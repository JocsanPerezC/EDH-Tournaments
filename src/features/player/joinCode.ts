/** Letras y números del código que comparte el organizador. */
export const CODE_LENGTH = 6;

/** Lo que se puede escribir en las casillas: sin espacios ni guiones y en mayúsculas. */
export const cleanCode = (value: string) =>
  value
    .replace(/[^a-z0-9]/gi, '')
    .slice(0, CODE_LENGTH)
    .toUpperCase();

/** La invitación de un enlace `/unirse/…`, si el texto es uno. */
export const invitationFromLink = (value: string) => value.match(/\/unirse\/([a-z0-9]+)/i)?.[1];

/** Invitación de un enlace, de un QR o escrita a mano, como la espera la base. */
export function invitationFrom(value: string) {
  const invitation = invitationFromLink(value) ?? value.trim();
  return invitation.length === CODE_LENGTH ? invitation.toUpperCase() : invitation.toLowerCase();
}
