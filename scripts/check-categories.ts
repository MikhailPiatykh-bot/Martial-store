import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compileTail, productMatchesRule, productSlugTail } from "../lib/category-match.ts";
import { categorySlugByTitle, popularCategoryLinks } from "../lib/catalog-ui.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const INDEX_MIN = 3;

type Page = {
  slug: string;
  parent: string | null;
  name: string;
  h1: string;
  title: string;
  description: string;
  fromCategories: string[];
  includeSlugTail: string | null;
  countOn2026_12_03: number;
  alwaysNoindex?: boolean;
};

type Product = { slug: string; path: string; title: string; categories: string[] };

const pages = JSON.parse(readFileSync(join(root, "data/category-pages.json"), "utf8")) as Page[];
const catalog = JSON.parse(readFileSync(join(root, "data/catalog.json"), "utf8")) as { products: Product[] };
const products = catalog.products;

function matches(page: Page, product: Product) {
  return productMatchesRule(product, page.fromCategories, compileTail(page.includeSlugTail));
}

function count(page: Page) {
  return products.filter((product) => matches(page, product)).length;
}

function indexable(page: Page, total: number) {
  if (page.alwaysNoindex) return false;
  return total >= INDEX_MIN;
}

const lines = [
  "| Страница | URL | Товаров | Было 03.12 | Индексируется |",
  "|---|---|---:|---:|---|",
];
const problems: string[] = [];

for (const page of pages) {
  const total = count(page);
  const indexed = indexable(page, total);
  const same = total === page.countOn2026_12_03;
  lines.push(
    `| ${page.h1} | /catalog/${page.slug} | ${total} | ${page.countOn2026_12_03} | ${indexed ? "да" : "нет"} |`,
  );
  if (!same) problems.push(`${page.slug}: сейчас ${total}, в конфиге ${page.countOn2026_12_03}`);
  if (page.title.length > 60) problems.push(`${page.slug}: title ${page.title.length}`);
  if (page.description.length > 160) problems.push(`${page.slug}: description ${page.description.length}`);
}

const keptInTraditional = ["dadao", "batszi-dao", "tsilin-dao", "pudao-alyuminievii"];
for (const tail of keptInTraditional) {
  const product = products.find((item) => productSlugTail(item.slug) === tail);
  if (!product) {
    problems.push(`нет товара с хвостом ${tail}`);
    continue;
  }
  if (!product.categories.includes("Традиционное оружие")) {
    problems.push(`${tail} больше не в «Традиционном оружии»: ${product.categories.join(", ")}`);
  }
}

const bySlug = new Map(pages.map((page) => [page.slug, page]));
for (const [title, slug] of Object.entries(categorySlugByTitle)) {
  const page = bySlug.get(slug);
  if (!page) problems.push(`categoryHref «${title}» → нет страницы ${slug}`);
  else if (!page.fromCategories.includes(title)) problems.push(`страница ${slug} не включает «${title}»`);
}
for (const link of popularCategoryLinks) {
  const page = bySlug.get(link.slug);
  if (!page) problems.push(`популярный раздел ${link.slug} не найден`);
  else if (page.name !== link.name) problems.push(`популярный раздел ${link.slug}: «${link.name}» ≠ «${page.name}»`);
}

const uncovered = products.filter((product) => !pages.some((page) => matches(page, product)));
if (uncovered.length) {
  problems.push(`вне страниц: ${uncovered.map((product) => productSlugTail(product.slug)).join(", ")}`);
}

const indexed = pages.filter((page) => indexable(page, count(page)));
console.log(lines.join("\n"));
console.log("");
console.log(`Страниц: ${pages.length}. Индексируемых: ${indexed.length}. Товаров: ${products.length}.`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("Счётчики совпадают с countOn2026_12_03.");
