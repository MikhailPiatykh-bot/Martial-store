export type Review = {
  id?: string;
  source: "Яндекс Карты";
  name: string;
  date: string;
  rating: number;
  text: string;
};

export type YandexSnapshot = {
  reviews: Review[];
  total: number;
  rating?: number;
  ratingCount?: number;
  updatedAt?: string;
};

export type ParsedYandex =
  | (YandexSnapshot & { reliable: true; rating: number; ratingCount: number })
  | (YandexSnapshot & { reliable: false });

export const yandexOrgId = "96913793575";
export const yandexWidgetPage = `https://yandex.ru/maps-reviews-widget/${yandexOrgId}?comments`;
export const yandexMapsReviewsPage = `https://yandex.ru/maps/org/${yandexOrgId}/reviews/`;

export const yandexFetchHeaders = {
  Accept: "text/html,application/xhtml+xml",
  "Accept-Language": "ru-RU,ru;q=0.9",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

const ownerName = "михаил пятых";
const totalMin = 1;
const totalMax = 5000;

type YandexReview = {
  reviewId?: string;
  businessId?: string;
  text?: string;
  rating?: number;
  updatedTime?: string;
  author?: { name?: string };
};

function saneTotal(value: number) {
  return Number.isInteger(value) && value >= totalMin && value <= totalMax;
}

function saneRating(value: number) {
  return Number.isFinite(value) && value >= 1 && value <= 5;
}

function countsConsistent(total: number, ratingCount: number) {
  if (!saneTotal(total) || !saneTotal(ratingCount)) return false;
  const high = Math.max(total, ratingCount);
  const low = Math.min(total, ratingCount);
  return low * 2 >= high;
}

export function reviewsLabel(count: number) {
  const last = count % 10;
  const lastTwo = count % 100;
  if (last === 1 && lastTwo !== 11) return "отзыв";
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return "отзыва";
  return "отзывов";
}

export function formatYandexRating(rating: number) {
  return rating.toFixed(1).replace(".", ",");
}

// A confirmed widget may correct the total down a little. A steep drop is a bad parse.
export function resolvePublishedTotal(candidate: number, previous: number | undefined, reliable: boolean) {
  if (!saneTotal(candidate)) return null;
  if (previous === undefined || !saneTotal(previous) || candidate >= previous) return candidate;
  if (!reliable) return null;
  const drop = previous - candidate;
  if (drop <= 20 && candidate >= Math.ceil(previous * 0.85)) return candidate;
  return null;
}

export function readYandexSnapshot(value: unknown): YandexSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const record = value as {
    reviews?: unknown;
    total?: unknown;
    rating?: unknown;
    ratingCount?: unknown;
    updatedAt?: unknown;
  };
  const reviews = sanitizeReviews(record.reviews);
  if (!reviews.length) return null;
  const declared = typeof record.total === "number" ? record.total : reviews.length;
  const total = saneTotal(declared) && declared >= reviews.length ? declared : reviews.length;
  const rating = typeof record.rating === "number" && saneRating(record.rating) ? record.rating : undefined;
  const ratingCount =
    typeof record.ratingCount === "number" && countsConsistent(total, record.ratingCount) ? record.ratingCount : undefined;
  const updatedAt =
    typeof record.updatedAt === "string" && Number.isFinite(Date.parse(record.updatedAt)) ? record.updatedAt : undefined;
  return { reviews, total, rating, ratingCount, updatedAt };
}

export function sanitizeReviews(value: unknown): Review[] {
  if (!Array.isArray(value)) return [];
  const reviews: Review[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Partial<Review>;
    const name = typeof record.name === "string" ? record.name.trim() : "";
    const text = typeof record.text === "string" ? record.text.trim() : "";
    const rating = Math.round(Number(record.rating));
    if (!name || !text || name.toLocaleLowerCase("ru") === ownerName) continue;
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) continue;
    reviews.push({
      ...(typeof record.id === "string" && record.id ? { id: record.id } : {}),
      source: "Яндекс Карты",
      name,
      date: typeof record.date === "string" ? record.date : "",
      rating,
      text,
    });
  }
  return reviews;
}

export function pickYandexSnapshot(remote: YandexSnapshot | null, bundled: YandexSnapshot | null) {
  if (!remote) return bundled;
  if (!bundled) return remote;
  const remoteAt = Date.parse(remote.updatedAt ?? "");
  const bundledAt = Date.parse(bundled.updatedAt ?? "");
  const remoteNewer = Number.isFinite(remoteAt) && (!Number.isFinite(bundledAt) || remoteAt > bundledAt);
  const bundledNewer = Number.isFinite(bundledAt) && (!Number.isFinite(remoteAt) || bundledAt > remoteAt);
  if (remoteNewer) return preferNewer(remote, bundled);
  if (bundledNewer) return preferNewer(bundled, remote);
  if (remote.total !== bundled.total) return remote.total > bundled.total ? remote : bundled;
  return remote.reviews.length >= bundled.reviews.length ? remote : bundled;
}

function preferNewer(newer: YandexSnapshot, older: YandexSnapshot) {
  if (resolvePublishedTotal(newer.total, older.total, true) === null) return older;
  return newer;
}

export function applyConfirmedWidget<T extends YandexSnapshot>(snapshot: T, widget: ParsedYandex | null): T {
  if (!widget?.reliable || !saneTotal(widget.total) || widget.total <= snapshot.total) return snapshot;
  const reviews = snapshot.reviews.length >= widget.reviews.length ? snapshot.reviews : widget.reviews;
  return { ...snapshot, reviews, total: widget.total, rating: widget.rating, ratingCount: widget.ratingCount };
}

function decodeHtml(value: string) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&nbsp;/g, " ")
    .replace(/&bull;/g, "•")
    .replace(/&middot;/g, "·")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function normalizeSpace(value: string) {
  return value.replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim();
}

function cleanText(value: string) {
  const withBreaks = value.replace(/<br\s*\/?>/gi, "\n");
  const noTags = withBreaks.replace(/<[^>]+>/g, "");
  return decodeHtml(noTags)
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function readSummary(total: number, rating: number, ratingCount: number) {
  if (!saneRating(rating) || !countsConsistent(total, ratingCount)) return null;
  return { total, rating, ratingCount };
}

function uniqueReviews(reviews: Review[]) {
  const seen = new Set<string>();
  const unique: Review[] = [];
  for (const review of reviews) {
    const key = review.id || `${review.name}\n${review.date}\n${review.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(review);
  }
  return unique;
}

function ratingFromStars(block: string) {
  const stars = block.match(/comment__stars">([\s\S]*?)<\/ul>/)?.[1] ?? "";
  let rating = 0;
  for (const match of stars.matchAll(/class="stars-list__star([^"]*)"/g)) {
    const flags = match[1] ?? "";
    if (flags.includes("_empty")) continue;
    rating += flags.includes("_half") ? 0.5 : 1;
  }
  return rating;
}

function parseWidgetReviews(html: string) {
  const reviews: Review[] = [];
  for (const block of html.split('<div class="comment">').slice(1)) {
    const name = normalizeSpace(decodeHtml(block.match(/comment__name">([^<]*)</)?.[1] ?? ""));
    const date = normalizeSpace(decodeHtml(block.match(/comment__date">([^<]*)</)?.[1] ?? ""));
    const text = cleanText(block.match(/comment__text">([\s\S]*?)<\/p>/)?.[1] ?? "");
    const rating = Math.round(ratingFromStars(block));
    if (!name || !text || name.toLocaleLowerCase("ru") === ownerName) continue;
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) continue;
    reviews.push({ source: "Яндекс Карты", name, date, rating, text });
  }
  return uniqueReviews(reviews);
}

export function parseYandexWidgetHtml(html: string): ParsedYandex | null {
  if (!html.includes(yandexOrgId)) return null;
  const ratingMatch = html.match(/mini-badge__stars-count">\s*([0-9]+(?:[.,][0-9]+)?)\s*</);
  const lineMatch = html.match(/mini-badge__rating"[^>]*>\s*([^<]+?)\s*</);
  if (!ratingMatch || !lineMatch) return null;
  const rating = Number(ratingMatch[1]?.replace(",", "."));
  const line = normalizeSpace(decodeHtml(lineMatch[1] ?? ""));
  const counts = line.match(/(\d[\d\s]*)\s+отзыв(?:ов|а)?\s*[•·∙]\s*(\d[\d\s]*)\s+оцен(?:ка|ки|ок)/u);
  if (!counts) return null;
  const total = Number((counts[1] ?? "").replace(/\s/g, ""));
  const ratingCount = Number((counts[2] ?? "").replace(/\s/g, ""));
  const summary = readSummary(total, rating, ratingCount);
  if (!summary) return null;
  return { ...summary, reviews: parseWidgetReviews(html), reliable: true };
}

function extractJsonObject(html: string, marker: string) {
  const at = html.indexOf(marker);
  if (at < 0) return null;
  const start = at + marker.length;
  if (html[start] !== "{") return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < html.length; index += 1) {
    const char = html[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, index + 1)) as unknown;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function formatReviewDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Moscow",
  })
    .format(date)
    .replace(/\s*г\.\s*$/, "");
}

function pageMentionsOrg(html: string) {
  return html.includes(`"id":"${yandexOrgId}"`) || html.includes(`"businessId":"${yandexOrgId}"`);
}

function mapsSummary(html: string) {
  if (!pageMentionsOrg(html)) return null;
  const reviewCountProps = html.match(/itemProp="reviewCount" content="\d+"/g) ?? [];
  if (reviewCountProps.length === 1) {
    const block = html.match(
      /itemProp="aggregateRating"[\s\S]{0,900}?itemProp="reviewCount" content="(\d+)"[\s\S]{0,500}?itemProp="ratingCount" content="(\d+)"[\s\S]{0,500}?itemProp="ratingValue" content="([\d.,]+)"/,
    );
    if (block) {
      const summary = readSummary(Number(block[1]), Number((block[3] ?? "").replace(",", ".")), Number(block[2]));
      if (summary) return summary;
    }
  }
  const idAt = html.indexOf(`"id":"${yandexOrgId}"`);
  if (idAt < 0) return null;
  const data = html
    .slice(idAt, idAt + 40000)
    .match(/"ratingData":\{"ratingCount":(\d+),"ratingValue":([\d.]+),"reviewCount":(\d+)\}/);
  if (!data) return null;
  return readSummary(Number(data[3]), Number(data[2]), Number(data[1]));
}

export function parseYandexReviewsHtml(html: string): ParsedYandex | null {
  const payload = extractJsonObject(html, '"reviewResults":');
  if (!payload || typeof payload !== "object" || !("reviews" in payload)) return null;
  const list = (payload as { reviews?: YandexReview[] }).reviews;
  if (!Array.isArray(list)) return null;
  const parsed = uniqueReviews(
    list
      .flatMap((item) => {
        if (item.businessId && item.businessId !== yandexOrgId) return [];
        const name = item.author?.name?.trim() ?? "";
        const text = item.text?.trim() ?? "";
        const rating = Math.round(Number(item.rating));
        if (!name || !text || name.toLocaleLowerCase("ru") === ownerName) return [];
        if (!Number.isFinite(rating) || rating < 1 || rating > 5) return [];
        const review: Review & { time: number } = {
          ...(item.reviewId ? { id: item.reviewId } : {}),
          source: "Яндекс Карты",
          name,
          date: item.updatedTime ? formatReviewDate(item.updatedTime) : "",
          rating,
          text,
          time: item.updatedTime ? Date.parse(item.updatedTime) : 0,
        };
        return [review];
      })
      .sort((a, b) => b.time - a.time)
      .map(({ time: _time, ...review }) => review),
  );
  if (!parsed.length) return null;
  const summary = mapsSummary(html);
  if (!summary) return { reviews: parsed, total: parsed.length, reliable: false };
  return { ...summary, reviews: parsed, reliable: true };
}
