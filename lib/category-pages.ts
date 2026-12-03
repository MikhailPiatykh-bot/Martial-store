import rawPages from "@/data/category-pages.json";
import { compileTail, productMatchesRule } from "@/lib/category-match";
import {
  categories,
  categorySlugByTitle,
  popularCategoryLinks,
  products,
  type Product,
} from "@/lib/catalog";

const INDEX_MIN = 3;
const ORIGIN = "https://martial-store.ru";

export type CategoryPage = {
  slug: string;
  parent: string | null;
  name: string;
  h1: string;
  title: string;
  description: string;
  intro: string;
  fromCategories: string[];
  includeSlugTail: string | null;
  countOn2026_12_03: number;
  alwaysNoindex?: boolean;
};

export type Crumb = { name: string; path: string };

function asPages(value: unknown): CategoryPage[] {
  if (!Array.isArray(value)) throw new Error("data/category-pages.json must be an array");
  return value.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error(`category page ${index} is not an object`);
    const page = item as CategoryPage;
    if (typeof page.slug !== "string" || !page.slug) throw new Error(`category page ${index} has an empty slug`);
    if (page.parent !== null && typeof page.parent !== "string") {
      throw new Error(`category page ${page.slug} has an invalid parent`);
    }
    for (const key of ["name", "h1", "title", "description", "intro"] as const) {
      if (typeof page[key] !== "string" || !page[key]) throw new Error(`category page ${page.slug} is missing ${key}`);
    }
    if (!Array.isArray(page.fromCategories) || page.fromCategories.some((title) => typeof title !== "string")) {
      throw new Error(`category page ${page.slug} has invalid fromCategories`);
    }
    if (page.includeSlugTail !== null && (typeof page.includeSlugTail !== "string" || !page.includeSlugTail)) {
      throw new Error(`category page ${page.slug} has invalid includeSlugTail`);
    }
    if (page.alwaysNoindex !== undefined && typeof page.alwaysNoindex !== "boolean") {
      throw new Error(`category page ${page.slug} has invalid alwaysNoindex`);
    }
    return page;
  });
}

function assertPages(pages: CategoryPage[]) {
  const knownCategories = new Set(categories.map((category) => category.title));
  const slugs = new Set<string>();
  for (const page of pages) {
    if (slugs.has(page.slug)) throw new Error(`duplicate category slug: ${page.slug}`);
    slugs.add(page.slug);
    if (page.title.length > 60) throw new Error(`title is ${page.title.length} characters: ${page.slug}`);
    if (page.description.length > 160) {
      throw new Error(`description is ${page.description.length} characters: ${page.slug}`);
    }
    if (page.includeSlugTail !== null) {
      try {
        compileTail(page.includeSlugTail);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`invalid includeSlugTail on ${page.slug}: ${message}`);
      }
    }
    for (const title of page.fromCategories) {
      if (!knownCategories.has(title)) throw new Error(`unknown category «${title}» on ${page.slug}`);
    }
  }
  const bySlug = new Map(pages.map((page) => [page.slug, page]));
  for (const page of pages) {
    if (page.parent !== null && !bySlug.has(page.parent)) {
      throw new Error(`category parent does not exist: ${page.slug} → ${page.parent}`);
    }
    const seen = new Set<string>();
    let current: CategoryPage | undefined = page;
    while (current?.parent) {
      if (seen.has(current.slug)) throw new Error(`category parent cycle at ${page.slug}`);
      seen.add(current.slug);
      current = bySlug.get(current.parent);
    }
  }
  for (const [title, slug] of Object.entries(categorySlugByTitle)) {
    const page = bySlug.get(slug);
    if (!page) throw new Error(`category link ${title} points at missing page ${slug}`);
    if (!page.fromCategories.includes(title)) {
      throw new Error(`category page ${slug} does not include «${title}»`);
    }
  }
  for (const link of popularCategoryLinks) {
    const page = bySlug.get(link.slug);
    if (!page) throw new Error(`popular section points at missing page ${link.slug}`);
    if (page.name !== link.name) {
      throw new Error(`popular section «${link.name}» does not match page name «${page.name}»`);
    }
  }
}

export const categoryPages = asPages(rawPages);
assertPages(categoryPages);

const pagesBySlug = new Map(categoryPages.map((page) => [page.slug, page]));
const tailBySlug = new Map(categoryPages.map((page) => [page.slug, compileTail(page.includeSlugTail)]));

export function categoryPageBySlug(slug: string) {
  return pagesBySlug.get(slug) ?? null;
}

function matches(product: Product, page: CategoryPage) {
  return productMatchesRule(product, page.fromCategories, tailBySlug.get(page.slug) ?? null);
}

const productsBySlug = new Map<string, Product[]>();

export function productsForPage(slug: string) {
  const cached = productsBySlug.get(slug);
  if (cached) return cached;
  const page = categoryPageBySlug(slug);
  const list = page ? products.filter((product) => matches(product, page)) : [];
  productsBySlug.set(slug, list);
  return list;
}

export function isIndexable(page: CategoryPage) {
  if (page.alwaysNoindex) return false;
  return productsForPage(page.slug).length >= INDEX_MIN;
}

function pageDepth(page: CategoryPage) {
  let depth = 0;
  const seen = new Set<string>();
  let current: CategoryPage | undefined = page;
  while (current?.parent) {
    if (seen.has(current.slug)) break;
    seen.add(current.slug);
    const parent = pagesBySlug.get(current.parent);
    if (!parent) break;
    depth += 1;
    current = parent;
  }
  return depth;
}

const primaryByPath = new Map<string, CategoryPage | null>();

export function primaryPageForProduct(product: Product) {
  if (primaryByPath.has(product.path)) return primaryByPath.get(product.path) ?? null;
  let best: CategoryPage | null = null;
  let bestDepth = -1;
  for (const page of categoryPages) {
    if (!matches(product, page)) continue;
    const depth = pageDepth(page);
    if (depth > bestDepth) {
      best = page;
      bestDepth = depth;
    }
  }
  primaryByPath.set(product.path, best);
  return best;
}

export function subpagesFor(slug: string) {
  const page = categoryPageBySlug(slug);
  if (!page) return [];
  if (!page.parent) return categoryPages.filter((item) => item.parent === page.slug);
  return categoryPages.filter((item) => item.parent === page.parent);
}

export function breadcrumbsFor(slug: string): Crumb[] {
  const page = categoryPageBySlug(slug);
  if (!page) return [];
  const crumbs: Crumb[] = [
    { name: "Главная", path: "/" },
    { name: "Каталог", path: "/catalog" },
  ];
  if (page.parent) {
    const parent = categoryPageBySlug(page.parent);
    if (parent) crumbs.push({ name: parent.name, path: `/catalog/${parent.slug}` });
  }
  crumbs.push({ name: page.name, path: `/catalog/${page.slug}` });
  return crumbs;
}

export function breadcrumbsForProduct(product: Product): Crumb[] {
  const crumbs: Crumb[] = [
    { name: "Главная", path: "/" },
    { name: "Каталог", path: "/catalog" },
  ];
  const page = primaryPageForProduct(product);
  if (page) crumbs.push({ name: page.name, path: `/catalog/${page.slug}` });
  crumbs.push({ name: product.title, path: product.path });
  return crumbs;
}

export function absoluteUrl(path: string) {
  return path === "/" ? `${ORIGIN}/` : `${ORIGIN}${path}`;
}

export function breadcrumbListLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

export function itemListLd(list: Product[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: list.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(product.path),
      name: product.title,
    })),
  };
}
