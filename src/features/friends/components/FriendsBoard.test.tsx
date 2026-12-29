import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { FriendList } from '@/data/friendsRepository';
import { FriendsBoard } from '@/features/friends/components/FriendsBoard';
import { showcaseFriends, showcaseNoFriends } from '@/features/showcase/fixtures/friends';
import i18n from '@/i18n';

vi.mock('@/lib/decks/scryfall', () => ({
  loadCommanderArt: async () => ({ 'Krenko, Mob Boss': '/krenko.jpg' }),
}));

const open = (list: FriendList) =>
  render(
    <MemoryRouter>
      <FriendsBoard list={list} onChange={() => {}} />
    </MemoryRouter>,
  );

describe('Amigos', () => {
  beforeAll(() => i18n.changeLanguage('es'));

  it('cada amigo es la carta de su comandante, o el reverso si no tiene', async () => {
    open(showcaseFriends);
    const withArt = screen.getByRole('link', { name: /mari_blue/ });
    await vi.waitFor(() =>
      expect(withArt.querySelector('img.card-art')).toHaveAttribute('src', '/krenko.jpg'),
    );
    const hidden = screen.getByRole('link', { name: /KikeStorm/ });
    expect(hidden).toHaveTextContent('Perfil privado');
    expect(hidden.querySelector('.card-art--back')).not.toBeNull();
    expect(hidden).toHaveAttribute('href', '/u/KikeStorm');
  });

  it('las solicitudes enviadas se abren desde una línea', () => {
    open(showcaseFriends);
    expect(screen.queryByRole('button', { name: 'Cancelar la solicitud a ManaRoto' })).toBeNull();
    const line = screen.getByRole('button', { name: /2 solicitudes esperando respuesta/ });
    fireEvent.click(line);
    expect(line).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Cancelar la solicitud a ManaRoto' })).toBeVisible();
  });

  it('hay un solo botón para agregar, con amigos o sin ellos', () => {
    const { unmount } = open(showcaseFriends);
    expect(screen.getAllByRole('button', { name: 'Agregar amigo' })).toHaveLength(1);
    unmount();
    open(showcaseNoFriends);
    expect(screen.getAllByRole('button', { name: 'Agregar amigo' })).toHaveLength(1);
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});
