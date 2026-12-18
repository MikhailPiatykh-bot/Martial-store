// Client-safe catalog helpers. Product bodies stay in data/catalog.json and are
// imported only from lib/catalog.ts so the browser bundle does not parse them.

export type Edition = {
  price: number;
  options: { name: string; value: string }[];
};

export type Product = {
  uid: string;
  slug: string;
  path: string;
  title: string;
  seoTitle?: string;
  sku: string;
  price: number;
  lead: string;
  text: string;
  images: string[];
  videos: string[];
  categories: string[];
  editions: Edition[];
};

export type ProductCard = {
  path: string;
  title: string;
  price: number;
  image: string;
  videos: string[];
  categories: string[];
  lead: string;
  editions: Edition[];
};

export type Category = { uid: string; title: string };

export const COLOR_FILTER = "Цвет";
export const CLOTHES_FILTER = "Размер одежды";
export const SHOES_FILTER = "Размер обуви";

export const COLOR_SWATCH: Record<string, string> = {
  Белый: "#ffffff",
  Голубой: "#33ccff",
  Желтый: "#f3ff0d",
  Зеленый: "#00e065",
  Красный: "#ff0000",
  Розовый: "#f230d5",
  Синий: "#0059ff",
  Черный: "#000000",
};

const COLOR_ORDER = Object.keys(COLOR_SWATCH);

export type CatalogFilters = {
  color: string[];
  clothes: string[];
  shoes: string[];
};

export const FILTER_KEY = "tfc_storepartuid[940665966]";

export const categories: Category[] = [
  { uid: "152940781771", title: "Обувь" },
  { uid: "909545670771", title: "Мечи" },
  { uid: "927348223152", title: "Традиционное оружие" },
  { uid: "164053007861", title: "Аксессуары" },
  { uid: "268017242971", title: "Саньда" },
  { uid: "841307970012", title: "Ковры/помосты/львы" },
  { uid: "303990006871", title: "Ифу и одежда" },
  { uid: "970795741961", title: "Чехлы" },
  { uid: "837036704352", title: "Палки и копья" },
  { uid: "391847265018", title: "Шуайцзяо" },
  { uid: "640291857316", title: "Дуаньбин" },
  { uid: "rasprodazha", title: "Распродажа" },
];

const categoryImages: Record<string, string> = {
  "Все товары": "/catalog/vse.jpg",
  "Ифу и одежда": "/catalog/ifu.jpg",
  "Обувь": "/catalog/obuv.jpg",
  "Аксессуары": "/catalog/aksessuary.jpg",
  "Традиционное оружие": "/catalog/tradicionnoe.jpg",
  "Мечи": "/catalog/mechi.jpg",
  "Палки и копья": "/catalog/palki.jpg",
  "Ковры/помосты/львы": "/catalog/kovry.jpg",
  "Чехлы": "/catalog/chehly.jpg",
  "Саньда": "/catalog/sanda.jpg",
  "Шуайцзяо": "/catalog/shuaytszyao.jpg",
  "Дуаньбин": "/catalog/duanbin.jpg",
};

export function categoryImage(title: string) {
  return categoryImages[title];
}

export const categorySlugByTitle: Record<string, string> = {
  "Обувь": "obuv",
  "Мечи": "mechi",
  "Традиционное оружие": "tradicionnoe-oruzhie",
  "Аксессуары": "aksessuary",
  "Саньда": "sanda",
  "Ковры/помосты/львы": "kovry-pomosty-lvy",
  "Ифу и одежда": "ifu",
  "Чехлы": "chehly",
  "Палки и копья": "palki-i-kopya",
  "Шуайцзяо": "shuaytszyao",
  "Дуаньбин": "duanbin",
  "Распродажа": "rasprodazha",
};

export const popularCategoryLinks = [
  { slug: "mechi-tszyan", name: "Мечи цзянь" },
  { slug: "mechi-dao", name: "Мечи дао и нань дао" },
  { slug: "mechi-guidin", name: "Гуйдин — соревновательные мечи" },
  { slug: "obuv-feiyue", name: "Кеды Feiyue" },
  { slug: "ifu", name: "Ифу и одежда" },
  { slug: "kisti-dlya-tszyan", name: "Кисти для цзянь" },
  { slug: "chehly", name: "Чехлы" },
  { slug: "sanda", name: "Саньда" },
] as const;

const storeCategoryTitles = new Set(categories.map((category) => category.title));

export function storeCategories(titles: string[]) {
  const known = titles.filter((title) => storeCategoryTitles.has(title));
  return known.length ? known : titles;
}

export function categoryHref(title: string) {
  if (title === "Тайцзи и цигун") return "/razdel/taiczi-i-cigun";
  if (title === "Каратэ") return "/razdel/karate";
  if (title === "Тхэквондо") return "/razdel/thekvondo";
  const slug = categorySlugByTitle[title];
  return slug ? `/catalog/${slug}` : "/catalog";
}

export function categoryFromParams(
  params: Record<string, string | string[] | undefined>,
) {
  const direct = params[FILTER_KEY];
  const value = Array.isArray(direct) ? direct[0] : direct;
  return value || null;
}

export function toCard(product: Product): ProductCard {
  return {
    path: product.path,
    title: product.title,
    price: product.price,
    image: product.images[0] ?? "",
    videos: product.videos ?? [],
    categories: product.categories,
    lead: product.lead,
    editions: product.editions,
  };
}

export function optionValues(cards: ProductCard[], name: string) {
  const seen = new Set<string>();
  for (const card of cards) {
    for (const edition of card.editions) {
      for (const option of edition.options) {
        if (option.name === name) seen.add(option.value);
      }
    }
  }
  const values = [...seen].filter((value) => {
    if (name === COLOR_FILTER) return value in COLOR_SWATCH;
    if (name === CLOTHES_FILTER) return /^\d+$/.test(value);
    return true;
  });
  if (name === COLOR_FILTER) {
    return values.sort((a, b) => {
      const left = COLOR_ORDER.indexOf(a);
      const right = COLOR_ORDER.indexOf(b);
      return (left === -1 ? 99 : left) - (right === -1 ? 99 : right);
    });
  }
  return values.sort((a, b) => a.localeCompare(b, "ru", { numeric: true }));
}

function editionHas(edition: Edition, name: string, picked: string[]) {
  if (!picked.length) return true;
  const value = edition.options.find((option) => option.name === name)?.value;
  return Boolean(value && picked.includes(value));
}

export function cardMatches(card: ProductCard, filters: CatalogFilters) {
  const editions = card.editions.length ? card.editions : [{ price: card.price, options: [] }];
  return editions.some((edition) => {
    if (!editionHas(edition, COLOR_FILTER, filters.color)) return false;
    if (!editionHas(edition, CLOTHES_FILTER, filters.clothes)) return false;
    if (!editionHas(edition, SHOES_FILTER, filters.shoes)) return false;
    return true;
  });
}

export function formatPrice(value: number) {
  return `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(value)} ₽`;
}

export function priceLabel(value: number) {
  return value > 0 ? formatPrice(value) : "Цена по запросу";
}

export function editionLabel(edition: Edition) {
  if (!edition.options.length) return "Базовый вариант";
  return edition.options.map((option) => `${option.name}: ${option.value}`).join(" · ");
}

const CHOICE_OPTIONS = new Set(["Размер обуви", "Размер одежды", "Длина", "длина клинка", "Возраст"]);

export function editionChoiceLabel(edition: Edition) {
  const options = edition.options.filter((option) => CHOICE_OPTIONS.has(option.name));
  if (!options.length) return editionLabel(edition);
  return options.map((option) => `${option.name}: ${option.value}`).join(" · ");
}
