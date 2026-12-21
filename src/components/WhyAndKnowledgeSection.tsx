import { useState } from 'react';
import { ArrowUpRight, BookOpen, ChevronDown, Flame, Layers, ShieldCheck, Timer, Weight } from 'lucide-react';
import { KNOWLEDGE_ARTICLES } from '../data/rations';
import { FieldManualGrain, FieldStamp } from './FieldManualPrimitives';
import {
  IngredientGlossarySection,
  IngredientGlossarySelectionRequest,
} from './IngredientGlossarySection';
import { RevealGridItem, RevealHeading } from './Reveal';
import { SurvivalTipsPanel } from './SurvivalTipsPanel';

export function WhyMilvitaSection() {
  const advantages = [
    {
      icon: ShieldCheck,
      title: 'Czysta baza surowców',
      body: 'Zero syropu glukozowego i zbędnych wypełniaczy. Dania oparte na strączkach, mięsie drobiowo-wołowym lub białkach roślinnych oraz orzechach.',
    },
    {
      icon: Flame,
      title: 'Wyliczony bilans kcal',
      body: 'Kontrolowany profil białek, węglowodanów złożonych i tłuszczów zweryfikowany współczynnikami Atwatera.',
    },
    {
      icon: Layers,
      title: 'Modułowa konstrukcja',
      body: 'Odrębne saszetki porcji, wielowarstwowy laminat z nacięciem pod rękawicę oraz zamykane przekąski do jedzenia w marszu.',
    },
    {
      icon: Weight,
      title: 'Gęstość energetyczna',
      body: 'Zoptymalizowana masa opakowania i wysokie zagęszczenie kalorii (do 4,5 kcal/g netto w pakietach LIGHT) oszczędzają miejsce w plecaku.',
    },
    {
      icon: Timer,
      title: 'Gotowość na zimno i ciepło',
      body: 'Każde danie zjesz prosto z saszetki w marszu lub podgrzejesz w 8–10 minut za pomocą bezpłomieniowego podgrzewacza FRH.',
    },
  ];

  return (
    <section
      id="why-milvita"
      className="relative overflow-hidden border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] py-16 sm:py-24 transition-colors duration-200"
    >
      <FieldManualGrain />
      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
        <RevealHeading>
          <div className="flex flex-col gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                  Dlaczego MILVITA
                </p>
                <FieldStamp label="SPEC // 05" />
              </div>
              <h2 className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]">
                Pięć filarów projektowych każdej racji
              </h2>
            </div>
            <p className="type-prose text-sm text-[#77776F] dark:text-[#A3A39B]">
              Inżynieria żywienia użytkowego: czystość receptur, odporność opakowania i&nbsp;przewidywalna energia pod obciążeniem.
            </p>
          </div>
        </RevealHeading>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-5">
          {advantages.map((adv, index) => {
            const Icon = adv.icon;
            return (
              <RevealGridItem
                key={adv.title}
                index={index}
                className={index === 4 ? 'md:col-span-2 lg:col-span-1' : undefined}
              >
                <div className="flex h-full flex-col justify-between border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/45 dark:bg-[#171816] p-5">
                  <div>
                    <div className="flex items-center justify-between text-[#77776F] dark:text-[#A3A39B]">
                      <Icon className="h-5 w-5 text-[#242522] dark:text-[#F1EEE5]" strokeWidth={1.6} />
                      <span className="type-mono-spec text-[11px]">0{index + 1}</span>
                    </div>
                    <h3 className="mt-4 text-lg font-medium leading-snug text-[#242522] dark:text-[#F1EEE5]">
                      {adv.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                      {adv.body}
                    </p>
                  </div>
                </div>
              </RevealGridItem>
            );
          })}
        </div>
      </div>
    </section>
  );
}

interface KnowledgeSectionProps {
  onOpenFullTesting: () => void;
  onOpenProduct?: (slug: string) => void;
  glossaryRequest?: IngredientGlossarySelectionRequest | null;
}

export function KnowledgeSection({
  onOpenFullTesting,
  onOpenProduct,
  glossaryRequest,
}: KnowledgeSectionProps) {
  const [expandedId, setExpandedId] = useState<string>(KNOWLEDGE_ARTICLES[0].id);

  const scrollToSubBlock = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const targetTop = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 76);
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  return (
    <section
      id="knowledge-guides"
      className="relative overflow-hidden border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#FFFFFF] dark:bg-[#1F211E] py-16 sm:py-24 transition-colors duration-200"
    >
      <FieldManualGrain />
      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
        <RevealHeading>
          <div className="flex flex-col gap-4 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                  Wiedza i poradniki
                </p>
                <FieldStamp label="FM // 01" />
              </div>
              <h2 className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]">
                Praktyczny przewodnik po żywieniu w terenie
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
              <button
                type="button"
                onClick={() => scrollToSubBlock('ingredient-glossary')}
                className="inline-flex min-h-[40px] items-center gap-1.5 bg-[#242522] dark:bg-[#F1EEE5] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF8F3] dark:text-[#171816] transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Słownik składników</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToSubBlock('survival-tips-panel')}
                className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.11em] text-[#242522] dark:text-[#F1EEE5] transition-colors hover:border-[#242522] dark:hover:border-[#F1EEE5] whitespace-nowrap shrink-0"
              >
                <span>Brief terenowy</span>
              </button>
              <button
                type="button"
                onClick={onOpenFullTesting}
                className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.11em] text-[#242522] dark:text-[#F1EEE5] transition-colors hover:border-[#242522] dark:hover:border-[#F1EEE5] whitespace-nowrap shrink-0"
              >
                <span>Testy terenowe</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </RevealHeading>

        <div
          id="knowledge-articles"
          className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3"
        >
          {KNOWLEDGE_ARTICLES.map((article, idx) => {
            const isOpen = expandedId === article.id;
            return (
              <RevealGridItem key={article.id} index={idx}>
                <article className="flex h-full flex-col justify-between border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/50 dark:bg-[#171816] p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <BookOpen className="h-3.5 w-3.5" />
                        {article.category}
                      </span>
                      <span className="type-mono-spec">{article.readTime}</span>
                    </div>

                    <h3 className="mt-3 text-xl font-medium leading-snug text-[#242522] dark:text-[#F1EEE5]">
                      {article.title}
                    </h3>

                    <p className="type-prose mt-3 text-sm text-[#77776F] dark:text-[#A3A39B]">
                      {article.summary}
                    </p>

                    {isOpen && (
                      <ul className="mt-4 space-y-2.5 border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-4 text-sm leading-relaxed text-[#242522]/85 dark:text-[#F1EEE5]/85">
                        {article.points.map((point, pIdx) => (
                          <li key={pIdx} className="flex items-start gap-2.5">
                            <span className="type-mono-spec text-[11px] text-[#77776F] dark:text-[#A3A39B] mt-1">
                              0{pIdx + 1}.
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedId(isOpen ? '' : article.id)}
                    className="mt-5 inline-flex min-h-[38px] items-center justify-between border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 pt-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#242522] dark:text-[#F1EEE5] hover:opacity-70 transition-opacity"
                  >
                    <span>{isOpen ? 'Zwiń notatkę techniczną' : 'Czytaj wskazówki'}</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </article>
              </RevealGridItem>
            );
          })}
        </div>

        {/* Interactive Ingredient Glossary */}
        <IngredientGlossarySection
          externalRequest={glossaryRequest}
          onOpenProduct={onOpenProduct}
        />

        {/* Daily Field Briefing */}
        <SurvivalTipsPanel />
      </div>
    </section>
  );
}
