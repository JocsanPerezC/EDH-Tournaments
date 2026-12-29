import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { OrganizerScene } from '@/features/landing/components/OrganizerScene';
import { PlayerScene } from '@/features/landing/components/PlayerScene';
import { useAuth } from '@/state/AuthContext';
import { gsap, motionQuery, useGSAP } from '@/lib/appearance/gsap';

/** Quien organiza y quien juega: lo que cada uno se lleva, con una escena propia. */
export function TwoSides() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const sectionRef = useRef<HTMLElement>(null);
  const organizer = [1, 2, 3, 4, 5].map((item) => t(`landing.sides.organizer${item}`));
  const player = [1, 2, 3, 4].map((item) => t(`landing.sides.player${item}`));

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(motionQuery(), () => {
        gsap.from('.sides-chat > *', {
          autoAlpha: 0,
          y: 18,
          duration: 0.45,
          ease: 'power2.out',
          stagger: 0.35,
          scrollTrigger: { trigger: '.sides-chat', start: 'top 75%', once: true },
        });
        gsap.from('.sides-ticket', {
          autoAlpha: 0,
          y: 40,
          rotation: 12,
          duration: 0.6,
          ease: 'back.out(1.6)',
          scrollTrigger: { trigger: '.sides-stage', start: 'top 70%', once: true },
        });
        gsap.from('.sides-player > *', {
          autoAlpha: 0,
          y: 28,
          rotation: -4,
          duration: 0.6,
          ease: 'back.out(1.6)',
          stagger: 0.12,
          scrollTrigger: { trigger: '.sides-player', start: 'top 70%', once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} id="para-quien" className="sides">
      <div className="sides__inner">
        <header className="sides__header">
          <h2>{t('landing.sides.title')}</h2>
          <p>{t('landing.sides.description')}</p>
        </header>
        <div className="sides__grid">
          <article className="sides__side sides__side--organizer">
            <OrganizerScene />
            <h3>{t('landing.sides.organizerTitle')}</h3>
            <ul className="sides__list">
              {organizer.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div className="landing-actions sides__actions">
              <Button asChild>
                <Link to={!loading && user ? '/dashboard' : '/trial'}>
                  {!loading && user
                    ? t('landing.navigation.dashboard')
                    : t('landing.navigation.organize')}
                </Link>
              </Button>
            </div>
          </article>
          <article className="sides__side sides__side--player">
            <PlayerScene />
            <h3>{t('landing.sides.playerTitle')}</h3>
            <ul className="sides__list">
              {player.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div className="landing-actions sides__actions">
              {!loading && user ? (
                <Button asChild>
                  <Link to="/unirse">{t('landing.navigation.join')}</Link>
                </Button>
              ) : (
                <Button asChild>
                  <Link to="/register">{t('landing.navigation.createAccount')}</Link>
                </Button>
              )}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
