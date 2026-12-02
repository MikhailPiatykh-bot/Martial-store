import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CATEGORY = /^Категория «([^»]+)»$/;
const TEXT_LIMIT = 300;
const GZIP_LIMIT = 40 * 1024;

function groupTitle(group) {
  const label = typeof group.label === "string" && group.label.trim() ? group.label.trim() : String(group.canonical ?? "");
  const canonical = typeof group.canonical === "string" ? group.canonical : "";
  return `группа «${label}» (canonical «${canonical}»)`;
}

function fail(group, message) {
  throw new Error(`data/search-synonyms.json: ${groupTitle(group)}: ${message}`);
}

/**
 * Turn catalog.json + search-synonyms.json into the client index.
 * Unknown slugs abort the build. A target «Категория «…»» appends that
 * category's products, in catalog order, after the listed slugs.
 */
export function buildIndex(catalog, groups) {
  if (!catalog || !Array.isArray(catalog.products)) {
    throw new Error("data/catalog.json: нет массива products");
  }
  if (!Array.isArray(groups)) {
    throw new Error("data/search-synonyms.json: файл должен быть JSON-массивом групп");
  }

  const categoryTitles = new Set(
    Array.isArray(catalog.categories) ? catalog.categories.map((item) => item.title) : [],
  );
  const bySlug = new Map();
  for (const product of catalog.products) {
    if (product && typeof product.slug === "string" && !bySlug.has(product.slug)) bySlug.set(product.slug, product);
  }

  let stopGroup = null;
  const clientGroups = [];

  for (const group of groups) {
    if (!group || typeof group !== "object" || typeof group.canonical !== "string" || !group.canonical.trim()) {
      throw new Error("data/search-synonyms.json: у группы нет canonical");
    }
    if (!Array.isArray(group.synonyms) || !group.synonyms.every((item) => typeof item === "string")) {
      fail(group, "поле synonyms должно быть массивом строк");
    }
    if (!Array.isArray(group.slugs) || !group.slugs.every((item) => typeof item === "string")) {
      fail(group, "поле slugs должно быть массивом строк");
    }
    for (const slug of group.slugs) {
      if (!bySlug.has(slug)) fail(group, `в каталоге нет товара со slug «${slug}»`);
    }

    const label = typeof group.label === "string" ? group.label : "";
    if (label.includes("стоп-слова")) {
      stopGroup = group;
      continue;
    }

    const slugs = [];
    const seen = new Set();
    for (const slug of group.slugs) {
      if (seen.has(slug)) continue;
      seen.add(slug);
      slugs.push(slug);
    }
    const targets = Array.isArray(group.targets) ? group.targets : [];
    for (const target of targets) {
      if (typeof target !== "string") continue;
      const match = CATEGORY.exec(target.trim());
      if (!match) continue;
      const title = match[1];
      if (!categoryTitles.has(title)) fail(group, `неизвестная категория «${title}»`);
      for (const product of catalog.products) {
        if (!product.categories?.includes(title) || seen.has(product.slug)) continue;
        seen.add(product.slug);
        slugs.push(product.slug);
      }
    }

    clientGroups.push({
      canonical: group.canonical,
      synonyms: group.synonyms,
      slugs,
    });
  }

  if (!stopGroup) {
    throw new Error("data/search-synonyms.json: нет группы стоп-слов (label содержит «стоп-слова»)");
  }

  const products = catalog.products.map((product) => {
    const colors = [];
    const seenColors = new Set();
    for (const edition of product.editions ?? []) {
      for (const option of edition.options ?? []) {
        if (option.name !== "Цвет" || typeof option.value !== "string" || seenColors.has(option.value)) continue;
        seenColors.add(option.value);
        colors.push(option.value);
      }
    }
    return {
      slug: product.slug,
      path: product.path,
      title: product.title,
      seoTitle: typeof product.seoTitle === "string" ? product.seoTitle : "",
      lead: typeof product.lead === "string" ? product.lead : "",
      categories: Array.isArray(product.categories) ? product.categories : [],
      text: typeof product.text === "string" ? product.text.slice(0, TEXT_LIMIT) : "",
      price: typeof product.price === "number" ? product.price : 0,
      image: Array.isArray(product.images) && typeof product.images[0] === "string" ? product.images[0] : "",
      colors,
    };
  });

  return {
    products,
    groups: clientGroups,
    stop: [stopGroup.canonical, ...stopGroup.synonyms],
  };
}

function assertBrokenSlugFails(catalog) {
  const broken = [
    {
      canonical: "тест",
      label: "Проверка битого slug",
      synonyms: [],
      targets: [],
      slugs: ["slug-kotoryy-net-v-kataloge"],
      note: "",
    },
    {
      canonical: "ушу",
      label: "Ушу / кунфу (стоп-слова)",
      synonyms: ["wushu"],
      targets: [],
      slugs: [],
    },
  ];
  try {
    buildIndex(catalog, broken);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("slug-kotoryy-net-v-kataloge") && message.includes("Проверка битого slug")) return;
    throw error;
  }
  throw new Error("search index: сборка не остановилась на slug, которого нет в каталоге");
}

function reportSize(index) {
  const bytes = gzipSync(Buffer.from(JSON.stringify(index))).length;
  const products = gzipSync(Buffer.from(JSON.stringify(index.products))).length;
  const synonyms = gzipSync(Buffer.from(JSON.stringify({ groups: index.groups, stop: index.stop }))).length;
  const kb = (size) => `${(size / 1024).toFixed(1)} КБ`;
  console.log(
    `search index gzip: индекс ${kb(products)}, синонимы ${kb(synonyms)}, вместе ${kb(bytes)} (лимит 40 КБ)`,
  );
  if (bytes > GZIP_LIMIT) {
    throw new Error(`поисковый индекс ${bytes} байт gzip, лимит ${GZIP_LIMIT}`);
  }
}

function main() {
  const catalog = JSON.parse(readFileSync(join(root, "data/catalog.json"), "utf8"));
  const groups = JSON.parse(readFileSync(join(root, "data/search-synonyms.json"), "utf8"));
  assertBrokenSlugFails(catalog);
  const index = buildIndex(catalog, groups);
  writeFileSync(join(root, "data/search-index.json"), `${JSON.stringify(index)}\n`);
  reportSize(index);
  console.log(
    `search index: ${index.products.length} товаров, ${index.groups.length} групп, стоп-слов ${index.stop.length}`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
