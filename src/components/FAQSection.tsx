import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Minus, Plus } from 'lucide-react';
import { FieldManualGrain, FieldStamp } from './FieldManualPrimitives';
import { RevealHeading } from './Reveal';

export interface FAQItem {
  id: string;
  topic: 'TRWAŁOŚĆ' | 'PRZYGOTOWANIE' | 'UŻYCIE AWARYJNE' | 'DROP 001';
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FAQItem[] = [
  {
    id: 'faq-shelf-life',
    topic: 'TRWAŁOŚĆ',
    question: 'Jaki jest okres trwałości racji MILVITA i w jakich warunkach należy je przechowywać?',
    answer:
      'Racje CORE 24H oraz VEGE posiadają projektowy okres przydatności do spożycia wynoszący 36 miesięcy, a pakiet LIGHT 12H — do 48 miesięcy dzięki sterylizacji retortowej i wielowarstwowym laminatom barierowym. Zestawy należy przechowywać w suchym miejscu, w zakresie temperatur od -15°C do +30°C, z dala od długotrwałej ekspozycji powyżej +40°C.',
  },
  {
    id: 'faq-cold-prep',
    topic: 'PRZYGOTOWANIE',
    question: 'Czy dania główne wymagają gotowania lub dostępu do ognia w terenie?',
    answer:
      'Nie. Wszystkie dania główne w saszetkach retortowych są w pełni ugotowane i sterylizowane termicznie w opakowaniu. Można je zjeść bezpośrednio po otwarciu na zimno, podgrzać w naczyniu na palniku lub skorzystać z dołączonych bezpłomieniowych podgrzewaczy chemicznych Aidpol Speedy Hot / FRH (we wszystkich trzech racjach: LIGHT 12H, CORE 24H oraz VEGE), które potrzebują jedynie niewielkiej ilości dowolnej wody.',
  },
  {
    id: 'faq-frh-winter',
    topic: 'PRZYGOTOWANIE',
    question: 'Jak zachowuje się racja i podgrzewacz FRH przy temperaturach poniżej zera?',
    answer:
      'Batony proteinowe, daktyle oraz tortille komponowane są tak, aby zachowywały elastyczność w niskich temperaturach. Reakcja chemiczna podgrzewacza Aidpol Speedy Hot startuje również przy mrozie, o ile użyta woda jest w stanie ciekłym.',
  },
  {
    id: 'faq-water',
    topic: 'PRZYGOTOWANIE',
    question: 'Ile wody potrzeba do wykorzystania wszystkich elementów jednej racji?',
    answer:
      'Dania retortowe nie wymagają dolewania wody do samego jedzenia. Woda jest potrzebna wyłącznie do rozpuszczenia napojów izotonicznych, kawy/herbaty, owsianki oraz aktywacji podgrzewacza Aidpol Speedy Hot (ok. 500 ml w pakietach LIGHT 12H i VEGE oraz ok. 750 ml w racji CORE 24H). LIGHT 12H i VEGE zawierają po 1 tabletce Aquatabs (na 1 litr wody), a CORE 24H — 2 tabletki (na 2 litry).',
  },
  {
    id: 'faq-emergency',
    topic: 'UŻYCIE AWARYJNE',
    question: 'Który zestaw wybrać na wyjazd jedno- lub kilkudniowy?',
    answer:
      'W ofercie znajdują się dokładnie trzy zestawy: całodobowa racja MILVITA CORE 24H (~1,80 kg netto / 3200–3500 kcal) na pełną dobę lub wielodniowe wyjścia w wielopakach, lekka MILVITA LIGHT 12H (~1,05 kg netto, 2084 kcal) na szybkie przejścia oraz w 100% roślinna MILVITA VEGE (~1,05 kg netto, 2084 kcal) na 12 godzin aktywności.',
  },
  {
    id: 'faq-nutrition',
    topic: 'DROP 001',
    question: 'Skąd pochodzą wartości kaloryczne i makroskładniki podane przy produktach?',
    answer:
      'Wszystkie dane energetyczne (kcal i kJ), białko, węglowodany, tłuszcze oraz błonnik zostały wyliczone spójnie z receptur i gramatury poszczególnych komponentów zgodnie ze współczynnikami Atwatera. Dla partii prototypowej DROP 001 mają one charakter projektowy przed końcowymi badaniami laboratoryjnymi.',
  },
];

export function FAQSection() {
  const [openIds, setOpenIds] = useState<string[]>(['faq-shelf-life']);
  const [topicFilter, setTopicFilter] = useState<string>('WSZYSTKIE');
  const prefersReducedMotion = useReducedMotion();

  const topics = ['WSZYSTKIE', 'TRWAŁOŚĆ', 'PRZYGOTOWANIE', 'UŻYCIE AWARYJNE', 'DROP 001'];

  const visibleItems =
    topicFilter === 'WSZYSTKIE'
      ? FAQ_ITEMS
      : FAQ_ITEMS.filter((item) => item.topic === topicFilter);

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allVisibleOpen =
    visibleItems.length > 0 && visibleItems.every((item) => openIds.includes(item.id));

  const toggleAllVisible = () => {
    if (allVisibleOpen) {
      const visibleSet = new Set(visibleItems.map((i) => i.id));
      setOpenIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setOpenIds((prev) => Array.from(new Set([...prev, ...visibleItems.map((i) => i.id)])));
    }
  };

  return (
    <section
      id="faq-section"
      className="relative overflow-hidden border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#F1EEE5] dark:bg-[#171816] py-16 sm:py-24 text-[#242522] dark:text-[#F1EEE5] transition-colors duration-200"
    >
      <FieldManualGrain />
      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
        <div className="flex flex-col gap-5 border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-6 md:flex-row md:items-end md:justify-between">
          <RevealHeading>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                  Pytania techniczne i FAQ
                </p>
                <FieldStamp label="DOC // FAQ" />
              </div>
              <h2 className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]">
                Trwałość, przygotowanie w terenie i przechowywanie
              </h2>
            </div>
          </RevealHeading>

          <button
            type="button"
            onClick={toggleAllVisible}
            className="self-start md:self-auto min-h-[38px] px-4 py-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 text-xs font-medium uppercase tracking-wider text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
          >
            {allVisibleOpen ? 'Zwiń wszystkie' : 'Rozwiń wszystkie'}
          </button>
        </div>

        {/* Topic Filter Tabs */}
        <div className="mt-6 flex flex-wrap gap-1.5">
          {topics.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setTopicFilter(topic)}
              className={`min-h-[36px] px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-wider border transition-colors whitespace-nowrap shrink-0 ${
                topicFilter === topic
                  ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                  : 'border-[#242522]/18 dark:border-[#F1EEE5]/18 bg-[#FFFFFF] dark:bg-[#1F211E] text-[#242522] dark:text-[#F1EEE5]/85 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
              }`}
            >
              {topic}
            </button>
          ))}
        </div>

        {/* Accordion List */}
        <div className="mt-6 divide-y divide-[#242522]/12 dark:divide-[#F1EEE5]/12 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]">
          {visibleItems.map((item, index) => {
            const isOpen = openIds.includes(item.id);
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${item.id}`}
                  onClick={() => toggleItem(item.id)}
                  className="flex w-full items-start justify-between gap-4 py-5 px-4 sm:px-6 text-left transition-colors hover:bg-[#F1EEE5]/50 dark:hover:bg-[#171816]/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#77776F] dark:text-[#A3A39B]">
                      <span className="tabular-nums type-mono-spec">
                        {String(index + 1).padStart(2, '0')}.
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.topic}</span>
                    </div>
                    <span className="font-condensed mt-1 block text-lg sm:text-xl font-medium leading-snug text-[#242522] dark:text-[#F1EEE5]">
                      {item.question}
                    </span>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center border transition-colors ${
                      isOpen
                        ? 'border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816]'
                        : 'border-[#242522]/25 dark:border-[#F1EEE5]/25 text-[#242522] dark:text-[#F1EEE5]'
                    }`}
                  >
                    {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`faq-panel-${item.id}`}
                      initial={prefersReducedMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
                      animate={
                        prefersReducedMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }
                      }
                      exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{
                        duration: prefersReducedMotion ? 0 : 0.25,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-5 sm:px-6 sm:pr-16">
                        <p className="type-prose max-w-3xl text-sm sm:text-[15px] text-[#77776F] dark:text-[#A3A39B]">
                          {item.answer}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* Quick Reference Bar */}
        <div className="mt-6 flex flex-col gap-3 border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF]/70 dark:bg-[#1F211E]/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 text-xs">
          <span className="text-[#5E5E56] dark:text-[#A3A39B]">
            Szukasz szczegółowych wartości odżywczych lub konfiguratora zapasu?
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('ingredient-glossary');
                if (el) {
                  window.scrollTo({
                    top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 76),
                    behavior: 'smooth',
                  });
                }
              }}
              className="font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] underline underline-offset-4 hover:opacity-75"
            >
              Słownik składników
            </button>
            <span className="text-[#242522]/25 dark:text-[#F1EEE5]/25" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('system-workspace');
                if (el) {
                  window.scrollTo({
                    top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 76),
                    behavior: 'smooth',
                  });
                }
              }}
              className="font-semibold uppercase tracking-[0.1em] text-[#242522] dark:text-[#F1EEE5] underline underline-offset-4 hover:opacity-75"
            >
              Narzędzia konfiguracji
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
