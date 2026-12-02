// Client-safe search. The catalog JSON never comes through here: callers pass
// the small build-time index (data/search-index.json).

export type SearchProduct = {
  slug: string;
  path: string;
  title: string;
  seoTitle: string;
  lead: string;
  categories: string[];
  text: string;
  price: number;
  image: string;
  colors: string[];
};

export type SearchGroup = {
  canonical: string;
  synonyms: string[];
  slugs: string[];
};

export type SearchData = {
  products: SearchProduct[];
  groups: SearchGroup[];
  stop: string[];
};

export type SearchResult = {
  products: SearchProduct[];
  /** Set when nothing matched until the keyboard layout was swapped. */
  layoutQuery: string | null;
  /** Canonical terms of the groups that won, in file order. */
  groups: string[];
};

const EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const RU = "йцукенгшщзхъфывапролджэячсмитьбю";

const toOther = new Map<string, string>();
for (let i = 0; i < EN.length; i++) {
  const en = EN[i];
  const ru = RU[i];
  if (!en || !ru) break;
  toOther.set(en, ru);
  toOther.set(en.toUpperCase(), ru.toUpperCase());
  toOther.set(ru, en);
  toOther.set(ru.toUpperCase(), en.toUpperCase());
}

/** Lower case, ё→е, punctuation to a space, repeated spaces collapsed. */
export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/ +/g, " ")
    .trim();
}

export function tokenizeSearch(value: string): string[] {
  const normalized = normalizeSearch(value);
  return normalized ? normalized.split(" ") : [];
}

/** QWERTY ↔ ЙЦУКЕН. Unmapped characters stay as they are. */
export function swapLayout(value: string): string {
  let out = "";
  for (const char of value) out += toOther.get(char) ?? char;
  return out;
}

type PreparedProduct = SearchProduct & {
  index: number;
  titleNorm: string;
  seoNorm: string;
  leadNorm: string;
  textNorm: string;
  catNorm: string;
  colorNorm: string;
  blob: string;
};

type PreparedGroup = {
  canonical: string;
  canonicalNorm: string;
  slugs: string[];
  fileIndex: number;
};

type Prepared = {
  products: PreparedProduct[];
  bySlug: Map<string, PreparedProduct>;
  groups: PreparedGroup[];
  phraseToGroups: Map<string, number[]>;
  stopPhrases: string[][];
  words: Set<string>;
  synonymWords: Set<string>;
  buckets: Map<number, string[]>;
};

const preparedCache = new WeakMap<SearchData, Prepared>();

function addWord(target: Prepared, word: string, fromSynonym: boolean) {
  if (!word) return;
  target.words.add(word);
  if (fromSynonym) target.synonymWords.add(word);
}

function prepare(data: SearchData): Prepared {
  const cached = preparedCache.get(data);
  if (cached) return cached;

  const prepared: Prepared = {
    products: [],
    bySlug: new Map(),
    groups: [],
    phraseToGroups: new Map(),
    stopPhrases: [],
    words: new Set(),
    synonymWords: new Set(),
    buckets: new Map(),
  };

  data.products.forEach((product, index) => {
    const titleNorm = normalizeSearch(product.title);
    const seoNorm = normalizeSearch(product.seoTitle);
    const leadNorm = normalizeSearch(product.lead);
    const textNorm = normalizeSearch(product.text);
    const catNorm = normalizeSearch(product.categories.join(" "));
    const colorNorm = normalizeSearch(product.colors.join(" "));
    const entry: PreparedProduct = {
      ...product,
      index,
      titleNorm,
      seoNorm,
      leadNorm,
      textNorm,
      catNorm,
      colorNorm,
      blob: [titleNorm, seoNorm, leadNorm, textNorm, catNorm, colorNorm].filter(Boolean).join(" "),
    };
    prepared.products.push(entry);
    prepared.bySlug.set(product.slug, entry);
    for (const word of entry.blob.split(" ")) addWord(prepared, word, false);
  });

  data.groups.forEach((group, fileIndex) => {
    const canonicalNorm = normalizeSearch(group.canonical);
    prepared.groups.push({
      canonical: group.canonical,
      canonicalNorm,
      slugs: group.slugs,
      fileIndex,
    });
    const phrases = [group.canonical, ...group.synonyms];
    for (const phrase of phrases) {
      const normalized = normalizeSearch(phrase);
      if (!normalized) continue;
      const list = prepared.phraseToGroups.get(normalized);
      if (list) list.push(fileIndex);
      else prepared.phraseToGroups.set(normalized, [fileIndex]);
      for (const word of normalized.split(" ")) addWord(prepared, word, true);
    }
  });

  const seenStop = new Set<string>();
  for (const phrase of data.stop) {
    const normalized = normalizeSearch(phrase);
    if (!normalized || seenStop.has(normalized)) continue;
    seenStop.add(normalized);
    prepared.stopPhrases.push(normalized.split(" "));
    for (const word of normalized.split(" ")) addWord(prepared, word, true);
  }
  prepared.stopPhrases.sort((a, b) => b.length - a.length);

  for (const word of prepared.words) {
    const list = prepared.buckets.get(word.length);
    if (list) list.push(word);
    else prepared.buckets.set(word.length, [word]);
  }

  preparedCache.set(data, prepared);
  return prepared;
}

function levenshtein(left: string, right: string, max: number): number {
  if (Math.abs(left.length - right.length) > max) return max + 1;
  let prev = new Array<number>(right.length + 1);
  let next = new Array<number>(right.length + 1);
  for (let j = 0; j <= right.length; j++) prev[j] = j;
  for (let i = 1; i <= left.length; i++) {
    next[0] = i;
    let rowBest = next[0];
    const leftChar = left[i - 1];
    for (let j = 1; j <= right.length; j++) {
      const cost = leftChar === right[j - 1] ? 0 : 1;
      const del = (prev[j] ?? max + 1) + 1;
      const ins = (next[j - 1] ?? max + 1) + 1;
      const sub = (prev[j - 1] ?? max + 1) + cost;
      const value = del < ins ? (del < sub ? del : sub) : ins < sub ? ins : sub;
      next[j] = value;
      if (value < rowBest) rowBest = value;
    }
    if (rowBest > max) return max + 1;
    const swap = prev;
    prev = next;
    next = swap;
  }
  return prev[right.length] ?? max + 1;
}

function bestFuzzy(token: string, prepared: Prepared): string | null {
  const max = token.length >= 8 ? 2 : 1;
  let best: string | null = null;
  let bestDistance = max + 1;
  let bestSynonym = false;
  for (let length = token.length - max; length <= token.length + max; length++) {
    const bucket = prepared.buckets.get(length);
    if (!bucket) continue;
    for (const word of bucket) {
      if (word === token) continue;
      const distance = levenshtein(token, word, max);
      if (distance > max || distance === 0) continue;
      const synonym = prepared.synonymWords.has(word);
      const better =
        distance < bestDistance ||
        (distance === bestDistance && synonym && !bestSynonym) ||
        (distance === bestDistance && synonym === bestSynonym && (best === null || word < best));
      if (!better) continue;
      best = word;
      bestDistance = distance;
      bestSynonym = synonym;
    }
  }
  return best;
}

/** Words of 5+ letters that are not in the dictionary may move by 1 (or 2 from 8). */
function resolveTokens(tokens: string[], prepared: Prepared): string[] {
  return tokens.map((token) => {
    if (prepared.words.has(token) || token.length < 5) return token;
    return bestFuzzy(token, prepared) ?? token;
  });
}

function stripStop(tokens: string[], stopPhrases: string[][]): string[] {
  if (!tokens.length || !stopPhrases.length) return tokens;
  const removed = new Array<boolean>(tokens.length).fill(false);
  for (const phrase of stopPhrases) {
    const size = phrase.length;
    for (let i = 0; i + size <= tokens.length; i++) {
      let fits = true;
      for (let k = 0; k < size; k++) {
        if (removed[i + k] || tokens[i + k] !== phrase[k]) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;
      for (let k = 0; k < size; k++) removed[i + k] = true;
    }
  }
  return tokens.filter((_, index) => !removed[index]);
}

function matchGroups(tokens: string[], prepared: Prepared): PreparedGroup[] {
  let bestLen = 0;
  const ids = new Set<number>();
  for (let start = 0; start < tokens.length; start++) {
    let phrase = "";
    for (let end = start; end < tokens.length; end++) {
      phrase = phrase ? `${phrase} ${tokens[end]}` : tokens[end] ?? "";
      const found = prepared.phraseToGroups.get(phrase);
      if (!found) continue;
      const len = end - start + 1;
      if (len < bestLen) continue;
      if (len > bestLen) {
        bestLen = len;
        ids.clear();
      }
      for (const id of found) ids.add(id);
    }
  }
  return [...ids]
    .sort((a, b) => a - b)
    .map((id) => prepared.groups[id])
    .filter((group): group is PreparedGroup => Boolean(group));
}

function fieldHas(haystack: string, tokens: string[]) {
  return tokens.every((token) => haystack.includes(token));
}

function textScore(product: PreparedProduct, tokens: string[]) {
  if (fieldHas(product.titleNorm, tokens)) return 6;
  if (fieldHas(product.seoNorm, tokens)) return 5;
  if (fieldHas(product.leadNorm, tokens)) return 4;
  if (fieldHas(product.catNorm, tokens)) return 3;
  if (fieldHas(product.colorNorm, tokens)) return 2;
  if (fieldHas(product.textNorm, tokens)) return 1;
  return 0;
}

/**
 * Decisions from 02.12 that the synonym file cannot express by itself:
 * «палка» / «посох» must not surface spears or саньцзегунь (their titles
 * contain «палка»), and «кисть» / «кисточка» must not surface the spear tassel.
 * Longer phrases such as «кисть для копья» still match their own group.
 */
function slugsHiddenFromTail(matched: PreparedGroup[], textTokens: string[], prepared: Prepared): Set<string> {
  const hidden = new Set<string>();
  if (textTokens.length !== 1) return hidden;
  const token = textTokens[0];
  const names = new Set(matched.map((group) => group.canonicalNorm));
  const ban: string[] = [];
  if (names.has("гунь") && (token === "палка" || token === "палки" || token === "палку" || token === "посох")) {
    ban.push("сянзегунь", "цян");
  }
  if (
    names.has("кисть") &&
    !names.has("борода для копья") &&
    (token === "кисть" || token === "кисти" || token === "кисточка" || token === "кисточки")
  ) {
    ban.push("борода для копья");
  }
  if (!ban.length) return hidden;
  for (const group of prepared.groups) {
    if (!ban.includes(group.canonicalNorm)) continue;
    for (const slug of group.slugs) hidden.add(slug);
  }
  return hidden;
}

/**
 * Two decisions from 02.12 are not what file order produces:
 * «майка» is listed on «Форма саньда» higher in the file than on «Футболки»,
 * but t-shirts must come first. «костюм» is only on the ifu group, and the
 * sanda uniform must follow those cards.
 */
function applyDecisions(matched: PreparedGroup[], textTokens: string[], prepared: Prepared): PreparedGroup[] {
  const groups = [...matched];
  const only = textTokens.length === 1 ? textTokens[0] : "";
  if (only === "майка") {
    const weight = (group: PreparedGroup) => {
      if (group.canonicalNorm === "футболка") return 0;
      if (group.canonicalNorm === "форма саньда") return 1;
      return 2;
    };
    groups.sort((a, b) => weight(a) - weight(b) || a.fileIndex - b.fileIndex);
  }
  if (
    only === "костюм" &&
    groups.some((group) => group.canonicalNorm === "ифу") &&
    !groups.some((group) => group.canonicalNorm === "форма саньда")
  ) {
    const sanda = prepared.groups.find((group) => group.canonicalNorm === "форма саньда");
    const ifuAt = groups.findIndex((group) => group.canonicalNorm === "ифу");
    if (sanda && ifuAt >= 0) groups.splice(ifuAt + 1, 0, sanda);
  }
  return groups;
}

function runQuery(tokens: string[], prepared: Prepared): SearchResult {
  const textTokens = stripStop(tokens, prepared.stopPhrases);
  const matched = applyDecisions(matchGroups(tokens, prepared), textTokens, prepared);
  const seen = new Set<string>();
  const products: SearchProduct[] = [];
  for (const group of matched) {
    for (const slug of group.slugs) {
      if (seen.has(slug)) continue;
      const product = prepared.bySlug.get(slug);
      if (!product) continue;
      seen.add(slug);
      products.push(product);
    }
  }

  const hidden = slugsHiddenFromTail(matched, textTokens, prepared);
  if (textTokens.length === 0) {
    for (const product of prepared.products) {
      if (seen.has(product.slug) || hidden.has(product.slug)) continue;
      products.push(product);
    }
  } else {
    const tail = prepared.products.filter(
      (product) => !seen.has(product.slug) && !hidden.has(product.slug) && fieldHas(product.blob, textTokens),
    );
    tail.sort((a, b) => textScore(b, textTokens) - textScore(a, textTokens) || a.index - b.index);
    for (const product of tail) products.push(product);
  }

  return {
    products,
    layoutQuery: null,
    groups: matched.map((group) => group.canonical),
  };
}

export function searchCatalog(data: SearchData, query: string, layoutPass = false): SearchResult {
  const prepared = prepare(data);
  const tokens = resolveTokens(tokenizeSearch(query), prepared);
  if (!tokens.length) return { products: [], layoutQuery: null, groups: [] };

  const result = runQuery(tokens, prepared);
  if (result.products.length > 0 || layoutPass) return result;

  const swapped = swapLayout(query);
  const swappedNorm = normalizeSearch(swapped);
  if (!swappedNorm || swappedNorm === normalizeSearch(query)) return result;
  const again = searchCatalog(data, swapped, true);
  if (!again.products.length) return result;
  return { ...again, layoutQuery: swappedNorm };
}
