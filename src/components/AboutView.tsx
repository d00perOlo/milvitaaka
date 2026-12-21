import { Moon, Sun } from 'lucide-react';
import { SYSTEM_EDITORIAL_IMAGE } from '../data/rations';
import { FieldManualGrain, FieldStamp } from './FieldManualPrimitives';

export type ThemeMode = 'day' | 'blackout';

interface AboutViewProps {
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onGoToShop: () => void;
  onGoToTesting: () => void;
}

export function AboutView({
  themeMode,
  onChangeTheme,
  onGoToShop,
  onGoToTesting,
}: AboutViewProps) {
  const pillars = [
    {
      index: '01.',
      title: 'Zero pustych wypełniaczy',
      body: 'Nie pakujemy tanich cukrów prostych ani zbędnego powietrza. Każdy gram w saszetce ma uzasadnienie kaloryczne, białkowe lub elektrolitowe.',
    },
    {
      index: '02.',
      title: 'Gotowość w temperaturach ujemnych',
      body: 'Batony i czekolada są komponowane tak, aby nie twardniały na kamień przy -10°C. Dania retortowe można spożyć bezpośrednio bez gotowania.',
    },
    {
      index: '03.',
      title: 'Opakowania klasy barierowej',
      body: 'Matowy laminat wielowarstwowy odporny na przetarcie o skałę i zawilgocenie. Nacięcia otwierania działają pewnie w grubych rękawicach.',
    },
    {
      index: '04.',
      title: 'Przejrzysta partia DROP 001',
      body: 'Startujemy od trzech dopracowanych racji (LIGHT 12H, CORE 24H i VEGE) zamiast szerokiego katalogu przypadkowych przekąsek.',
    },
  ];

  return (
    <div className="relative overflow-hidden bg-[#F1EEE5] dark:bg-[#171816] text-[#242522] dark:text-[#F1EEE5] pb-20 transition-colors duration-200">
      <FieldManualGrain />
      <div className="relative z-10 mx-auto max-w-6xl px-5 pt-12 sm:px-6 sm:pt-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                  O MARCE MILVITA · PROJEKT DROP 001
                </p>
                <FieldStamp label="DOC // 001" />
              </div>
              <h1 className="type-display-hero mt-3 text-[#242522] dark:text-[#F1EEE5]">
                Każdy element ma swoje zadanie. Każda kaloria ma znaczenie.
              </h1>
              <p className="type-prose mt-6 text-[#77776F] dark:text-[#A3A39B]">
                MILVITA powstała z&nbsp;prostego powodu: większość dostępnych racji przetrwania smakuje jak kompromis albo waży zbyt dużo w&nbsp;stosunku do&nbsp;oferowanej energii. Zamiast budować kolejną linię gadżetów taktycznych, zaprojektowaliśmy system żywieniowy oparty na&nbsp;twardej matematyce bilansu energetycznego i&nbsp;praktyczności w&nbsp;terenie.
              </p>
              <p className="mt-5 border-t border-[#242522]/15 dark:border-[#F1EEE5]/15 pt-4 type-kicker text-[#242522] dark:text-[#F1EEE5]">
                Koncepcja premierowa · Kolekcja DROP 001
              </p>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onGoToShop}
                className="min-h-[44px] px-6 py-2.5 bg-[#242522] dark:bg-[#F1EEE5] text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity"
              >
                Zobacz racje Drop 001
              </button>
              <button
                type="button"
                onClick={onGoToTesting}
                className="min-h-[44px] px-6 py-2.5 border border-[#242522]/30 dark:border-[#F1EEE5]/30 text-xs font-semibold uppercase tracking-[0.14em] text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors"
              >
                Przeczytaj raport z testów
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <figure className="h-full flex flex-col justify-between overflow-hidden border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E]">
              <div className="aspect-[3/2] w-full overflow-hidden bg-[#06181A]">
                <img
                  src={SYSTEM_EDITORIAL_IMAGE}
                  alt="Nowy system opakowań Deep Petrol (#07545A) wszystkich trzech linii MILVITA: LIGHT 12H, CORE 24H oraz VEGE"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
              <figcaption className="border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 px-4 py-2.5 text-[11px] text-[#77776F] dark:text-[#A3A39B]">
                Zintegrowany system opakowań Deep Petrol (LIGHT 12H · CORE 24H · VEGE) · Kolekcja DROP 001
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Blackout / Night Operations Theme Switch Panel */}
        <section
          aria-label="Przełącznik trybu wizualnego"
          className="mt-14 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-6 sm:p-8"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                KONFIGURACJA INTERFEJSU · TRYB PRACY POLOWEJ
              </p>
              <h2 className="font-condensed mt-2 text-2xl sm:text-3xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                Tryb Dzienny / Blackout (Night Operations)
              </h2>
              <p className="type-prose mt-2 text-sm text-[#77776F] dark:text-[#A3A39B]">
                Przełącz cały sklep pomiędzy jasną estetyką Warm Ivory (#F1EEE5 / #242522) a trybem nocnym o niskim olśnieniu (Soft Black #171816 / Warm Ivory #F1EEE5) przeznaczonym do przeglądania po zmroku.
              </p>
            </div>

            <div
              role="group"
              aria-label="Wybór motywu kolorystycznego"
              className="grid grid-cols-1 gap-2 sm:grid-cols-2 shrink-0"
            >
              <button
                type="button"
                aria-pressed={themeMode === 'day'}
                onClick={() => onChangeTheme('day')}
                className={`flex min-h-[48px] items-center justify-center gap-2.5 border px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] transition-colors whitespace-nowrap shrink-0 ${
                  themeMode === 'day'
                    ? 'border-[#242522] bg-[#242522] text-[#F1EEE5]'
                    : 'border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-transparent text-[#242522] dark:text-[#F1EEE5]/85 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                }`}
              >
                <Sun className="h-4 w-4" />
                <span>Dzień · Warm Ivory</span>
              </button>

              <button
                type="button"
                aria-pressed={themeMode === 'blackout'}
                onClick={() => onChangeTheme('blackout')}
                className={`flex min-h-[48px] items-center justify-center gap-2.5 border px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] transition-colors whitespace-nowrap shrink-0 ${
                  themeMode === 'blackout'
                    ? 'border-[#F1EEE5] bg-[#171816] text-[#F1EEE5]'
                    : 'border-[#242522]/25 dark:border-[#F1EEE5]/25 bg-transparent text-[#242522] dark:text-[#F1EEE5]/85 hover:border-[#242522] dark:hover:border-[#F1EEE5]'
                }`}
              >
                <Moon className="h-4 w-4" />
                <span>Blackout / Night Ops</span>
              </button>
            </div>
          </div>
        </section>

        {/* Unified MILVITA Packaging Architecture Matrix */}
        <section
          aria-label="System identyfikacji linii MILVITA"
          className="mt-12 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-6 sm:p-8"
        >
          <div className="border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-4">
            <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
              SYSTEM WIZUALNY · JEDNA MARKA, TRZY LINIE
            </p>
            <h2 className="font-condensed mt-1.5 text-2xl sm:text-3xl font-medium text-[#242522] dark:text-[#F1EEE5]">
              Jedno logo MILVITA. Identyczny układ. Rozróżnienie wyłącznie akcentem.
            </h2>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                line: 'MILVITA LIGHT 12H',
                colorName: 'Turkusowy (#14B8A6) · baza Deep Petrol',
                hex: '#14B8A6',
                character: 'Lekkość, mobilność, szybka energia w ruchu',
              },
              {
                line: 'MILVITA CORE 24H',
                colorName: 'Pomarańczowy (#FF6B00) · baza Deep Petrol',
                hex: '#FF6B00',
                character: 'Wytrzymałość, pełne zabezpieczenie, całodobowa wydajność (24H)',
              },
              {
                line: 'MILVITA VEGE',
                colorName: 'Limonkowy (#B6FF00) · baza Deep Petrol',
                hex: '#B6FF00',
                character: 'Roślinność, świeżość, naturalna energia terenowa',
              },
            ].map((item) => (
              <div
                key={item.line}
                className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#F1EEE5]/50 dark:bg-[#171816] p-5"
              >
                <div className="h-[3px] w-full" style={{ backgroundColor: item.hex }} />
                <div className="font-condensed mt-4 text-xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                  {item.line}
                </div>
                <div className="mt-1 type-mono-spec text-[11px] uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
                  Akcent: {item.colorName}
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                  {item.character}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 4 Engineering Principles */}
        <div className="mt-12 grid grid-cols-1 gap-6 border-t border-[#242522]/15 dark:border-[#F1EEE5]/15 pt-12 md:grid-cols-2">
          {pillars.map((pillar) => (
            <div
              key={pillar.index}
              className="border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-6"
            >
              <div className="type-mono-spec text-xs font-medium text-[#77776F] dark:text-[#A3A39B]">
                {pillar.index}
              </div>
              <h2 className="font-condensed mt-2 text-2xl font-medium leading-tight text-[#242522] dark:text-[#F1EEE5]">
                {pillar.title}
              </h2>
              <p className="type-prose mt-2.5 text-sm text-[#77776F] dark:text-[#A3A39B]">
                {pillar.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
