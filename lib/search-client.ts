import index from "@/data/search-index.json";
import { searchCatalog, type SearchData, type SearchProduct } from "@/lib/search-core";

function asSearchData(value: unknown): SearchData {
  if (!value || typeof value !== "object") throw new Error("search index");
  const data = value as SearchData;
  if (!Array.isArray(data.products) || !Array.isArray(data.groups) || !Array.isArray(data.stop)) {
    throw new Error("search index");
  }
  return data;
}

const data = asSearchData(index);

export function suggestProducts(query: string, limit = 6): SearchProduct[] {
  return searchCatalog(data, query).products.slice(0, limit);
}
