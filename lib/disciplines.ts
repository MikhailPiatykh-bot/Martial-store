export type Discipline = {
  slug: string;
  title: string;
  image: string;
  kind: "categories" | "products" | "soon";
  categoryTitle?: string;
};

export const disciplines: Discipline[] = [
  {
    slug: "ushu-taolu",
    title: "Ушу таолу",
    image: "/sections/ushu-taolu.jpg",
    kind: "categories",
  },
  {
    slug: "ushu-sanda",
    title: "Ушу саньда",
    image: "/sections/ushu-sanda.jpg",
    kind: "products",
    categoryTitle: "Саньда",
  },
  {
    slug: "taiczi-i-cigun",
    title: "Тайцзи и цигун",
    image: "/sections/taiji-white.jpg",
    kind: "products",
    categoryTitle: "Тайцзи и цигун",
  },
  {
    slug: "karate",
    title: "Каратэ",
    image: "/sections/karate.jpg",
    kind: "products",
    categoryTitle: "Каратэ",
  },
  {
    slug: "thekvondo",
    title: "Тхэквондо",
    image: "/sections/taekwondo.jpg",
    kind: "products",
    categoryTitle: "Тхэквондо",
  },
  {
    slug: "rasprodazha",
    title: "Распродажа",
    image: "/sections/rasprodazha.jpg",
    kind: "products",
    categoryTitle: "Распродажа",
  },
];

export function disciplineHref(slug: string) {
  return `/razdel/${slug}`;
}

export function disciplineBySlug(slug: string) {
  return disciplines.find((item) => item.slug === slug);
}
