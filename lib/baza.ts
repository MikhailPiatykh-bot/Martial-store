import posts from "@/data/baza.json";
import { type BazaPost } from "@/lib/baza-ui";

export { bazaEmbedSrc, bazaExcerpt, bazaPath, type BazaPost } from "@/lib/baza-ui";

const sectionOrder = ["Martial Store академия", "Китай", "КАЙШИ"] as const;

export const bazaPosts = posts as BazaPost[];

export const bazaSections = sectionOrder.map((title) => ({
  title,
  posts: bazaPosts
    .filter((post) => post.part === title)
    .sort((a, b) => b.date.localeCompare(a.date)),
}));

export function bazaPostBySlug(slug: string) {
  return bazaPosts.find((post) => post.slug === slug);
}
