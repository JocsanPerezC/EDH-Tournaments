import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/button';
import { ConfirmModal } from '@/components/feedback/ConfirmModal';
import { showToast } from '@/components/ui/toast';
import { useAuth } from '@/state/AuthContext';
import {
  createDeck,
  deleteDeck,
  listDecks,
  updateDeck,
  type Deck,
  type DeckInput,
} from '@/data/deckRepository';
import { maxDecksPerPlayer } from '@/domain/tournamentLimits';
import { deckSource } from '@/lib/decks/deckValidation';
import { DeckForm } from '@/features/decks/DeckForm';
import { DeckCard } from '@/components/decks/DeckCard';
import { useDeckFilters } from '@/components/decks/useDeckFilters';
import { ListToolbar, NoMatches } from '@/components/ui/ListToolbar';

/** Los mazos propios, en Perfil: nombre, comandante y, si lo hay, enlace de Moxfield o Archidekt. */
export function DecksPanel() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [decks, setDecks] = useState<Deck[]>();
  const [error, setError] = useState<string>();
  const [editing, setEditing] = useState<Deck | 'new'>();
  const [deleting, setDeleting] = useState<Deck>();
  const list = useDeckFilters(
    (decks ?? []).map((deck) => ({
      name: deck.name,
      commander: deck.commanderName,
      colors: deck.colorIdentity,
      deck,
    })),
  );

  const refresh = () =>
    listDecks()
      .then((items) => {
        setDecks(items);
        setError(undefined);
      })
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : t('app.decks.errors.loadFailed')),
      );

  useEffect(() => {
    let active = true;
    void listDecks()
      .then((items) => {
        if (active) setDecks(items);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(reason instanceof Error ? reason.message : t('app.decks.errors.loadFailed'));
      });
    return () => {
      active = false;
    };
  }, [t]);

  const limitReached = () => t('app.decks.errors.limit', { count: maxDecksPerPlayer });
  const save = async (input: DeckInput) => {
    if (editing === 'new')
      await createDeck(user!.id, input).catch((reason: unknown) => {
        // Agregó los que faltaban desde otro dispositivo.
        if (reason instanceof Error && reason.message === 'deck_limit')
          throw new Error(limitReached());
        throw reason;
      });
    else if (editing) await updateDeck(editing.id, input);
    setEditing(undefined);
    showToast(t('app.decks.saved'));
    await refresh();
  };

  const remove = async (deck: Deck) => {
    setDeleting(undefined);
    try {
      await deleteDeck(deck.id);
      showToast(t('app.decks.deleted'));
      await refresh();
    } catch (reason) {
      showToast(
        reason instanceof Error ? reason.message : t('app.decks.errors.deleteFailed'),
        true,
      );
    }
  };

  return (
    <div>
      <ListToolbar
        list={list}
        searchLabel={t('app.decks.filters.search')}
        totalLabel={t('app.decks.filters.total', { count: list.total })}
      >
        <Button
          type="button"
          className="app-button app-button--primary"
          onClick={() =>
            decks && decks.length >= maxDecksPerPlayer
              ? showToast(limitReached(), true)
              : setEditing('new')
          }
        >
          <Plus aria-hidden="true" />
          {t('app.decks.add')}
        </Button>
      </ListToolbar>

      {!decks && !error && (
        <div className="app-loading-note">
          <i />
          <span>{t('app.common.loading')}</span>
        </div>
      )}
      {error && (
        <p role="alert" className="app-field-error">
          {error}
        </p>
      )}
      {decks && decks.length === 0 && (
        <div className="app-empty-state">
          <span aria-hidden="true">🂠</span>
          <p>{t('app.decks.empty')}</p>
        </div>
      )}
      {list.total > 0 && !list.visible.length && (
        <NoMatches list={list}>{t('app.decks.filters.noMatches')}</NoMatches>
      )}
      {list.visible.length > 0 && (
        <ul className="deck-grid">
          {list.visible.map(({ deck }) => (
            <li key={deck.id}>
              <DeckCard
                name={deck.name}
                commander={deck.commanderName}
                commanderImage={deck.commanderImage}
                colors={deck.colorIdentity}
              >
                <ActionMenu
                  label={t('app.common.optionsFor', { name: deck.name })}
                  className="app-button app-button--icon app-button--quiet"
                  actions={[
                    ...(deck.url
                      ? [
                          {
                            label: t(`app.decks.open.${deckSource(deck.url)}`),
                            icon: ExternalLink,
                            href: deck.url,
                          },
                        ]
                      : []),
                    {
                      label: t('app.decks.editTitle'),
                      icon: Pencil,
                      onSelect: () => setEditing(deck),
                    },
                    {
                      label: t('app.decks.deleteTitle'),
                      icon: Trash2,
                      danger: true,
                      onSelect: () => setDeleting(deck),
                    },
                  ]}
                />
              </DeckCard>
            </li>
          ))}
        </ul>
      )}

      {deleting && (
        <ConfirmModal
          title={t('app.decks.deleteTitle')}
          description={t('app.decks.deleteConfirm', { name: deleting.name })}
          confirmLabel={t('app.common.delete')}
          destructive
          onClose={() => setDeleting(undefined)}
          onConfirm={() => void remove(deleting)}
        />
      )}
      {editing && (
        <DeckForm
          deck={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(undefined)}
          onSave={save}
        />
      )}
    </div>
  );
}
