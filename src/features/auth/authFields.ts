import type { AuthField, AuthValues } from '@/lib/account/authValidation';

/** Orden en pantalla: el primer campo con error recibe el foco. */
export const FIELD_ORDER: AuthField[] = [
  'name',
  'nickname',
  'email',
  'password',
  'confirmPassword',
  'legalConsent',
  'ageConsent',
];

export function readValues(form: HTMLFormElement): AuthValues {
  const data = new FormData(form);
  const text = (name: string) => (data.has(name) ? String(data.get(name)) : undefined);
  return {
    name: text('name'),
    nickname: text('nickname'),
    email: text('email'),
    password: text('password'),
    confirmPassword: text('confirmPassword'),
    legalConsent: data.get('legalConsent') === 'on',
    ageConsent: data.get('ageConsent') === 'on',
  };
}

/** Atributos del campo que lo marcan como no válido y lo enlazan con su mensaje. */
export const invalidField = (name: AuthField, error?: string) =>
  error
    ? { 'aria-invalid': true as const, 'aria-describedby': `${name}-error` }
    : { 'aria-invalid': false as const };
