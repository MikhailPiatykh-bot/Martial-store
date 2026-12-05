import { readFileSync, writeFileSync } from "fs";
import {
  parseYandexReviewsHtml,
  parseYandexWidgetHtml,
  readYandexSnapshot,
  resolvePublishedTotal,
  sanitizeReviews,
  yandexFetchHeaders,
  yandexMapsReviewsPage,
  yandexWidgetPage,
  type Review,
} from "../../lib/yandexReviewsParse.ts";

const file = new URL("../../data/yandex-reviews.json", import.meta.url);

function readPrevious() {
  try {
    return readYandexSnapshot(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return null;
  }
}

async function fetchText(url: string) {
  const response = await fetch(url, {
    headers: yandexFetchHeaders,
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`http ${response.status}`);
  return response.text();
}

const previous = readPrevious();
const previousReviews = sanitizeReviews(previous?.reviews);

let widgetHtml: string;
try {
  widgetHtml = await fetchText(yandexWidgetPage);
} catch (error) {
  console.error("widget fetch failed", error instanceof Error ? error.message : error);
  process.exit(1);
}

const widget = parseYandexWidgetHtml(widgetHtml);
if (!widget?.reliable || widget.rating === undefined) {
  console.error("widget parse failed");
  process.exit(1);
}
const rating = widget.rating;

const total = resolvePublishedTotal(widget.total, previous?.total, true);
if (total === null) {
  console.error("rejected total", widget.total, "previous", previous?.total ?? "none");
  process.exit(1);
}

let reviews: Review[] = widget.reviews;
try {
  const maps = parseYandexReviewsHtml(await fetchText(yandexMapsReviewsPage));
  const longEnough = maps !== null && maps.reliable && maps.reviews.length >= 8;
  const keepsHistory = previousReviews.length < 8 || (maps !== null && maps.reviews.length * 2 >= previousReviews.length);
  if (maps && longEnough && keepsHistory) {
    reviews = maps.reviews;
    if (maps.total !== widget.total) console.log("maps total ignored", maps.total, "widget", widget.total);
    console.log("maps reviews", maps.reviews.length);
  } else {
    console.log("maps reviews not used", maps?.reviews.length ?? 0, maps?.reliable ?? false);
  }
} catch (error) {
  console.log("maps fetch skipped", error instanceof Error ? error.message : error);
}

if (reviews.length < 8 && previousReviews.length >= reviews.length) reviews = previousReviews;

const body = { total, rating, ratingCount: widget.ratingCount, reviews };
const previousBody = previous
  ? { total: previous.total, rating: previous.rating, ratingCount: previous.ratingCount, reviews: previous.reviews }
  : null;

if (previousBody && JSON.stringify(previousBody) === JSON.stringify(body)) {
  console.log("unchanged", total, rating.toFixed(1), reviews.length);
  process.exit(0);
}

const next = { ...body, updatedAt: new Date().toISOString() };
writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`);
console.log("updated", total, rating.toFixed(1), widget.ratingCount, reviews.length);
