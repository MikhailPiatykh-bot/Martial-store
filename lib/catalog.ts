import data from "@/data/catalog.json";
import { FILTER_KEY, categories, type Product } from "@/lib/catalog-ui";

export * from "@/lib/catalog-ui";

const jsonCategories = data.categories.map((item) => `${item.uid}:${item.title}`).join("\n");
const uiCategories = categories.map((item) => `${item.uid}:${item.title}`).join("\n");
if (data.filterKey !== FILTER_KEY || jsonCategories !== uiCategories) {
  throw new Error("lib/catalog-ui.ts is out of date with data/catalog.json categories");
}

export const products = data.products as Product[];

export function productsInCategory(title: string | null) {
  if (!title) return products;
  return products.filter((product) => product.categories.includes(title));
}

export function productBySlug(slug: string) {
  return products.find((product) => product.slug === slug);
}
