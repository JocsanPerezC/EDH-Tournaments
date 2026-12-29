import { lazy, Suspense, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircle } from 'lucide-react';
import { Accordion, AccordionItem } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { gsap, motionQuery, useGSAP } from '@/lib/appearance/gsap';

const FeedbackDialog = lazy(() =>
  import('@/features/landing/components/FeedbackDialog').then((module) => ({
    default: module.FeedbackDialog,
  })),
);

export function Faq() {
  const { t } = useTranslation();
  const sectionRef = useRef<HTMLElement>(null);
  const [asking, setAsking] = useState(false);
  const questions = [
    [t('landing.faq.accountQuestion'), t('landing.faq.accountAnswer')],
    [t('landing.faq.costQuestion'), t('landing.faq.costAnswer')],
    [t('landing.faq.scoringQuestion'), t('landing.faq.scoringAnswer')],
    [t('landing.faq.gameQuestion'), t('landing.faq.gameAnswer')],
    [t('landing.faq.shareQuestion'), t('landing.faq.shareAnswer')],
    [t('landing.faq.screenQuestion'), t('landing.faq.screenAnswer')],
  ];

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(motionQuery(), () => {
        gsap.from(['.faq-notebook header > *', '.faq-notebook__accordion details'], {
          autoAlpha: 0,
          y: 28,
          duration: 0.55,
          ease: 'power2.out',
          stagger: 0.08,
          scrollTrigger: { trigger: sectionRef.current, start: 'top 72%', once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} id="preguntas" className="faq-notebook">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-18 sm:grid-cols-[.75fr_1.25fr] sm:py-24">
        <header>
          <h2>{t('landing.faq.title')}</h2>
          <span>{t('landing.faq.description')}</span>
          {/* El contenedor es el que se anima: el botón tiene su propia transición. */}
          <div className="faq-notebook__ask">
            <Button variant="outline" aria-haspopup="dialog" onClick={() => setAsking(true)}>
              <MessageCircle aria-hidden="true" size={18} />
              {t('landing.feedback.open')}
            </Button>
          </div>
        </header>
        <div className="faq-notebook__accordion">
          <Accordion>
            {questions.map(([title, answer]) => (
              <AccordionItem key={title} title={title}>
                {answer}
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
      {asking && (
        <Suspense fallback={null}>
          <FeedbackDialog onClose={() => setAsking(false)} />
        </Suspense>
      )}
    </section>
  );
}
