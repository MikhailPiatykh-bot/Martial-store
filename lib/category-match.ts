export function productSlugTail(slug: string) {
  const match = /^(\d+)-(\d+)-(.+)$/.exec(slug);
  return match?.[3] ?? slug;
}

export function compileTail(pattern: string | null) {
  if (!pattern) return null;
  return new RegExp(`^(?:${pattern})$`);
}

export function productMatchesRule(
  product: { slug: string; categories: string[] },
  fromCategories: string[],
  tailRe: RegExp | null,
) {
  if (fromCategories.some((title) => product.categories.includes(title))) return true;
  return Boolean(tailRe && tailRe.test(productSlugTail(product.slug)));
}
