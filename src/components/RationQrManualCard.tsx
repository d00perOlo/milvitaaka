import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { BookOpen, Check, Copy, Download, QrCode } from 'lucide-react';
import { RationProduct } from '../data/rations';

interface RationQrManualCardProps {
  product: RationProduct;
  onOpenManual: (slug: string) => void;
}

export function buildFieldManualUrl(slug: string): string {
  if (typeof window === 'undefined') {
    return `https://milvita.pl/#/instrukcja/${slug}`;
  }
  return `${window.location.origin}${window.location.pathname}#/instrukcja/${slug}`;
}

export function RationQrSvg({
  value,
  size = 112,
  label,
}: {
  value: string;
  size?: number;
  label: string;
}) {
  const matrix = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const cells: { x: number; y: number }[] = [];
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.modules.get(row, col)) {
          cells.push({ x: col, y: row });
        }
      }
    }
    return { count, cells };
  }, [value]);

  const quietZone = 2;
  const viewSize = matrix.count + quietZone * 2;

  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      shapeRendering="crispEdges"
      className="block shrink-0"
    >
      <rect x={0} y={0} width={viewSize} height={viewSize} fill="#FFFFFF" />
      {matrix.cells.map((cell, idx) => (
        <rect
          key={idx}
          x={cell.x + quietZone}
          y={cell.y + quietZone}
          width={1}
          height={1}
          fill="#171816"
        />
      ))}
    </svg>
  );
}

export function RationQrManualCard({
  product,
  onOpenManual,
}: RationQrManualCardProps) {
  const [copied, setCopied] = useState(false);
  const [qrPngUrl, setQrPngUrl] = useState<string>('');

  const manualUrl = useMemo(() => buildFieldManualUrl(product.slug), [product.slug]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(manualUrl, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#171816',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrPngUrl(url);
      })
      .catch(() => {
        if (active) setQrPngUrl('');
      });

    return () => {
      active = false;
    };
  }, [manualUrl]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(manualUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback: navigate directly if clipboard API is unavailable
      onOpenManual(product.slug);
    }
  };

  return (
    <div className="mt-4 border border-[#242522]/15 dark:border-[#F1EEE5]/15 bg-[#FFFFFF] dark:bg-[#1F211E] p-4 sm:p-5">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        {/* Scannable QR Code Frame (always crisp dark-on-white quiet zone) */}
        <button
          type="button"
          onClick={() => onOpenManual(product.slug)}
          aria-label={`Otwórz Cyfrową Instrukcję Polową dla ${product.name}`}
          className="group self-start shrink-0 border border-[#242522]/20 bg-[#FFFFFF] p-2.5 transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5]"
        >
          <RationQrSvg
            value={manualUrl}
            size={112}
            label={`Kod QR do Cyfrowej Instrukcji Polowej dla ${product.name} (${product.sku})`}
          />
          <div className="mt-2 flex items-center justify-between border-t border-[#242522]/12 pt-1.5 font-mono text-[9px] uppercase tracking-wider text-[#242522]">
            <span>{product.sku}</span>
            <QrCode className="h-3 w-3 opacity-70" aria-hidden="true" />
          </div>
        </button>

        {/* Copy & Actions */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77776F] dark:text-[#A3A39B]">
            <span
              className="inline-block h-2 w-2 shrink-0"
              style={{ backgroundColor: product.accentColor }}
              aria-hidden="true"
            />
            <span>Cyfrowa Instrukcja Polowa · QR</span>
          </div>

          <h2 className="mt-1 text-lg font-medium text-[#242522] dark:text-[#F1EEE5]">
            Instrukcja przygotowania i&nbsp;przechowywania
          </h2>

          <p className="mt-1.5 text-xs leading-relaxed text-[#77776F] dark:text-[#A3A39B]">
            Zeskanuj kod na opakowaniu lub otwórz podręcznik cyfrowy dla{' '}
            <strong className="text-[#242522] dark:text-[#F1EEE5]">{product.name}</strong>:
            procedury FRH / na zimno, dawkowanie wody ({product.waterRequiredMl} ml) oraz zakres
            przechowywania ({product.shelfLifeMonths} mies.).
          </p>

          <div className="mt-2.5 truncate font-mono text-[11px] text-[#77776F] dark:text-[#A3A39B]">
            #/instrukcja/{product.slug}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenManual(product.slug)}
              className="inline-flex min-h-[40px] items-center gap-2 bg-[#242522] dark:bg-[#F1EEE5] px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Otwórz instrukcję polową</span>
            </button>

            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3.5 py-2 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#14B8A6]" aria-hidden="true" />
                  <span>Skopiowano link</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kopiuj link</span>
                </>
              )}
            </button>

            {qrPngUrl && (
              <a
                href={qrPngUrl}
                download={`milvita-${product.sku.toLowerCase()}-qr.png`}
                className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#242522]/25 dark:border-[#F1EEE5]/25 px-3.5 py-2 text-xs font-medium text-[#242522] dark:text-[#F1EEE5] hover:border-[#242522] dark:hover:border-[#F1EEE5] transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pobierz QR</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
