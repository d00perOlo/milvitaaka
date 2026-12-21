import { jsPDF } from 'jspdf';
import { computeRationNutrition, RationProduct } from '../data/rations';

export interface KitPdfExportOptions {
  savedProducts: RationProduct[];
  quantities: Record<string, number>;
  baseGearKg: number;
}

interface PdfMacroEntry {
  label: string;
  dailyG: number;
  totalG: number;
  dailyKcal: number;
  totalKcal: number;
  energyPct: number;
  massPct: number;
  colorHex: string;
  rgb: [number, number, number];
}

const DIACRITIC_MAP: Record<string, string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
  Ą: 'A',
  Ć: 'C',
  Ę: 'E',
  Ł: 'L',
  Ń: 'N',
  Ó: 'O',
  Ś: 'S',
  Ź: 'Z',
  Ż: 'Z',
  '·': '-',
  '–': '-',
  '—': '-',
  '×': 'x',
  '„': '"',
  '”': '"',
};

function toPdfText(input: string): string {
  return input.replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ·–—×„”]/g, (ch) => DIACRITIC_MAP[ch] ?? ch);
}

function formatNum(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function renderMacroRadialChartDataUrl(
  macros: PdfMacroEntry[],
  dailyKcal: number
): string | null {
  if (typeof document === 'undefined') return null;

  const width = 760;
  const height = 520;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Clean crisp background
  ctx.fillStyle = '#FAF9F5';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(36, 37, 34, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  // Header inside chart frame
  ctx.fillStyle = '#242522';
  ctx.font = '600 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ROZKŁAD MAKROSKŁADNIKÓW (24H)', 28, 42);

  ctx.fillStyle = '#77776F';
  ctx.font = '500 16px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('% ENERGII (KCAL)', width - 28, 42);

  // Concentric radial rings (outer -> inner: Carbs, Protein, Fat)
  const cx = 230;
  const cy = 285;
  const radii = [164, 126, 88];
  const ringWidth = 24;
  const startAngle = -Math.PI / 2;

  macros.forEach((macro, idx) => {
    const r = radii[idx] ?? 80;
    const pct = Math.max(0, Math.min(100, macro.energyPct));

    // Background track
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(36, 37, 34, 0.09)';
    ctx.lineWidth = ringWidth;
    ctx.lineCap = 'butt';
    ctx.stroke();

    // Active arc
    if (pct > 0) {
      const endAngle = startAngle + (Math.PI * 2 * pct) / 100;
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAngle, endAngle);
      ctx.strokeStyle = macro.colorHex;
      ctx.lineWidth = ringWidth;
      ctx.lineCap = 'butt';
      ctx.stroke();
    }
  });

  // Center readout
  ctx.textAlign = 'center';
  ctx.fillStyle = '#77776F';
  ctx.font = '600 15px sans-serif';
  ctx.fillText('DOBA 24H', cx, cy - 18);

  ctx.fillStyle = '#242522';
  ctx.font = '700 34px monospace';
  ctx.fillText(formatNum(dailyKcal), cx, cy + 16);

  ctx.fillStyle = '#77776F';
  ctx.font = '500 15px monospace';
  ctx.fillText('kcal / 24h', cx, cy + 40);

  // Right side legend rows inside chart image
  const legendX = 438;
  let legendY = 148;

  macros.forEach((macro) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(legendX, legendY, 294, 92);
    ctx.strokeStyle = 'rgba(36, 37, 34, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(legendX, legendY, 294, 92);

    // Color square
    ctx.fillStyle = macro.colorHex;
    ctx.fillRect(legendX + 16, legendY + 18, 16, 16);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#242522';
    ctx.font = '700 18px sans-serif';
    ctx.fillText(macro.label.toUpperCase(), legendX + 42, legendY + 32);

    ctx.textAlign = 'right';
    ctx.fillStyle = macro.colorHex;
    ctx.font = '700 20px monospace';
    ctx.fillText(`${macro.energyPct}%`, legendX + 278, legendY + 32);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#242522';
    ctx.font = '600 17px monospace';
    ctx.fillText(`${formatNum(macro.dailyG)} g / 24h`, legendX + 16, legendY + 62);

    ctx.fillStyle = '#77776F';
    ctx.font = '500 14px monospace';
    ctx.fillText(
      `(${formatNum(macro.dailyKcal)} kcal · zestaw: ${formatNum(macro.totalG)} g)`,
      legendX + 16,
      legendY + 82
    );

    legendY += 108;
  });

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function exportKitSummaryPdf({
  savedProducts,
  quantities,
  baseGearKg,
}: KitPdfExportOptions): void {
  const activeItems = savedProducts
    .map((product) => {
      const qty = Math.max(0, quantities[product.id] ?? 1);
      const nut = computeRationNutrition(product);
      const unitOverheadG = Math.max(0, nut.grossWeightG - nut.netFoodWeightG);
      return {
        product,
        qty,
        kcal: nut.kcal * qty,
        kj: nut.kj * qty,
        proteinG: nut.proteinG * qty,
        carbsG: nut.carbsG * qty,
        fatG: nut.fatG * qty,
        fiberG: nut.fiberG * qty,
        netG: nut.netFoodWeightG * qty,
        overheadG: unitOverheadG * qty,
        grossG: nut.grossWeightG * qty,
        hours: product.durationHours * qty,
        pricePln: product.pricePln * qty,
      };
    })
    .filter((entry) => entry.qty > 0);

  if (activeItems.length === 0) return;

  const totalUnits = activeItems.reduce((sum, i) => sum + i.qty, 0);
  const totalHours = activeItems.reduce((sum, i) => sum + i.hours, 0);
  const totalKcal = activeItems.reduce((sum, i) => sum + i.kcal, 0);
  const totalKj = activeItems.reduce((sum, i) => sum + i.kj, 0);
  const totalProteinG = activeItems.reduce((sum, i) => sum + i.proteinG, 0);
  const totalCarbsG = activeItems.reduce((sum, i) => sum + i.carbsG, 0);
  const totalFatG = activeItems.reduce((sum, i) => sum + i.fatG, 0);
  const totalFiberG = activeItems.reduce((sum, i) => sum + i.fiberG, 0);
  const rationsNetG = activeItems.reduce((sum, i) => sum + i.netG, 0);
  const rationsOverheadG = activeItems.reduce((sum, i) => sum + i.overheadG, 0);
  const rationsGrossG = activeItems.reduce((sum, i) => sum + i.grossG, 0);
  const totalPricePln = activeItems.reduce((sum, i) => sum + i.pricePln, 0);

  const rationsNetKg = rationsNetG / 1000;
  const rationsGrossKg = rationsGrossG / 1000;
  const totalPackKg = rationsGrossKg + baseGearKg;
  const kcalPerKgRations = rationsGrossKg > 0 ? Math.round(totalKcal / rationsGrossKg) : 0;
  const gramsPer100Kcal = totalKcal > 0 ? Math.round((rationsGrossG / totalKcal) * 100) : 0;

  const dailyFactor = totalHours > 0 ? 24 / totalHours : 0;
  const dailyKcal = Math.round(totalKcal * dailyFactor);
  const dailyProteinG = Math.round(totalProteinG * dailyFactor);
  const dailyCarbsG = Math.round(totalCarbsG * dailyFactor);
  const dailyFatG = Math.round(totalFatG * dailyFactor);

  const safeKcal = totalKcal > 0 ? totalKcal : 1;
  const proteinPct = Math.round(((totalProteinG * 4) / safeKcal) * 100);
  const fatPct = Math.round(((totalFatG * 9) / safeKcal) * 100);
  const carbsPct = Math.max(0, 100 - proteinPct - fatPct);

  const totalMacroG = Math.max(1, totalCarbsG + totalProteinG + totalFatG);
  const carbsMassPct = Math.round((totalCarbsG / totalMacroG) * 100);
  const proteinMassPct = Math.round((totalProteinG / totalMacroG) * 100);
  const fatMassPct = Math.max(0, 100 - carbsMassPct - proteinMassPct);

  const macros: PdfMacroEntry[] = [
    {
      label: 'Weglowodany (Carbs)',
      dailyG: dailyCarbsG,
      totalG: totalCarbsG,
      dailyKcal: dailyCarbsG * 4,
      totalKcal: totalCarbsG * 4,
      energyPct: carbsPct,
      massPct: carbsMassPct,
      colorHex: '#DC2626',
      rgb: [220, 38, 38],
    },
    {
      label: 'Bialko (Protein)',
      dailyG: dailyProteinG,
      totalG: totalProteinG,
      dailyKcal: dailyProteinG * 4,
      totalKcal: totalProteinG * 4,
      energyPct: proteinPct,
      massPct: proteinMassPct,
      colorHex: '#14B8A6',
      rgb: [20, 184, 166],
    },
    {
      label: 'Tluszcze (Fat)',
      dailyG: dailyFatG,
      totalG: totalFatG,
      dailyKcal: dailyFatG * 9,
      totalKcal: totalFatG * 9,
      energyPct: fatPct,
      massPct: fatMassPct,
      colorHex: '#84CC16',
      rgb: [132, 204, 22],
    },
  ];

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const todayIso = new Date().toISOString().slice(0, 10);

  // Subtle paper canvas background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Top tactical header bar
  doc.setFillColor(36, 37, 34);
  doc.rect(margin, 12, contentWidth, 24, 'F');

  doc.setTextColor(241, 238, 229);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('MILVITA // MY KIT SPECIFICATION SHEET', margin + 5, 19);

  doc.setFontSize(15);
  doc.text('PODSUMOWANIE ZESTAWU RACJI TERENOWYCH', margin + 5, 28);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.text(`DATA: ${todayIso}`, pageWidth - margin - 5, 19, { align: 'right' });
  doc.text(
    `AUTONOMIA: ${totalHours}H (${(totalHours / 24).toFixed(1)} x 24H)`,
    pageWidth - margin - 5,
    28,
    { align: 'right' }
  );

  let y = 42;

  // 4-Column Summary Strip
  const kpiWidth = contentWidth / 4;
  const kpis = [
    {
      label: 'PAKIETY / CZAS',
      value: `${totalUnits} szt. / ${totalHours}h`,
      sub: `${activeItems.length} warianty`,
    },
    {
      label: 'LACZNA ENERGIA',
      value: `${formatNum(totalKcal)} kcal`,
      sub: `${formatNum(dailyKcal)} kcal / 24h`,
    },
    {
      label: 'CALKOWITA WAGA',
      value: `${totalPackKg.toFixed(2)} kg`,
      sub: `racje ${rationsGrossKg.toFixed(2)} + gear ${baseGearKg.toFixed(1)} kg`,
    },
    {
      label: 'WARTOSC ZESTAWU',
      value: `${formatNum(totalPricePln)} PLN`,
      sub: `${formatNum(totalKj)} kJ`,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * kpiWidth;
    doc.setFillColor(247, 245, 240);
    doc.setDrawColor(210, 208, 200);
    doc.rect(x, y, kpiWidth, 20, 'FD');

    doc.setTextColor(119, 119, 111);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.text(kpi.label, x + 3, y + 5.5);

    doc.setTextColor(36, 37, 34);
    doc.setFont('courier', 'bold');
    doc.setFontSize(10.5);
    doc.text(kpi.value, x + 3, y + 12.2);

    doc.setTextColor(100, 100, 94);
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.2);
    doc.text(kpi.sub, x + 3, y + 17.5);
  });

  y += 25;

  // Energy deficit warning if < 2000 kcal
  if (totalKcal < 2000) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(217, 119, 6);
    doc.rect(margin, y, contentWidth, 12, 'FD');

    doc.setTextColor(146, 64, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(
      `UWAGA - NIEDOBOR ENERGETYCZNY ZESTAWU: ${formatNum(totalKcal)} / 2 000 kcal (brakuje ${formatNum(2000 - totalKcal)} kcal).`,
      margin + 4,
      y + 7.5
    );
    y += 17;
  }

  // Macro-Nutrient Radial Chart & Daily Breakdown
  const chartDataUrl = renderMacroRadialChartDataUrl(macros, dailyKcal);
  if (chartDataUrl) {
    const chartHeightMm = 76;
    doc.addImage(chartDataUrl, 'PNG', margin, y, contentWidth, chartHeightMm);
    y += chartHeightMm + 6;
  } else {
    // Fallback vector macro summary if canvas unavailable
    doc.setDrawColor(200, 198, 190);
    doc.rect(margin, y, contentWidth, 34, 'D');
    doc.setTextColor(36, 37, 34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('ROZKLAD MAKROSKLADNIKOW (DOBA 24H / CALY ZESTAW)', margin + 4, y + 7);
    macros.forEach((m, i) => {
      doc.setFont('courier', 'normal');
      doc.setFontSize(8.5);
      doc.text(
        `${m.label}: ${m.energyPct}% kcal | ${formatNum(m.dailyG)} g/24h | zestaw: ${formatNum(m.totalG)} g`,
        margin + 4,
        y + 14 + i * 6
      );
    });
    y += 40;
  }

  // Total Weight & Pack Impact Section
  doc.setFillColor(247, 245, 240);
  doc.setDrawColor(205, 203, 195);
  doc.rect(margin, y, contentWidth, 26, 'FD');

  doc.setTextColor(36, 37, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('SPECYFIKACJA WAGI I GESTOSCI ENERGETYCZNEJ', margin + 4, y + 6.5);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Zywnosc netto: ${rationsNetKg.toFixed(2)} kg   |   Opakowanie / FRH / akcesoria: ${formatNum(rationsOverheadG)} g   |   Racje brutto: ${rationsGrossKg.toFixed(2)} kg`,
    margin + 4,
    y + 13.5
  );
  doc.text(
    `Ekwipunek bazowy: ${baseGearKg.toFixed(1)} kg   |   Calkowita waga plecaka: ${totalPackKg.toFixed(2)} kg   |   Wydajnosc: ${formatNum(kcalPerKgRations)} kcal/kg (${gramsPer100Kcal} g / 100 kcal)`,
    margin + 4,
    y + 20.5
  );

  y += 32;

  // Itemized Ration Kit Table Header
  doc.setTextColor(36, 37, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('SKLAD WYBRANEGO ZESTAWU RACJI', margin, y);
  y += 3.5;

  // Table column header bar
  doc.setFillColor(36, 37, 34);
  doc.rect(margin, y, contentWidth, 8, 'F');
  doc.setTextColor(241, 238, 229);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);

  const colX = {
    name: margin + 3,
    qty: margin + 62,
    hours: margin + 78,
    kcal: margin + 95,
    macros: margin + 118,
    weight: margin + 153,
    price: pageWidth - margin - 3,
  };

  doc.text('PRODUKT / SKU', colX.name, y + 5.2);
  doc.text('ILOSC', colX.qty, y + 5.2);
  doc.text('CZAS', colX.hours, y + 5.2);
  doc.text('ENERGIA', colX.kcal, y + 5.2);
  doc.text('W / B / T (G)', colX.macros, y + 5.2);
  doc.text('BRUTTO', colX.weight, y + 5.2);
  doc.text('CENA', colX.price, y + 5.2, { align: 'right' });

  y += 8;

  activeItems.forEach((entry, idx) => {
    if (y > pageHeight - 30) {
      doc.addPage();
      y = 18;
    }

    const rowHeight = 12;
    if (idx % 2 === 1) {
      doc.setFillColor(249, 248, 245);
      doc.rect(margin, y, contentWidth, rowHeight, 'F');
    }
    doc.setDrawColor(225, 223, 216);
    doc.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);

    doc.setTextColor(36, 37, 34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text(toPdfText(entry.product.name), colX.name, y + 5);

    doc.setTextColor(119, 119, 111);
    doc.setFont('courier', 'normal');
    doc.setFontSize(7);
    doc.text(toPdfText(entry.product.sku), colX.name, y + 9.5);

    doc.setTextColor(36, 37, 34);
    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    doc.text(`${entry.qty}x`, colX.qty, y + 7);
    doc.text(`${entry.hours}h`, colX.hours, y + 7);
    doc.text(`${formatNum(entry.kcal)} kcal`, colX.kcal, y + 7);

    doc.setFont('courier', 'normal');
    doc.text(
      `${formatNum(entry.carbsG)}/${formatNum(entry.proteinG)}/${formatNum(entry.fatG)}`,
      colX.macros,
      y + 7
    );
    doc.text(`${(entry.grossG / 1000).toFixed(2)} kg`, colX.weight, y + 7);

    doc.setFont('courier', 'bold');
    doc.text(`${formatNum(entry.pricePln)} PLN`, colX.price, y + 7, { align: 'right' });

    y += rowHeight;
  });

  // Totals Footer Row
  doc.setFillColor(241, 238, 229);
  doc.setDrawColor(36, 37, 34);
  doc.rect(margin, y, contentWidth, 9, 'FD');

  doc.setTextColor(36, 37, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('RAZEM ZESTAW', colX.name, y + 6);

  doc.setFont('courier', 'bold');
  doc.text(`${totalUnits}x`, colX.qty, y + 6);
  doc.text(`${totalHours}h`, colX.hours, y + 6);
  doc.text(`${formatNum(totalKcal)} kcal`, colX.kcal, y + 6);
  doc.text(
    `${formatNum(totalCarbsG)}/${formatNum(totalProteinG)}/${formatNum(totalFatG)}`,
    colX.macros,
    y + 6
  );
  doc.text(`${rationsGrossKg.toFixed(2)} kg`, colX.weight, y + 6);
  doc.text(`${formatNum(totalPricePln)} PLN`, colX.price, y + 6, { align: 'right' });

  y += 14;

  // Additional fiber & macro notes
  doc.setTextColor(100, 100, 94);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.text(
    `Blonnik lacznie: ${formatNum(totalFiberG)} g   |   Wspolczynniki: Bialko 4 kcal/g, Weglowodany 4 kcal/g, Tluszcze 9 kcal/g`,
    margin,
    y
  );

  // Page footer
  doc.setDrawColor(215, 213, 205);
  doc.line(margin, pageHeight - 16, pageWidth - margin, pageHeight - 16);
  doc.setTextColor(119, 119, 111);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(
    'MILVITA · Dokument wygenerowany z widoku My Kit do druku i planowania wyprawy',
    margin,
    pageHeight - 10
  );
  doc.setFont('courier', 'normal');
  doc.text('STRONA 1 / 1', pageWidth - margin, pageHeight - 10, { align: 'right' });

  doc.save(`milvita-my-kit-${todayIso}.pdf`);
}
