import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '100kb' }));

interface NewsletterEntry {
  email: string;
  focus: string;
  createdAt: string;
}

interface OrderLineItem {
  variantId: string;
  sku: string;
  title: string;
  quantity: number;
  unitPricePln: number;
}

interface ShopifyOrderRecord {
  orderNumber: string;
  shopifyCheckoutId: string;
  customer: {
    fullName: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
  };
  shippingMethod: 'inpost' | 'courier' | 'pickup';
  items: OrderLineItem[];
  subtotalPln: number;
  shippingPln: number;
  totalPln: number;
  createdAt: string;
  status: string;
}

const newsletterSubscribers: NewsletterEntry[] = [];
const orders: ShopifyOrderRecord[] = [];
let orderCounter = 1041;

type SurvivalTipTopic = 'all' | 'nutrition' | 'hydration' | 'field-prep';

interface SurvivalTipItem {
  id: string;
  category: string;
  title: string;
  insight: string;
  fieldAction: string;
}

interface GroundingSource {
  title: string;
  uri: string;
  domain: string;
}

interface DailySurvivalTipsPayload {
  dateKey: string;
  topic: SurvivalTipTopic;
  updatedAt: string;
  nextUpdateAt: string;
  model: string;
  grounded: boolean;
  searchQueries: string[];
  tips: SurvivalTipItem[];
  sources: GroundingSource[];
  cached: boolean;
}

const SURVIVAL_TIPS_CACHE_FILE = path.join(os.tmpdir(), 'milvita-survival-tips-cache.json');
const dailySurvivalTipsCache = new Map<string, DailySurvivalTipsPayload>();
const inFlightSurvivalRequests = new Map<string, Promise<DailySurvivalTipsPayload>>();
let quotaCooldownUntil = 0;

function hydrateDiskSurvivalCache(todayKey: string): void {
  try {
    if (!fs.existsSync(SURVIVAL_TIPS_CACHE_FILE)) return;
    const raw = fs.readFileSync(SURVIVAL_TIPS_CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, DailySurvivalTipsPayload>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [key, entry] of Object.entries(parsed)) {
      if (entry && entry.dateKey === todayKey && Array.isArray(entry.tips) && entry.tips.length > 0) {
        dailySurvivalTipsCache.set(key, entry);
      }
    }
  } catch {
    // Ignore unreadable or corrupted temp cache
  }
}

function persistDiskSurvivalCache(todayKey: string): void {
  try {
    const out: Record<string, DailySurvivalTipsPayload> = {};
    for (const [key, entry] of dailySurvivalTipsCache.entries()) {
      if (entry.dateKey === todayKey) {
        out[key] = entry;
      }
    }
    fs.writeFileSync(SURVIVAL_TIPS_CACHE_FILE, JSON.stringify(out), 'utf8');
  } catch {
    // Non-fatal if temp directory is read-only
  }
}

hydrateDiskSurvivalCache(new Date().toISOString().slice(0, 10));

function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function getNextUtcMidnightIso(date = new Date()): string {
  const next = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1, 0, 0, 0)
  );
  return next.toISOString();
}

const CANONICAL_SKU_PRICES_PLN: Record<string, number> = {
  'MV-D1-ENG': 69,
  'MV-D1-24H': 129,
  'MV-D1-FLD': 79,
  'MV-ADD-BAR-CORE': 10,
  'MV-ADD-BAR-VEGE': 11,
  'MV-ADD-CORE-BEEF': 26,
  'MV-ADD-VEGE-CHILI': 24,
};

const BYOR_SKU_REGEX = /^MV-BYOR-(12H|24H|48H)-[A-Z0-9]{1,8}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_STORED_SUBSCRIBERS = 2000;
const MAX_STORED_ORDERS = 500;
const REFRESH_COOLDOWN_MS = 60_000;
const QUOTA_COOLDOWN_MS = 45_000;

class UpstreamSurvivalTipsError extends Error {
  statusCode: number;
  isQuota: boolean;

  constructor(message: string, statusCode: number, isQuota = false) {
    super(message);
    this.statusCode = statusCode;
    this.isQuota = isQuota;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getUpstreamErrorText(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try {
    return JSON.stringify(err);
  } catch {
    return 'Unknown Gemini API error';
  }
}

function isQuotaOrRateLimitError(err: unknown): boolean {
  const msg = getUpstreamErrorText(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Too Many Requests') ||
    msg.includes('quota')
  );
}

function isTransientUpstreamError(err: unknown): boolean {
  const msg = getUpstreamErrorText(err);
  return isQuotaOrRateLimitError(err) || msg.includes('503') || msg.includes('UNAVAILABLE');
}

function isAuthError(err: unknown): boolean {
  const msg = getUpstreamErrorText(err);
  return (
    msg.includes('403') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('API key not valid')
  );
}

function parseSafeHttpUrl(rawUri: string): { safeUri: string; domain: string } | null {
  try {
    const parsed = new URL(rawUri);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return {
      safeUri: parsed.href,
      domain: parsed.hostname.replace(/^www\./, ''),
    };
  } catch {
    return null;
  }
}

function normalizeSurvivalTopic(raw: unknown): SurvivalTipTopic {
  if (raw === 'nutrition' || raw === 'hydration' || raw === 'field-prep') {
    return raw;
  }
  return 'all';
}

function parseSurvivalTipsFromText(rawText: string): SurvivalTipItem[] {
  const tips: SurvivalTipItem[] = [];
  const blockRegex = /\[TIP\s*\d+\]([\s\S]*?)\[\/TIP\s*\d+\]/gi;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(rawText)) !== null) {
    const block = match[1].trim();
    const catMatch = block.match(/KATEGORIA:\s*(.+)/i);
    const titleMatch = block.match(/TYTU[LŁ]:\s*(.+)/i);
    const insightMatch = block.match(
      /WSKAZ[OÓ]WKA:\s*([\s\S]*?)(?=\n\s*PRAKTYKA TERENOWA:|$)/i
    );
    const actionMatch = block.match(/PRAKTYKA TERENOWA:\s*([\s\S]*?)$/i);

    const title = titleMatch?.[1]?.trim();
    const insight = insightMatch?.[1]?.replace(/\s+/g, ' ').trim();
    const fieldAction = actionMatch?.[1]?.replace(/\s+/g, ' ').trim();
    const category = catMatch?.[1]?.trim() || 'Ekspertyza terenowa';

    if (title && insight) {
      tips.push({
        id: `tip-${tips.length + 1}`,
        category,
        title,
        insight,
        fieldAction:
          fieldAction ||
          'Stosuj podczas planowania porcji i nawodnienia przed wyjściem w teren.',
      });
    }
  }

  if (tips.length > 0) {
    return tips.slice(0, 4);
  }

  // Fallback parser if the model uses markdown headings
  const sections = rawText
    .split(/\n(?=#{2,3}\s+)/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const sec of sections) {
    const lines = sec.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const heading = lines[0].replace(/^#{1,4}\s*/, '').replace(/^\d+[.)]\s*/, '').trim();
    const body = lines.slice(1).join(' ').replace(/\*\*/g, '').trim();
    if (heading && body) {
      tips.push({
        id: `tip-${tips.length + 1}`,
        category: 'Porada terenowa',
        title: heading,
        insight: body,
        fieldAction: 'Uwzględnij w planowaniu ekwipunku i bilansu energetycznego racji.',
      });
    }
  }

  if (tips.length > 0) {
    return tips.slice(0, 4);
  }

  const cleaned = rawText.replace(/\*\*/g, '').trim();
  if (!cleaned) return [];
  return [
    {
      id: 'tip-1',
      category: 'Żywienie i przygotowanie w terenie',
      title: 'Aktualne rekomendacje ekspertów',
      insight: cleaned,
      fieldAction: 'Wykorzystaj wskazówki przy kompletowaniu racji MILVITA przed trasą.',
    },
  ];
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, brand: 'MILVITA', drop: 'DROP 001' });
});

app.get('/api/survival-tips', async (req, res) => {
  const topic = normalizeSurvivalTopic(req.query.topic);
  const forceRefresh = req.query.refresh === '1';
  const now = new Date();
  const todayKey = getUtcDateKey(now);
  const cacheKey = `${todayKey}:${topic}`;

  // Purge stale previous-day cache entries so daily updates stay fresh
  let purged = false;
  for (const [key, value] of dailySurvivalTipsCache.entries()) {
    if (value.dateKey !== todayKey) {
      dailySurvivalTipsCache.delete(key);
      purged = true;
    }
  }
  if (purged) {
    persistDiskSurvivalCache(todayKey);
  }

  const cachedEntry = dailySurvivalTipsCache.get(cacheKey);
  if (cachedEntry) {
    const cacheAgeMs = now.getTime() - new Date(cachedEntry.updatedAt).getTime();
    if (!forceRefresh || (Number.isFinite(cacheAgeMs) && cacheAgeMs < REFRESH_COOLDOWN_MS)) {
      res.json({ ...cachedEntry, cached: true });
      return;
    }
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error:
        'Brak klucza GEMINI_API_KEY w panelu Settings > Secrets. Skonfiguruj klucz, aby pobierać codzienne wskazówki.',
    });
    return;
  }

  if (Date.now() < quotaCooldownUntil && !cachedEntry) {
    res.status(429).json({
      error:
        'Przekroczono limit zapytań Gemini API (429). Przejście na plan płatny zwiększa limit — możesz wybrać klucz z włączonymi rozliczeniami w panelu Settings > Secrets i spróbować ponownie za kilkanaście sekund.',
    });
    return;
  }

  const topicPromptFocus: Record<SurvivalTipTopic, string> = {
    all: 'Obejmij 4 kluczowe obszary: (1) bilans kaloryczny i makroskładniki w marszu/mrozie, (2) nawodnienie i elektrolity w terenie, (3) bezpieczne przygotowanie posiłków bez ognia i uzdatnianie wody, (4) pakowanie, kontrola masy oraz rotacja zapasu.',
    nutrition:
      'Skup się w 4 wskazówkach na żywieniu terenowym i sportowym w warunkach outdoor/górskich: gęstość energetyczna tłuszczów i węglowodanów złożonych, żywienie w niskich temperaturach, zapobieganie hipoglikemii wysiłkowej i regeneracja białkowa.',
    hydration:
      'Skup się w 4 wskazówkach na nawodnieniu terenowym i awaryjnym: sód/potas/magnez w wysiłku, rozpuszczanie elektrolitów w zimnej wodzie, metody uzdatniania wody w terenie (tabletki chlorowe/NaDCC, filtracja, gotowanie) oraz zapobieganie odwodnieniu na wysokości i mrozie.',
    'field-prep':
      'Skup się w 4 wskazówkach na przygotowaniu ekwipunku żywieniowego w terenie: obsługa dań gotowych na zimno i podgrzewaczy bezpłomieniowych (FRH), pakowanie o niskiej masie, przechowywanie w mrozie/upale i minimalizacja odpadów na szlaku.',
  };

  const prompt = [
    `Data wydania dziennego: ${todayKey}.`,
    'Opracuj aktualne zalecenia ekspertów dietetyki sportowej/outdoorowej, ratownictwa górskiego oraz medycyny pola dotyczące żywienia w terenie i przygotowania posiłków wyprawowych.',
    topicPromptFocus[topic],
    'Napisz dokładnie 4 konkretne, zwięzłe, sprawdzone merytorycznie wskazówki po polsku, w profesjonalnym tonie bez sloganów marketingowych.',
    'Sformatuj każdą wskazówkę dokładnie według poniższego wzorca (od [TIP 1] do [TIP 4]):',
    '[TIP 1]',
    'KATEGORIA: krótka nazwa kategorii (2-3 słowa)',
    'TYTUL: konkretny tytuł wskazówki',
    'WSKAZOWKA: 2-3 zwięzłe zdania z konkretnymi liczbami, temperaturami lub mechanizmem fizjologicznym',
    'PRAKTYKA TERENOWA: 1 krótkie zdanie jak zastosować to bezpośrednio w plecaku / z racją terenową',
    '[/TIP 1]',
  ].join('\n');

  const existingInFlight = inFlightSurvivalRequests.get(cacheKey);
  if (existingInFlight) {
    try {
      const payload = await existingInFlight;
      res.json({ ...payload, cached: true });
      return;
    } catch (err) {
      if (err instanceof UpstreamSurvivalTipsError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(502).json({
        error: 'Nie udało się pobrać aktualnych wskazówek terenowych. Spróbuj ponownie za chwilę.',
      });
      return;
    }
  }

  const fetchPromise = (async (): Promise<DailySurvivalTipsPayload> => {
    const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const attempts: Array<{
      model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
      useSearch: boolean;
      useLowThinking: boolean;
      delayBeforeMs: number;
    }> = [
      { model: 'gemini-4-hydrogen', useSearch: true, useLowThinking: true, delayBeforeMs: 0 },
      { model: 'gemini-4-hydrogen', useSearch: true, useLowThinking: true, delayBeforeMs: 900 },
      { model: 'gemini-3.1-flash-lite', useSearch: true, useLowThinking: false, delayBeforeMs: 600 },
      { model: 'gemini-4-hydrogen', useSearch: false, useLowThinking: true, delayBeforeMs: 500 },
      { model: 'gemini-3.1-flash-lite', useSearch: false, useLowThinking: false, delayBeforeMs: 500 },
    ];

    let lastError: unknown = null;

    for (const attempt of attempts) {
      if (attempt.delayBeforeMs > 0) {
        await sleep(attempt.delayBeforeMs);
      }

      try {
        const response = await ai.models.generateContent({
          model: attempt.model,
          contents: prompt,
          config: {
            systemInstruction: attempt.useSearch
              ? 'Jesteś starszym technologiem żywności terenowej i specjalistą medycyny górskiej. Odpowiadaj wyłącznie na podstawie aktualnej wiedzy naukowej i wyszukanych źródeł Google Search. Pisz po polsku, precyzyjnie i bez pustych sloganów.'
              : 'Jesteś starszym technologiem żywności terenowej i specjalistą medycyny górskiej. Odpowiadaj na podstawie rzetelnej wiedzy naukowej o fizjologii wysiłku i żywieniu terenowym. Pisz po polsku, precyzyjnie i bez pustych sloganów.',
            ...(attempt.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
            ...(attempt.useLowThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });

        const rawText = response.text ?? '';
        const tips = parseSurvivalTipsFromText(rawText);

        if (tips.length === 0) {
          throw new UpstreamSurvivalTipsError(
            'Nie udało się przetworzyć odpowiedzi modelu. Spróbuj ponownie.',
            502
          );
        }

        const groundingMeta = attempt.useSearch
          ? response.candidates?.[0]?.groundingMetadata
          : undefined;
        const rawChunks = groundingMeta?.groundingChunks ?? [];
        const seenUrls = new Set<string>();
        const sources: GroundingSource[] = [];

        for (const chunk of rawChunks) {
          const rawUri = chunk.web?.uri;
          if (!rawUri) continue;
          const safe = parseSafeHttpUrl(rawUri);
          if (!safe || seenUrls.has(safe.safeUri)) continue;
          seenUrls.add(safe.safeUri);
          sources.push({
            title: chunk.web?.title?.trim().slice(0, 140) || safe.domain,
            uri: safe.safeUri,
            domain: safe.domain,
          });
        }

        const searchQueries = Array.isArray(groundingMeta?.webSearchQueries)
          ? groundingMeta.webSearchQueries.filter(
              (q): q is string => typeof q === 'string' && q.length > 0
            )
          : [];

        const payload: DailySurvivalTipsPayload = {
          dateKey: todayKey,
          topic,
          updatedAt: new Date().toISOString(),
          nextUpdateAt: getNextUtcMidnightIso(now),
          model: attempt.model,
          grounded: attempt.useSearch && sources.length > 0,
          searchQueries,
          tips,
          sources: sources.slice(0, 6),
          cached: false,
        };

        quotaCooldownUntil = 0;
        dailySurvivalTipsCache.set(cacheKey, payload);
        persistDiskSurvivalCache(todayKey);
        return payload;
      } catch (err) {
        lastError = err;
        if (isAuthError(err)) {
          throw new UpstreamSurvivalTipsError(
            'Klucz GEMINI_API_KEY jest nieprawidłowy lub nieaktywny. Zweryfikuj go w panelu Settings > Secrets.',
            403
          );
        }
        if (isTransientUpstreamError(err)) {
          continue;
        }
        throw err;
      }
    }

    if (isQuotaOrRateLimitError(lastError)) {
      quotaCooldownUntil = Date.now() + QUOTA_COOLDOWN_MS;
      throw new UpstreamSurvivalTipsError(
        'Przekroczono limit zapytań Gemini API (429 — RESOURCE_EXHAUSTED). Przejście na plan płatny zwiększa limit — możesz wybrać klucz z włączonymi rozliczeniami w panelu Settings > Secrets.',
        429,
        true
      );
    }

    throw lastError instanceof Error
      ? lastError
      : new UpstreamSurvivalTipsError(
          'Nie udało się pobrać aktualnych wskazówek terenowych. Spróbuj ponownie za chwilę.',
          502
        );
  })();

  inFlightSurvivalRequests.set(cacheKey, fetchPromise);

  try {
    const payload = await fetchPromise;
    res.json(payload);
  } catch (err) {
    if (err instanceof UpstreamSurvivalTipsError) {
      if (err.isQuota) {
        console.warn(`[survival-tips] quota/rate-limit reached (${err.statusCode}) for topic=${topic}`);
      } else {
        console.warn(`[survival-tips] upstream status=${err.statusCode} for topic=${topic}`);
      }
      res.status(err.statusCode).json({ error: err.message });
      return;
    }

    const rawMsg = getUpstreamErrorText(err);
    console.warn('[survival-tips] unexpected upstream failure:', rawMsg.slice(0, 240));
    res.status(502).json({
      error: 'Nie udało się pobrać aktualnych wskazówek z Gemini API. Spróbuj ponownie za chwilę.',
    });
  } finally {
    inFlightSurvivalRequests.delete(cacheKey);
  }
});

app.post('/api/newsletter', (req, res) => {
  const email =
    typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 160) : '';
  const focus =
    typeof req.body?.focus === 'string' ? req.body.focus.trim().slice(0, 60) || 'DROP 001' : 'DROP 001';

  if (!email || !EMAIL_REGEX.test(email)) {
    res.status(400).json({ error: 'Podaj poprawny adres e-mail.' });
    return;
  }

  const existing = newsletterSubscribers.find((entry) => entry.email === email);
  if (existing) {
    res.json({
      subscribed: true,
      alreadyRegistered: true,
      message: 'Ten adres jest już wpisany na listę powiadomień NEXT DROP.',
    });
    return;
  }

  if (newsletterSubscribers.length >= MAX_STORED_SUBSCRIBERS) {
    newsletterSubscribers.shift();
  }

  newsletterSubscribers.push({
    email,
    focus,
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({
    subscribed: true,
    alreadyRegistered: false,
    message: 'Zapisano do powiadomień NEXT DROP (DROP 001).',
    count: newsletterSubscribers.length,
  });
});

app.post('/api/shopify/checkout', (req, res) => {
  const { customer, shippingMethod, items } = req.body ?? {};

  const fullName = typeof customer?.fullName === 'string' ? customer.fullName.trim().slice(0, 120) : '';
  const email =
    typeof customer?.email === 'string' ? customer.email.trim().toLowerCase().slice(0, 160) : '';
  const phone = typeof customer?.phone === 'string' ? customer.phone.trim().slice(0, 40) : '';
  const address = typeof customer?.address === 'string' ? customer.address.trim().slice(0, 180) : '';
  const city = typeof customer?.city === 'string' ? customer.city.trim().slice(0, 100) : '';
  const postalCode =
    typeof customer?.postalCode === 'string' ? customer.postalCode.trim().slice(0, 24) : '';

  if (!fullName || !email || !address || !postalCode) {
    res.status(400).json({ error: 'Uzupełnij wszystkie wymagane dane dostawy.' });
    return;
  }

  if (!EMAIL_REGEX.test(email)) {
    res.status(400).json({ error: 'Podaj poprawny adres e-mail odbiorcy.' });
    return;
  }

  if (!Array.isArray(items) || items.length === 0 || items.length > 25) {
    res.status(400).json({ error: 'Koszyk jest pusty lub przekracza dopuszczalny limit pozycji.' });
    return;
  }

  const validItems: OrderLineItem[] = [];
  for (const rawItem of items) {
    if (!rawItem || typeof rawItem !== 'object') {
      res.status(400).json({ error: 'Nieprawidłowy format pozycji zamówienia.' });
      return;
    }

    const sku = String(rawItem.sku || '').trim().slice(0, 64);
    const variantId = String(rawItem.variantId || '').trim().slice(0, 120);
    const title = String(rawItem.title || '').trim().slice(0, 160);
    const quantity = Number(rawItem.quantity);

    if (!sku || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      res.status(400).json({ error: 'Nieprawidłowa ilość lub kod SKU produktu.' });
      return;
    }

    let authoritativeUnitPrice: number;
    if (Object.prototype.hasOwnProperty.call(CANONICAL_SKU_PRICES_PLN, sku)) {
      authoritativeUnitPrice = CANONICAL_SKU_PRICES_PLN[sku];
    } else if (BYOR_SKU_REGEX.test(sku)) {
      const requestedPrice = Number(rawItem.unitPricePln);
      if (!Number.isFinite(requestedPrice) || requestedPrice < 20 || requestedPrice > 5000) {
        res.status(400).json({ error: 'Nieprawidłowa cena konfiguracji własnej.' });
        return;
      }
      authoritativeUnitPrice = Math.round(requestedPrice);
    } else {
      res.status(400).json({ error: `Nierozpoznany kod SKU produktu: ${sku}` });
      return;
    }

    validItems.push({
      variantId,
      sku,
      title: title || sku,
      quantity,
      unitPricePln: authoritativeUnitPrice,
    });
  }

  const subtotalPln = validItems.reduce(
    (sum, item) => sum + item.unitPricePln * item.quantity,
    0
  );

  const method: 'inpost' | 'courier' | 'pickup' =
    shippingMethod === 'courier' || shippingMethod === 'pickup' ? shippingMethod : 'inpost';

  const freeThreshold = 250;
  const shippingPln =
    method === 'pickup' ? 0 : subtotalPln >= freeThreshold ? 0 : method === 'courier' ? 22 : 16;

  const totalPln = subtotalPln + shippingPln;
  orderCounter += 1;
  const orderNumber = `MV-${orderCounter}`;
  const shopifyCheckoutId = `gid://shopify/Checkout/${Date.now().toString(36)}`;

  const record: ShopifyOrderRecord = {
    orderNumber,
    shopifyCheckoutId,
    customer: {
      fullName,
      email,
      phone,
      address,
      city,
      postalCode,
    },
    shippingMethod: method,
    items: validItems,
    subtotalPln,
    shippingPln,
    totalPln,
    createdAt: new Date().toISOString(),
    status: 'CONFIRMED_DROP_001',
  };

  if (orders.length >= MAX_STORED_ORDERS) {
    orders.shift();
  }
  orders.push(record);
  res.status(201).json(record);
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Nie znaleziono punktu końcowego API.' });
});

function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const viteReadyPromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      })
    );

    app.use(async (req, res, next) => {
      try {
        const vite = await viteReadyPromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const listenPort = Number(process.env.PORT) || PORT;
  const server = app.listen(listenPort, '0.0.0.0', () => {
    console.log(`MILVITA Storefront running on http://localhost:${listenPort}`);
  });

  server.on('error', (err) => {
    console.error('Failed to start MILVITA server:', err);
    process.exit(1);
  });
}

startServer();
