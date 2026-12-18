import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Article } from "@/components/Article";
import { CatalogView } from "@/components/CatalogView";
import { SiteImage } from "@/components/SiteImage";
import { productsInCategory, toCard } from "@/lib/catalog";
import { categories, categoryHref, categoryImage } from "@/lib/catalog-ui";
import { disciplineBySlug, disciplines } from "@/lib/disciplines";
import { pageMeta } from "@/lib/seo";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return disciplines.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const discipline = disciplineBySlug(slug);
  if (!discipline) return { title: { absolute: "Раздел не найден" } };
  return pageMeta({
    path: `/razdel/${discipline.slug}`,
    title: `${discipline.title} — Martial Store`,
    description: `${discipline.title} в Martial Store. Шоурум в Москве, доставка СДЭК по России.`,
  });
}

export default async function DisciplinePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const discipline = disciplineBySlug(slug);
  if (!discipline) notFound();

  if (discipline.kind === "products" && discipline.categoryTitle) {
    const cards = productsInCategory(discipline.categoryTitle).map(toCard);
    return (
      <CatalogView
        title={discipline.title}
        kicker=""
        cards={cards}
        activeCategory={discipline.categoryTitle}
        showCategories={false}
        showFilters={false}
      />
    );
  }

  if (discipline.kind === "categories") {
    const tiles = categories.filter((category) => category.title !== "Саньда" && category.title !== "Распродажа");
    return (
      <section className="section">
        <div className="wrap">
          <div className="page-title">
            <h1>{discipline.title}</h1>
          </div>
          <div className="cats">
            {tiles.map((category) => {
              const image = categoryImage(category.title);
              return (
                <Link key={category.uid} className={image ? "cat has-photo" : "cat"} href={categoryHref(category.title)}>
                  {image ? (
                    <SiteImage src={image} alt={category.title} width={640} height={640} sizes="(max-width: 700px) 46vw, 220px" />
                  ) : null}
                  <span>{category.title}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  return (
    <Article title={discipline.title}>
      <p>В этом разделе пока нет товаров.</p>
    </Article>
  );
}
