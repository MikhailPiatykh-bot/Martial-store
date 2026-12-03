import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { searchCatalog, type SearchData } from "../lib/search-core.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function loadIndex(): SearchData {
  const raw: unknown = JSON.parse(readFileSync(join(root, "data/search-index.json"), "utf8"));
  if (!raw || typeof raw !== "object") throw new Error("data/search-index.json пуст");
  const data = raw as SearchData;
  if (!Array.isArray(data.products) || !Array.isArray(data.groups) || !Array.isArray(data.stop)) {
    throw new Error("data/search-index.json: неверная форма");
  }
  return data;
}

type SynonymGroup = { canonical?: string; label?: string };

function labelsByCanonical() {
  const raw: unknown = JSON.parse(readFileSync(join(root, "data/search-synonyms.json"), "utf8"));
  const map = new Map<string, string>();
  if (!Array.isArray(raw)) return map;
  for (const group of raw as SynonymGroup[]) {
    if (typeof group.canonical === "string" && typeof group.label === "string") map.set(group.canonical, group.label);
  }
  return map;
}

const expected: { query: string; group: string; titles: string[] }[] = [
  { query: "меч", group: "Меч (общее)", titles: ["Меч цзянь для ушу", "Меч дао для ушу", "Меч нань дао для ушу (южный)"] },
  { query: "цзянь", group: "Меч цзянь", titles: ["Меч цзянь для ушу", "Гуйдин цзянь — соревновательный меч для ушу", "Тайцзи цзянь — меч для тайцзи"] },
  { query: "джань", group: "Меч цзянь", titles: ["Меч цзянь для ушу", "Гуйдин цзянь — соревновательный меч для ушу", "Тайцзи цзянь — меч для тайцзи"] },
  { query: "сабля", group: "Дао (сабля)", titles: ["Меч дао для ушу", "Гуйдин дао — соревновательный меч для ушу", "Меч нань дао для ушу (южный)"] },
  { query: "фейюэ", group: "Feiyue (кеды)", titles: ["Кеды Feiyue для ушу на липучке", "Кеды Feiyue для ушу, белые", "Кеды Feiyue для ушу, красные"] },
  { query: "feiyue", group: "Feiyue (кеды)", titles: ["Кеды Feiyue для ушу на липучке", "Кеды Feiyue для ушу, белые", "Кеды Feiyue для ушу, красные"] },
  { query: "ифу", group: "Ифу (форма для ушу)", titles: ["Ифу для ушу, атлас, белый", "Ифу для ушу, атлас, красный", "Ифу для ушу, атлас, чёрный"] },
  { query: "шест", group: "Гунь (шест, палка)", titles: ["Палка-шест гунь для ушу", "Гунь для ушу из углеволокна, спортивный", "Чехол для шеста гунь"] },
  { query: "кисть", group: "Кисть на цзянь", titles: ["Кисть для цзянь красная", "Кисть для цзянь розовая", "Кисть для цзянь синяя"] },
  { query: "кисточка", group: "Кисть на цзянь", titles: ["Кисть для цзянь красная", "Кисть для цзянь розовая", "Кисть для цзянь синяя"] },
  { query: "борода", group: "Борода для копья", titles: ["Борода для копья", "Борода для копья белая", "Борода для копья черная"] },
  { query: "бороду", group: "Борода для копья", titles: ["Борода для копья", "Борода для копья белая", "Борода для копья черная"] },
  { query: "палка", group: "Гунь (шест, палка)", titles: ["Палка-шест гунь для ушу", "Гунь для ушу из углеволокна, спортивный", "Чехол для шеста гунь"] },
  { query: "посох", group: "Гунь (шест, палка)", titles: ["Палка-шест гунь для ушу", "Гунь для ушу из углеволокна, спортивный", "Чехол для шеста гунь"] },
  { query: "бацзы", group: "Бацзи дао", titles: ["Меч бацзи дао для ушу"] },
  { query: "бацзи", group: "Бацзи дао", titles: ["Меч бацзи дао для ушу"] },
  { query: "бацзицюань", group: "Бацзи дао", titles: ["Меч бацзи дао для ушу"] },
  { query: "детские кеды", group: "Детская обувь", titles: ["Кеды Feiyue для ушу на липучке", "Кеды Feiyue для ушу, белые", "Кеды Feiyue для ушу, красные"] },
  { query: "детский ифу", group: "Детское ифу", titles: ["Ифу для ушу, атлас, белый", "Ифу для ушу, атлас, красный", "Ифу для ушу, атлас, чёрный"] },
  { query: "дадзянь", group: "Мечи «Да цзянь» (мягкие, дуаньбин)", titles: ["Мечи дацзень"] },
  { query: "дацзянь", group: "Мечи «Да цзянь» (мягкие, дуаньбин)", titles: ["Мечи дацзень"] },
];

function titlesOf(data: SearchData, query: string) {
  return searchCatalog(data, query).products.map((product) => product.title);
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function main() {
  const data = loadIndex();
  const labels = labelsByCanonical();
  const lines = ["| Запрос | Группа | Первые 3 результата |", "|---|---|---|"];
  const failures: string[] = [];

  for (const row of expected) {
    const result = searchCatalog(data, row.query);
    const got = result.products.slice(0, row.titles.length).map((product) => product.title);
    const group = result.groups[0] ? labels.get(result.groups[0]) ?? result.groups[0] : "—";
    lines.push(`| \`${row.query}\` | ${group} | ${got.join(" / ") || "—"} |`);
    if (group !== row.group || got.join("\n") !== row.titles.join("\n")) {
      failures.push(`${row.query}: ждали «${row.group}» / ${row.titles.join(" / ")}; получили «${group}» / ${got.join(" / ")}`);
    }
  }

  const layout = searchCatalog(data, "rtls");
  assert(layout.layoutQuery === "кеды", `rtls: layoutQuery = ${layout.layoutQuery}`);
  assert(layout.products[0]?.title === "Кеды Feiyue для ушу на липучке", "rtls: первая карточка не кеды");
  assert(titlesOf(data, "фейуэ")[0]?.includes("Feiyue") === true, "фейуэ не нашёл Feiyue");
  assert(titlesOf(data, "фейюээ")[0]?.includes("Feiyue") === true, "опечатка фейюээ не нашла Feiyue");
  assert(searchCatalog(data, "ушу").products.length === data.products.length, "ушу сузил каталог");
  assert(searchCatalog(data, "меч для ушу").products.length > 0, "меч для ушу пустой");
  assert(searchCatalog(data, "меч для ушу").products[0]?.title === "Меч цзянь для ушу", "меч для ушу: не тот первый товар");
  const nunchaku = searchCatalog(data, "нунчаки").products;
  assert(nunchaku.length === 3, `нунчаки: ${nunchaku.length} товаров, ждали 3`);
  const shirt = titlesOf(data, "майка");
  assert(shirt[0] === "Спортивная футболка голубая" && shirt[1] === "Спортивная футболка розовая", `майка: ${shirt.slice(0, 3).join(" / ")}`);
  assert(shirt[2]?.includes("саньда") === true, "майка: форма саньда не следом за футболками");
  const suit = titlesOf(data, "костюм");
  assert(suit[0]?.startsWith("Ифу для ушу") === true, "костюм: первым должен быть ифу");
  assert(suit[7]?.includes("саньда") === true, `костюм: после ифу ждали форму саньда, получили «${suit[7] ?? ""}»`);
  const uniform = titlesOf(data, "форма");
  assert(uniform[0]?.startsWith("Ифу для ушу") === true && uniform[7]?.includes("саньда") === true, "форма: не ифу, затем саньда");

  for (const query of ["палка", "посох"]) {
    const found = searchCatalog(data, query).products.map((product) => product.slug);
    assert(!found.some((slug) => slug.includes("syanzegun")), `${query} показал сянзегунь`);
    assert(!found.some((slug) => slug.includes("kope")), `${query} показал копьё`);
  }
  for (const query of ["кисть", "кисточка"]) {
    const found = searchCatalog(data, query).products.map((product) => product.title);
    assert(!found.some((title) => title.startsWith("Борода")), `${query} показал бороду для копья`);
  }
  const gun = searchCatalog(data, "гунь").products;
  const gunAt = gun.findIndex((product) => product.title.startsWith("Палка-шест"));
  const sanAt = gun.findIndex((product) => product.slug.includes("syanzegun"));
  assert(gunAt === 0, "гунь: палка-шест не первая");
  assert(sanAt === -1 || sanAt > 3, "гунь: сянзегунь поднялся выше гуней");

  console.log(lines.join("\n"));
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log(`ok, ${expected.length} запросов`);
}

main();
