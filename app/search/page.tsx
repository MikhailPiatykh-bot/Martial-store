import type { Metadata } from "next";
import Link from "next/link";
import { CardImage } from "@/components/CardImage";
import { SearchGoal } from "@/components/SearchGoal";
import index from "@/data/search-index.json";
import { categories, categoryHref, priceLabel } from "@/lib/catalog-ui";
import { searchCatalog, type SearchData } from "@/lib/search-core";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "Поиск по каталогу | Martial Store" },
  robots: { index: false, follow: true },
};

function asSearchData(value: unknown): SearchData {
  if (!value || typeof value !== "object") throw new Error("search index");
  const data = value as SearchData;
  if (!Array.isArray(data.products) || !Array.isArray(data.groups) || !Array.isArray(data.stop)) {
    throw new Error("search index");
  }
  return data;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = params.q;
  const q = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const result = q.trim() ? searchCatalog(asSearchData(index), q) : null;
  const found = result?.products ?? [];

  return (
    <div className="wrap search-page">
      <div className="page-title">
        <p className="kicker">Каталог</p>
        <h1>Поиск</h1>
      </div>
      <form className="search-form" action="/search" method="get">
        <input name="q" defaultValue={q} aria-label="Поиск по каталогу" placeholder="Поиск по каталогу" />
        <button className="btn red" type="submit">Найти</button>
      </form>
      {q.trim() ? <SearchGoal q={q} /> : null}
      {result?.layoutQuery ? (
        <p className="search-note">Показаны результаты по запросу «{result.layoutQuery}»</p>
      ) : null}
      {!result ? (
        <p>Введите запрос.</p>
      ) : (
        <>
          <p className="search-count">Найдено {found.length}</p>
          {found.length === 0 ? (
            <div className="search-empty">
              <p>Ничего не нашли</p>
              <nav className="cat-links" aria-label="Разделы каталога">
                <Link href="/catalog">Весь каталог</Link>
                {categories.map((category) => (
                  <Link key={category.uid} href={categoryHref(category.title)}>{category.title}</Link>
                ))}
              </nav>
              <div className="actions">
                <a className="btn red" href={site.whatsapp} target="_blank" rel="noreferrer">
                  WhatsApp — спросите менеджера
                </a>
                <a className="btn light" href={site.telegram} target="_blank" rel="noreferrer">
                  Telegram — спросите менеджера
                </a>
              </div>
            </div>
          ) : (
            <div className="grid">
              {found.map((product) => (
                <Link key={product.slug} href={product.path} className="card">
                  <span className="card-media">
                    <CardImage src={product.image} alt={product.title} />
                  </span>
                  <div>
                    <small>{product.categories.join(" · ")}</small>
                    <strong>{product.title}</strong>
                    <span>{priceLabel(product.price)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
