import { CatalogView } from "@/components/CatalogView";
import { products, toCard } from "@/lib/catalog";
import { pageMeta } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata = pageMeta({
  path: "/catalog",
  title: "Каталог товаров для ушу — мечи, оружие, обувь, ифу | Martial Store",
  description:
    "Мечи дао и цзянь, традиционное оружие, обувь Feiyue, ифу, чехлы, палки и копья, саньда. Всё в наличии в Москве, отправка СДЭК по России.",
});

export default function CatalogPage() {
  return (
    <CatalogView
      title="Каталог"
      cards={products.map(toCard)}
      activeCategory={null}
    />
  );
}
