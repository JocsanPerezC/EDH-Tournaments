import { Navigate, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, ListOrdered, LoaderCircle, Shuffle, Users, UsersRound } from 'lucide-react';
import { useTournaments } from '@/state/TournamentContext';
import { useAuth } from '@/state/AuthContext';
import { Button } from '@/components/ui/button';
import { TournamentVenueField, VenueSelect } from '@/components/venues/TournamentVenueField';
import { SegmentedChoice } from '@/components/ui/SegmentedChoice';
import { MoreOptions } from '@/components/ui/MoreOptions';
import { ImageField, type ImageChange } from '@/components/ui/ImageField';
import type { Venue } from '@/domain/venues';
import { showToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/errorMessage';
import { tournamentLimitMessage } from '@/state/tournamentMessages';
import type { Tournament } from '@/domain/types';
import { fixedPairsReady } from '@/data/tournamentRepository';
import { DEFAULT_FORMAT, knownFormat } from '@/domain/formats';
import { PAIRS_FORMAT, pairsMode } from '@/domain/pairs';
import { repeatablePlayers } from '@/domain/repeatTournament';
import {
  automaticTableCount,
  validateTournamentSetup,
  validPlayerLimit,
} from '@/domain/tournamentSetup';
import { maxRounds, maxTournamentsPerOrganizer, standaloneCount } from '@/domain/tournamentLimits';
import { TournamentLimitReached } from '@/features/tournaments/components/TournamentLimitReached';
import { Notice } from '@/components/feedback/Notice';
import { Layout } from '@/components/layout/Layout';
import { field, panel, primary } from '@/components/ui/classes';
import { FormatSelect } from '@/components/tournament/FormatSelect';
import { CompanionField } from '@/components/tournament/CompanionField';
import { companionLink } from '@/domain/companion';
import { HouseRulesFields, type HouseRules } from '@/components/tournament/HouseRulesFields';
import {
  TournamentSizeFields,
  type TournamentSize,
} from '@/components/tournament/TournamentSizeFields';
import { TournamentVisibilityField } from '@/features/tournaments/components/TournamentVisibilityField';
import { enabledWinMethods } from '@/domain/winMethods';
import { activeTieBreakers, cleanTieBreakers, NEW_TIE_BREAKERS } from '@/domain/tieBreakers';
import { cleanRuleTags, isBracket } from '@/domain/tournamentRules';
import i18n from '@/i18n';

type ActionFeedbackState = 'idle' | 'loading' | 'success';

/** Formulario de nuevo torneo; exportado también para el muestrario. */
export function NewTournamentForm({ source, venues }: { source?: Tournament; venues?: Venue[] }) {
  const { createTournament, setTournamentImage, tournaments } = useTournaments();
  const { isAdmin, isPlayer, configured, user } = useAuth();
  const navigate = useNavigate();
  const nameRef = useRef<HTMLInputElement>(null);
  const [freeTables, setFreeTables] = useState(source?.freeTables === true);
  const [format, setFormat] = useState(() => knownFormat(source?.format || DEFAULT_FORMAT));
  const [fixedPairs, setFixedPairs] = useState(source ? source.fixedPairs === true : true);
  const inPairs = format === PAIRS_FORMAT;
  // «Fijas» viene marcada: se ofrece solo si la base ya la conoce.
  const [pairsReady, setPairsReady] = useState(false);
  useEffect(() => {
    if (inPairs) void fixedPairsReady().then(setPairsReady);
  }, [inPairs]);
  const offersPairs = inPairs && pairsReady;
  const [size, setSize] = useState<TournamentSize>({
    rounds: String(source && !source.freeTables ? Math.min(source.plannedRounds, maxRounds) : 3),
    maxPlayers: String(source?.maxPlayers ?? 32),
    maxTables: String(source?.maxTables ?? automaticTableCount(32)),
  });
  // Reglas de la casa: un torneo nuevo arranca solo con puntos y resultado (todo apagado);
  // al repetir, se copian las del torneo original.
  const [rules, setRules] = useState<HouseRules>({
    tracksKills: source ? source.tracksKills !== false : false,
    tracksFirstBlood: source?.tracksFirstBlood === true,
    tracksWinMethod: source?.tracksWinMethod === true,
    winMethods: enabledWinMethods(source?.winMethods),
    tieBreakers: source ? cleanTieBreakers(source.tieBreakers) : [...NEW_TIE_BREAKERS],
    maxBracket: isBracket(source?.maxBracket) ? source.maxBracket : null,
    ruleTags: cleanRuleTags(source?.ruleTags),
  });
  const { tracksKills, tracksFirstBlood, tracksWinMethod } = rules;
  // Al repetir: los jugadores sin cuenta se inscriben de nuevo; los que tienen cuenta, no.
  const repeat = source ? repeatablePlayers(source) : { manual: [], linked: [], pairs: [] };
  const [copyPlayers, setCopyPlayers] = useState(true);
  const [image, setImage] = useState<ImageChange>();
  const [listed, setListed] = useState(source?.isListed === true);
  const [showMore, setShowMore] = useState(false);
  const [companionError, setCompanionError] = useState(false);
  const [nameError, setNameError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [creationState, setCreationState] = useState<ActionFeedbackState>('idle');

  if (isAdmin) return <Navigate to="/admin" replace />;
  if (isPlayer) return <Navigate to="/dashboard" replace />;
  // Al crear el último que cabe, el aviso no tapa «Torneo creado».
  const ownerId = configured ? user?.id : 'local-organizer';
  if (
    creationState === 'idle' &&
    standaloneCount(tournaments, ownerId) >= maxTournamentsPerOrganizer
  )
    return <TournamentLimitReached />;

  const validSize = freeTables
    ? validPlayerLimit(Number(size.maxPlayers))
    : validateTournamentSetup({
        rounds: Number(size.rounds),
        players: Number(size.maxPlayers),
        tables: Number(size.maxTables),
      }).valid;

  /** Lo que ya se eligió en «Más opciones», para verlo con el bloque plegado. */
  const chosen = [
    listed && i18n.t('app.eventFields.public'),
    image && i18n.t('app.createTournament.photo'),
    tracksWinMethod && i18n.t('app.winMethods.title'),
    !freeTables &&
      i18n.t('app.tieBreakers.summary', {
        names:
          activeTieBreakers(rules)
            .map((item) => i18n.t(`app.tieBreakers.names.${item}`))
            .join(', ') || i18n.t('app.tieBreakers.shared'),
      }),
    ...rules.ruleTags.map((tag) => i18n.t(`app.tournamentRules.${tag}`)),
    rules.maxBracket &&
      i18n.t('app.tournamentRules.upTo', {
        bracket: rules.maxBracket,
        name: i18n.t(`app.tournamentRules.names.${rules.maxBracket}`),
      }),
  ].filter(Boolean);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = String(values.get('name') ?? '').trim();
    if (!name) {
      setNameError(i18n.t('app.createTournament.nameRequired'));
      nameRef.current?.focus();
      return;
    }
    const companionUrl = companionLink(String(values.get('companionUrl') ?? ''));
    if (companionUrl === null) {
      setCompanionError(true);
      setShowMore(true);
      const form = event.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[name=companionUrl]')?.focus());
      return;
    }
    if (!validSize) return;
    setError('');
    setBusy(true);
    setCreationState('loading');
    try {
      // Al repetir se respeta lo del original aunque aún no se haya comprobado la base.
      const withPairs =
        inPairs &&
        fixedPairs &&
        (pairsReady || (source?.fixedPairs === true && (await fixedPairsReady())));
      const tournament = await createTournament({
        name,
        venueId: String(values.get('venueId') ?? '') || undefined,
        format: String(values.get('format') ?? ''),
        ...(withPairs ? { fixedPairs, pairs: copyPlayers ? repeat.pairs : [] } : {}),
        plannedRounds: Number(size.rounds),
        freeTables,
        maxPlayers: Number(size.maxPlayers),
        // En mesas libres no se piden: no hay que arrastrar lo escrito en «Por rondas».
        maxTables: freeTables
          ? automaticTableCount(Number(size.maxPlayers))
          : Number(size.maxTables),
        tracksKills,
        tracksFirstBlood,
        tracksWinMethod,
        winMethods: rules.winMethods,
        tieBreakers: rules.tieBreakers,
        maxBracket: rules.maxBracket,
        ruleTags: rules.ruleTags,
        companionUrl,
        isPublic: true,
        isListed: listed,
        players: copyPlayers ? repeat.manual : [],
      });
      // El torneo ya existe: si falla la foto se avisa y se puede agregar en Ajustes.
      const imageSaved =
        !image ||
        (await setTournamentImage(tournament.id, image).then(
          () => true,
          () => false,
        ));
      setCreationState('success');
      if (imageSaved) showToast(i18n.t('app.createTournament.created'));
      else showToast(i18n.t('app.createTournament.imageFailed'), true);
      window.setTimeout(() => navigate(`/tournaments/${tournament.id}`), 1200);
    } catch (reason) {
      setError(errorMessage(reason, tournamentLimitMessage()));
      setCreationState('idle');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout>
      <div className="new-tournament-page mx-auto max-w-3xl">
        <h1 className="mb-5 text-3xl font-black">{i18n.t('app.createTournament.title')}</h1>
        {source && (
          <p className="new-tournament-form__note mb-4">
            {i18n.t('app.createTournament.repeating', { name: source.name })}
          </p>
        )}
        <form noValidate onSubmit={submit} className={`${panel} new-tournament-form`}>
          {error && <Notice error>{error}</Notice>}
          <div className="new-tournament-form__details form-pairs">
            <label htmlFor="tournament-name">
              {i18n.t('app.common.name')}
              <input
                ref={nameRef}
                id="tournament-name"
                name="name"
                className={field}
                placeholder={i18n.t('app.createTournament.namePlaceholder')}
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? 'tournament-name-error' : undefined}
                onInput={() => setNameError('')}
              />
              {nameError && (
                <p id="tournament-name-error" className="app-field-error">
                  {nameError}
                </p>
              )}
            </label>
            <label htmlFor="tournament-format">
              {i18n.t('app.createTournament.format')}
              <FormatSelect
                id="tournament-format"
                name="format"
                initial={source?.format}
                onChange={setFormat}
              />
            </label>
          </div>

          {venues ? (
            <VenueSelect venues={venues} initial={source?.venueId} />
          ) : (
            <TournamentVenueField initial={source?.venueId} disabled={busy} />
          )}
          {offersPairs && (
            <section
              className="new-tournament-form__section"
              aria-labelledby="tournament-pairs-title"
            >
              <h2 id="tournament-pairs-title">{i18n.t('app.pairs.title')}</h2>
              <SegmentedChoice
                legend={i18n.t('app.pairs.title')}
                legendHidden
                value={fixedPairs ? 'fixed' : 'changing'}
                hint={i18n.t(`app.pairs.${fixedPairs ? 'fixedHint' : 'changingHint'}`)}
                disabled={busy}
                onChange={(value) => setFixedPairs(value === 'fixed')}
                options={[
                  { value: 'fixed', label: i18n.t('app.pairs.fixed'), icon: UsersRound },
                  { value: 'changing', label: i18n.t('app.pairs.changing'), icon: Shuffle },
                ]}
              />
            </section>
          )}
          <section className="new-tournament-form__section" aria-labelledby="tournament-mode-title">
            <h2 id="tournament-mode-title">{i18n.t('app.freeTables.mode')}</h2>
            <SegmentedChoice
              legend={i18n.t('app.freeTables.mode')}
              legendHidden
              value={freeTables ? 'free' : 'rounds'}
              hint={i18n.t(`app.freeTables.${freeTables ? 'nameHint' : 'byRoundsHint'}`)}
              disabled={busy}
              onChange={(mode) => setFreeTables(mode === 'free')}
              options={[
                {
                  value: 'rounds',
                  label: i18n.t('app.freeTables.byRounds'),
                  icon: ListOrdered,
                },
                { value: 'free', label: i18n.t('app.freeTables.name'), icon: Shuffle },
              ]}
            />
          </section>
          <section
            className="new-tournament-form__section"
            aria-labelledby="tournament-setup-title"
          >
            <h2 id="tournament-setup-title">
              {i18n.t(freeTables ? 'app.freeTables.size' : 'app.tournament.settingsSize')}
            </h2>
            <TournamentSizeFields
              value={size}
              onChange={setSize}
              freeTables={freeTables}
              pairs={pairsMode({ format, fixedPairs: offersPairs && fixedPairs })}
            />
          </section>

          {source && (repeat.manual.length > 0 || repeat.linked.length > 0) && (
            <section
              className="new-tournament-form__section new-tournament-form__repeat"
              aria-labelledby="tournament-repeat-title"
            >
              <h2 id="tournament-repeat-title">{i18n.t('app.createTournament.repeatTitle')}</h2>
              {repeat.manual.length > 0 && (
                <div className="new-tournament-form__switches">
                  <label className="tournament-rule tournament-rule--players">
                    <span className="tournament-rule__copy">
                      <Users aria-hidden />
                      <span>
                        <strong>
                          {i18n.t('app.createTournament.repeatPlayers', {
                            count: repeat.manual.length,
                            name: source.name,
                          })}
                        </strong>
                        <small>{repeat.manual.join(', ')}</small>
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={copyPlayers}
                      onChange={(event) => setCopyPlayers(event.target.checked)}
                    />
                  </label>
                </div>
              )}
              {repeat.linked.length > 0 && (
                <p className="new-tournament-form__note">
                  {i18n.t('app.createTournament.repeatLinked', {
                    count: repeat.linked.length,
                    names: new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
                      repeat.linked.map((player) => player.name),
                    ),
                  })}
                </p>
              )}
            </section>
          )}
          <MoreOptions
            summary={chosen.join(' · ') || i18n.t('app.createTournament.moreSummary')}
            open={showMore}
            onOpenChange={setShowMore}
          >
            <div className="new-tournament-form__more">
              <ImageField
                label={i18n.t('app.tournament.image')}
                value={image}
                busy={busy}
                onChange={setImage}
              />
              <div className="new-tournament-form__details">
                <TournamentVisibilityField listed={listed} disabled={busy} onChange={setListed} />
                <CompanionField
                  error={companionError}
                  disabled={busy}
                  onInput={() => setCompanionError(false)}
                />
              </div>
              <section
                className="new-tournament-form__section"
                aria-labelledby="tournament-rules-title"
              >
                <h2 id="tournament-rules-title">{i18n.t('app.createTournament.gameRules')}</h2>
                <HouseRulesFields value={rules} onChange={setRules} freeTables={freeTables} />
              </section>
            </div>
          </MoreOptions>

          <div className="new-tournament-form__actions">
            <Button
              type="button"
              variant="outline"
              className="app-button app-button--secondary"
              onClick={() => navigate('/dashboard/tournaments')}
            >
              {i18n.t('app.common.cancel')}
            </Button>
            <Button
              disabled={busy || creationState === 'success' || !validSize}
              className={primary}
              aria-busy={creationState === 'loading'}
              aria-label={
                creationState === 'loading' ? i18n.t('app.createTournament.creating') : undefined
              }
            >
              {creationState === 'loading' ? (
                <LoaderCircle size={16} className="action-feedback-button__loader" aria-hidden />
              ) : creationState === 'success' ? (
                <>
                  <Check size={16} aria-hidden />
                  <span aria-live="polite">{i18n.t('app.createTournament.created')}</span>
                </>
              ) : (
                i18n.t('app.createTournament.create')
              )}
            </Button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
