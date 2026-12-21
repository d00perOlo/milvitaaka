import { useState } from 'react';
import { FIELD_TESTS, PROTOTYPE_EVOLUTION } from '../data/rations';
import { FieldManualGrain, FieldStamp } from './FieldManualPrimitives';
import { RevealGridItem, RevealHeading } from './Reveal';
import { TopographicBackground } from './TopographicBackground';

interface TestingSectionProps {
  compact?: boolean;
  onOpenFullTesting?: () => void;
}

export function TestingSection({
  compact = false,
  onOpenFullTesting,
}: TestingSectionProps) {
  const [selectedStageIndex, setSelectedStageIndex] = useState(
    PROTOTYPE_EVOLUTION.length - 1
  );

  const activeStage = PROTOTYPE_EVOLUTION[selectedStageIndex];

  return (
    <>
      {/* TESTED & REFINED */}
      <section
        id="tested-and-refined"
        className="relative overflow-hidden border-t border-[#F1EEE5]/10 bg-[#171816] py-16 sm:py-24 text-[#F1EEE5]"
      >
        <FieldManualGrain />
        <TopographicBackground variant="dark" />
        <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <RevealHeading>
                <div className="flex flex-wrap items-center gap-3">
                  <p className="type-kicker text-[#A3A39B]">
                    TESTED &amp; REFINED
                  </p>
                  <FieldStamp label="REV // 001" variant="dark" />
                </div>
                <h2 className="type-display-section mt-3 text-[#FFFFFF]">
                  Ewolucja od pierwszej próbki do wersji DROP 001
                </h2>
              </RevealHeading>
              <blockquote className="mt-6 border-t border-[#F1EEE5]/15 pt-5 type-prose-dark text-[15px] leading-[1.72] text-[#F1EEE5]/82 max-w-[42ch]">
                <span className="block">Testowaliśmy próbki.</span>
                <span className="block">Analizowaliśmy skład. Liczyliśmy kalorie.</span>
                <span className="block">Sprawdzaliśmy smak, wagę i&nbsp;praktyczność.</span>
                <span className="block">Poprawialiśmy każdy element.</span>
                <span className="mt-2 block font-medium text-[#FFFFFF]">
                  Aż doszliśmy do&nbsp;wersji, którą chcieliśmy zapakować.
                </span>
              </blockquote>
              {compact && onOpenFullTesting && (
                <button
                  type="button"
                  onClick={onOpenFullTesting}
                  className="mt-6 min-h-[42px] px-5 py-2.5 border border-[#F1EEE5]/35 text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE5] hover:bg-[#F1EEE5] hover:text-[#171816] transition-colors"
                >
                  Zobacz pełny dziennik testów
                </button>
              )}
            </div>

            <div className="lg:col-span-7">
              {/* Stage Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#F1EEE5]/15">
                {PROTOTYPE_EVOLUTION.map((stage, idx) => {
                  const isActive = idx === selectedStageIndex;
                  return (
                    <button
                      key={stage.version}
                      type="button"
                      onClick={() => setSelectedStageIndex(idx)}
                      className={`p-3.5 text-left transition-colors border-b sm:border-b-0 sm:border-r last:border-r-0 border-[#F1EEE5]/15 ${
                        isActive
                          ? 'bg-[#F1EEE5] text-[#171816]'
                          : 'bg-[#1F211E] text-[#A3A39B] hover:text-[#F1EEE5]'
                      }`}
                    >
                      <div className="type-mono-spec text-[10px] uppercase tracking-wider opacity-75">
                        {stage.date}
                      </div>
                      <div className="font-condensed mt-1 text-base font-medium">
                        {stage.version}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Stage Details */}
              <div className="border-x border-b border-[#F1EEE5]/15 bg-[#1F211E] p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#F1EEE5]/12 pb-3">
                  <h3 className="font-condensed text-2xl font-medium text-[#FFFFFF]">
                    {activeStage.title}
                  </h3>
                  <span className="type-mono-spec text-xs text-[#A3A39B]">
                    {activeStage.version} · {activeStage.date}
                  </span>
                </div>

                <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#F1EEE5]/85">
                  {activeStage.changes.map((change, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="type-mono-spec text-xs text-[#A3A39B] mt-0.5 tabular-nums">
                        0{i + 1}.
                      </span>
                      <span>{change}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 border-t border-[#F1EEE5]/12 pt-4 text-xs text-[#A3A39B]">
                  WYNIK ETAPU: <span className="text-[#F1EEE5]">{activeStage.outcome}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FIELD TEST */}
      <section
        id="field-test"
        className="relative overflow-hidden border-t border-[#242522]/10 dark:border-[#F1EEE5]/10 bg-[#F1EEE5] dark:bg-[#171816] py-16 sm:py-24 text-[#242522] dark:text-[#F1EEE5] transition-colors duration-200"
      >
        <FieldManualGrain />
        <TopographicBackground variant="light" />
        <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
          <RevealHeading>
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <p className="type-kicker text-[#77776F] dark:text-[#A3A39B]">
                    FIELD TEST
                  </p>
                  <FieldStamp label="FIELD // QC" />
                </div>
                <h2 className="type-display-section mt-2 text-[#242522] dark:text-[#F1EEE5]">
                  Warunki terenowe, czas działania i zmierzona praktyczność
                </h2>
              </div>
              <p className="type-prose max-w-md text-sm text-[#77776F] dark:text-[#A3A39B]">
                Zanim zatwierdziliśmy skład partii DROP 001, założenia receptur zestawów sprawdzono w trzech blokach testów terenowych (dane prototypowe).
              </p>
            </div>
          </RevealHeading>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {FIELD_TESTS.map((test, index) => (
              <RevealGridItem key={test.id} index={index}>
                <article className="flex h-full flex-col justify-between border border-[#242522]/12 dark:border-[#F1EEE5]/12 bg-[#FFFFFF] dark:bg-[#1F211E] p-6">
                  <div>
                    <div className="flex items-center justify-between border-b border-[#242522]/12 dark:border-[#F1EEE5]/12 pb-3 text-xs">
                      <span className="font-semibold text-[#242522] dark:text-[#F1EEE5]">{test.blockCode}</span>
                      <span className="text-[#77776F] dark:text-[#A3A39B]">{test.duration}</span>
                    </div>

                    <h3 className="font-condensed mt-3 text-xl font-medium text-[#242522] dark:text-[#F1EEE5]">
                      {test.location}
                    </h3>
                    <p className="mt-1 text-xs text-[#77776F] dark:text-[#A3A39B]">
                      Warunki: {test.conditions}
                    </p>

                    <dl className="mt-5 divide-y divide-[#242522]/10 dark:divide-[#F1EEE5]/10 border-y border-[#242522]/10 dark:border-[#F1EEE5]/10 text-xs tabular-nums">
                      {test.metrics.map((metric) => (
                        <div
                          key={metric.label}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <dt className="text-[#77776F] dark:text-[#A3A39B]">{metric.label}</dt>
                          <dd className="font-semibold text-[#242522] dark:text-[#F1EEE5] whitespace-nowrap shrink-0">
                            {metric.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
                    {test.finding}
                  </p>
                </article>
              </RevealGridItem>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
