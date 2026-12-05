import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  applyConfirmedWidget,
  formatYandexRating,
  parseYandexReviewsHtml,
  parseYandexWidgetHtml,
  pickYandexSnapshot,
  readYandexSnapshot,
  resolvePublishedTotal,
  reviewsLabel,
  yandexOrgId,
  type Review,
  type YandexSnapshot,
} from "../lib/yandexReviewsParse.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixture = readFileSync(join(root, "scripts/fixtures/yandex-reviews-widget.html"), "utf8");

function card(name: string): Review {
  return { source: "Яндекс Карты", name, date: "1 декабря 2026", rating: 5, text: `Текст ${name}` };
}

function snap(total: number, updatedAt?: string, names = ["Анна"]): YandexSnapshot {
  return { reviews: names.map(card), total, rating: 5, ratingCount: total, updatedAt };
}

test("widget fixture: 58 reviews and rating 5.0", () => {
  const parsed = parseYandexWidgetHtml(fixture);
  assert.ok(parsed);
  assert.equal(parsed.reliable, true);
  const line = `widget fixture: reviews=${parsed.total} rating=${parsed.rating?.toFixed(1)} ratings=${parsed.ratingCount} texts=${parsed.reviews.length} label=${parsed.total} ${reviewsLabel(parsed.total)}`;
  console.log(line);
  assert.equal(parsed.total, 58);
  assert.equal(parsed.rating, 5);
  assert.equal(parsed.ratingCount, 56);
  assert.equal(formatYandexRating(parsed.rating), "5,0");
  assert.equal(reviewsLabel(parsed.total), "отзывов");
  assert.equal(reviewsLabel(54), "отзыва");
  assert.equal(reviewsLabel(51), "отзыв");
  assert.equal(reviewsLabel(11), "отзывов");
  const marina = parsed.reviews.find((review) => review.name === "Марина Косарева");
  assert.ok(marina);
  assert.equal(marina.rating, 5);
  assert.match(marina.text, /3 года/);
});

test("widget without this organization is ignored", () => {
  assert.equal(parseYandexWidgetHtml(fixture.replaceAll(yandexOrgId, "000")), null);
});

test("maps html does not take a foreign reviewCount", () => {
  const html = `
    "ratingData":{"ratingCount":351,"ratingValue":5,"reviewCount":219}
    "id":"${yandexOrgId}"
    "ratingData":{"ratingCount":56,"ratingValue":5,"reviewCount":58}
    "reviewResults":{"reviews":[
      {"reviewId":"other","businessId":"111","text":"Чужой магазин","rating":5,"author":{"name":"Пётр"}},
      {"reviewId":"ours","businessId":"${yandexOrgId}","text":"Наш отзыв","rating":5,"updatedTime":"2026-12-03T12:00:00.000Z","author":{"name":"Анна"}}
    ]}
  `;
  const parsed = parseYandexReviewsHtml(html);
  assert.ok(parsed);
  assert.equal(parsed.total, 58);
  assert.equal(parsed.rating, 5);
  assert.equal(parsed.ratingCount, 56);
  assert.equal(parsed.reliable, true);
  assert.deepEqual(parsed.reviews.map((review) => review.name), ["Анна"]);
});

test("a lone foreign reviewCount is not the organization total", () => {
  const html = `
    "reviewCount":219
    "reviewResults":{"reviews":[
      {"reviewId":"ours","businessId":"${yandexOrgId}","text":"Наш отзыв","rating":4,"author":{"name":"Анна"}}
    ]}
  `;
  const parsed = parseYandexReviewsHtml(html);
  assert.ok(parsed);
  assert.equal(parsed.reliable, false);
  assert.equal(parsed.total, 1);
  assert.notEqual(parsed.total, 219);
});

test("published total never falls on an unconfirmed or absurd parse", () => {
  assert.equal(resolvePublishedTotal(58, 55, true), 58);
  assert.equal(resolvePublishedTotal(54, 58, false), null);
  assert.equal(resolvePublishedTotal(54, 58, true), 54);
  assert.equal(resolvePublishedTotal(40, 58, true), null);
  assert.equal(resolvePublishedTotal(0, 58, true), null);
  assert.equal(resolvePublishedTotal(9000, 58, true), null);
});

test("runtime keeps the snapshot unless the widget total is higher", () => {
  const saved = snap(55, undefined, Array.from({ length: 10 }, (_, index) => `Имя ${index}`));
  const higher = parseYandexWidgetHtml(fixture);
  assert.ok(higher);
  const raised = applyConfirmedWidget(saved, higher);
  assert.equal(raised.total, 58);
  assert.equal(raised.rating, 5);
  assert.equal(raised.reviews.length, 10);

  const current = snap(58);
  assert.equal(applyConfirmedWidget(current, higher), current);
  assert.equal(applyConfirmedWidget(current, null), current);
  const lower = { ...higher, total: 40 };
  assert.equal(applyConfirmedWidget(current, lower), current);
});

test("a newer snapshot can correct a small drop and cannot wipe the total", () => {
  const older = snap(58, "2026-12-05T09:00:00.000Z");
  const newer = snap(56, "2026-12-05T12:00:00.000Z");
  assert.equal(pickYandexSnapshot(newer, older)?.total, 56);
  const crash = snap(20, "2026-12-05T12:00:00.000Z");
  assert.equal(pickYandexSnapshot(crash, older)?.total, 58);
  const bundled = snap(58, "2026-12-05T18:00:00.000Z");
  const staleRemote = snap(55);
  assert.equal(pickYandexSnapshot(staleRemote, bundled)?.total, 58);
});

test("saved snapshot is readable", () => {
  const saved = readYandexSnapshot(JSON.parse(readFileSync(join(root, "data/yandex-reviews.json"), "utf8")));
  assert.ok(saved);
  assert.ok(saved.total >= saved.reviews.length);
  assert.ok(saved.reviews.length >= 8);
});
