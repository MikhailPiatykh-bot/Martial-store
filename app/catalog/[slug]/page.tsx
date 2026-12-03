import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogView } from "@/components/CatalogView";
import { categories, categoryHref, toCard } from "@/lib/catalog";
import {
  breadcrumbListLd,
  breadcrumbsFor,
  categoryPageBySlug,
  categoryPages,
  isIndexable,
  itemListLd,
  productsForPage,
  subpagesFor,
} from "@/lib/category-pages";
import { jsonLdHtml, pageMeta } from "@/lib/seo";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return categoryPages.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = categoryPageBySlug(slug);
  if (!page) return { title: { absolute: "Раздел не найден" } };
  const meta = pageMeta({
    path: `/catalog/${page.slug}`,
    title: page.title,
    description: page.description,
  });
  if (!isIndexable(page)) return { ...meta, robots: { index: false, follow: true } };
  return meta;
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = categoryPageBySlug(slug);
  if (!page) notFound();
  const list = productsForPage(page.slug);
  const crumbs = breadcrumbsFor(page.slug);
  const chips = subpagesFor(page.slug).map((item) => ({
    name: item.name,
    href: `/catalog/${item.slug}`,
    current: item.slug === page.slug,
  }));
  const saleEmpty = page.slug === "rasprodazha" && list.length === 0;
  const emptyLinks = saleEmpty
    ? [
        { name: "Весь каталог", href: "/catalog" },
        ...categories
          .filter((category) => category.title !== "Распродажа")
          .map((category) => ({ name: category.title, href: categoryHref(category.title) })),
      ]
    : undefined;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(breadcrumbListLd(crumbs)) }}
      />
      {list.length > 0 ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(itemListLd(list)) }}
        />
      ) : null}
      <CatalogView
        title={page.h1}
        cards={list.map(toCard)}
        activeCategory={page.slug}
        showCategories={false}
        intro={page.intro}
        breadcrumbs={crumbs.map((crumb) => ({ name: crumb.name, href: crumb.path }))}
        subpages={chips}
        emptyText={saleEmpty ? "Сейчас в распродаже нет товаров" : undefined}
        emptyLinks={emptyLinks}
      />
    </>
  );
}
