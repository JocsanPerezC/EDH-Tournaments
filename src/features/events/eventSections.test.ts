import { describe, expect, it } from 'vitest';
import { eventRedirect } from '@/features/events/eventSections';

describe('Direcciones de un evento para quien lo organiza', () => {
  it.each([
    ['e1', undefined, null, undefined],
    ['e1', 'fechas', null, undefined],
    ['e1', 'editar', null, '/eventos/e1/configuracion'],
    ['e1', 'otra', null, '/eventos/e1'],
    ['e1', undefined, 'standings', '/eventos/e1/clasificacion'],
    ['e1', undefined, 'history', '/eventos/e1/fechas'],
    ['e1', undefined, 'constructor', undefined],
    ['nuevo', undefined, null, undefined],
    ['nuevo', 'fechas', null, '/eventos/nuevo'],
  ])('%s / %s ?tab=%s', (id, section, tab, target) => {
    expect(eventRedirect(id, section, tab)).toBe(target);
  });
});
