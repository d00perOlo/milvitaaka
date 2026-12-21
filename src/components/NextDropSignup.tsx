import { FormEvent, useState } from 'react';
import { Check } from 'lucide-react';
import { FieldManualGrain, FieldStamp } from './FieldManualPrimitives';
import { RevealHeading } from './Reveal';
import { TopographicBackground } from './TopographicBackground';

export function NextDropSignup() {
  const [email, setEmail] = useState('');
  const [focus, setFocus] = useState('DROP 001 — PEŁNA OFERTA');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setStatus('loading');
    setMessage('');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, focus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus('error');
        setMessage(data.error || 'Nie udało się zapisać adresu.');
        return;
      }
      setStatus('success');
      setMessage(data.message || 'Zapisano na listę powiadomień MILVITA.');
      setEmail('');
    } catch {
      setStatus('error');
      setMessage('Błąd połączenia z serwerem. Spróbuj ponownie.');
    }
  };

  return (
    <section
      id="next-drop-section"
      className="relative overflow-hidden border-t border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#1F211E] py-16 sm:py-20 text-[#F1EEE5]"
    >
      <FieldManualGrain />
      <TopographicBackground variant="dark" />
      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <RevealHeading>
              <div className="flex flex-wrap items-center gap-3">
                <p className="type-kicker text-[#A3A39B]">
                  NEWSLETTER · POWIADOMIENIA DROP 001
                </p>
                <FieldStamp label="LOT 001" variant="dark" />
              </div>
              <h2 className="type-display-section mt-3 text-[#FFFFFF]">
                Informacje o dostępności partii i nowościach produktowych.
              </h2>
              <p className="type-prose-dark mt-4 max-w-lg text-sm sm:text-[15px] text-[#F1EEE5]/78">
                Pierwsza partia produkcyjna DROP 001 powstaje w&nbsp;ograniczonej liczbie zestawów. Zostaw adres e-mail, aby otrzymać powiadomienie o&nbsp;otwarciu pełnej dostępności oraz nowych wariantach.
              </p>
            </RevealHeading>
          </div>

          <div className="lg:col-span-6 border border-[#F1EEE5]/15 bg-[#171816] p-6 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="next-drop-focus"
                  className="block text-[11px] font-medium uppercase tracking-wider text-[#A3A39B]"
                >
                  Interesująca Cię linia produktów
                </label>
                <select
                  id="next-drop-focus"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] border border-[#F1EEE5]/20 bg-[#1F211E] px-3.5 py-2.5 text-xs text-[#F1EEE5] focus:border-[#F1EEE5] focus:outline-none"
                >
                  <option value="DROP 001 — PEŁNA OFERTA">DROP 001 — Pełna oferta racji</option>
                  <option value="MILVITA LIGHT 12H">MILVITA LIGHT 12H (Turkus)</option>
                  <option value="MILVITA CORE 24H">MILVITA CORE 24H (Szkarłat)</option>
                  <option value="MILVITA VEGE">MILVITA VEGE (Limonka)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="next-drop-email"
                  className="block text-[11px] font-medium uppercase tracking-wider text-[#A3A39B]"
                >
                  Adres e-mail
                </label>
                <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
                  <input
                    id="next-drop-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="twoj@adres.pl"
                    className="min-h-[44px] flex-1 border border-[#F1EEE5]/20 bg-[#1F211E] px-3.5 py-2.5 text-sm text-[#F1EEE5] placeholder:text-[#A3A39B]/55 focus:border-[#F1EEE5] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="min-h-[44px] px-6 py-2.5 bg-[#F1EEE5] text-xs font-semibold uppercase tracking-[0.14em] text-[#171816] hover:bg-[#FFFFFF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {status === 'loading' ? 'Zapisywanie...' : 'Zapisz się'}
                  </button>
                </div>
              </div>

              {status === 'success' && (
                <div className="flex items-center gap-2 border border-[#F1EEE5]/30 bg-[#171816] p-3 text-xs text-[#F1EEE5]">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{message}</span>
                </div>
              )}

              {status === 'error' && (
                <div className="border border-red-400/40 bg-red-950/40 p-3 text-xs text-red-300">
                  {message}
                </div>
              )}

              <p className="text-[11px] text-[#A3A39B]">
                Wyłącznie konkretne informacje o dostępności partii MILVITA. Możliwość wypisania w każdej chwili.
              </p>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
