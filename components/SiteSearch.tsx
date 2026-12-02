"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { SiteImage } from "@/components/SiteImage";
import { priceLabel } from "@/lib/catalog-ui";
import { normalizeSearch } from "@/lib/search-core";
import type { SearchProduct } from "@/lib/search-core";

type Suggest = (query: string, limit?: number) => SearchProduct[];

export function SiteSearch() {
  const router = useRouter();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [suggest, setSuggest] = useState<Suggest | null>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    let cancelled = false;
    import("@/lib/search-client").then((mod) => {
      if (!cancelled) setSuggest(() => mod.suggestProducts);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node) || rootRef.current?.contains(target)) return;
      closeSearch();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      closeSearch();
      buttonRef.current?.focus();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const suggestions = useMemo(() => {
    if (!open || !suggest || normalizeSearch(query).length < 2) return [];
    return suggest(query, 6);
  }, [open, query, suggest]);

  useEffect(() => {
    setActive(-1);
  }, [query]);

  function closeSearch() {
    setOpen(false);
    setQuery("");
    setActive(-1);
  }

  function goToSearch() {
    const q = query.trim();
    if (!q) return;
    closeSearch();
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  function onInputKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current) => Math.min(current + 1, suggestions.length - 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => Math.max(current - 1, -1));
      return;
    }
    if (event.key !== "Enter") return;
    event.preventDefault();
    const picked = active >= 0 ? suggestions[active] : undefined;
    if (picked) {
      closeSearch();
      router.push(picked.path);
      return;
    }
    goToSearch();
  }

  return (
    <div className={open ? "header-search is-open" : "header-search"} ref={rootRef}>
      <button
        ref={buttonRef}
        className="search-btn"
        type="button"
        aria-label="Поиск"
        aria-expanded={open}
        aria-controls={open ? "site-search-panel" : undefined}
        onClick={() => {
          if (open) closeSearch();
          else setOpen(true);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.25" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M15.2 15.2 20.5 20.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      {open ? (
        <div className="search-panel" id="site-search-panel">
          <form
            action="/search"
            method="get"
            onSubmit={(event) => {
              event.preventDefault();
              goToSearch();
            }}
          >
            <input
              ref={inputRef}
              name="q"
              value={query}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={suggestions.length > 0}
              aria-controls={listId}
              aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
              aria-label="Поиск по каталогу"
              placeholder="Поиск по каталогу"
              autoComplete="off"
              enterKeyHint="search"
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onInputKey}
            />
          </form>
          {suggestions.length > 0 ? (
            <ul className="search-suggest" id={listId} role="listbox">
              {suggestions.map((product, index) => (
                <li key={product.slug} id={`${listId}-${index}`} role="option" aria-selected={active === index}>
                  <Link
                    href={product.path}
                    className={active === index ? "is-active" : undefined}
                    onClick={() => closeSearch()}
                  >
                    {product.image ? (
                      <SiteImage src={product.image} alt="" width={96} height={96} sizes="48px" />
                    ) : (
                      <span className="ph" />
                    )}
                    <strong>{product.title}</strong>
                    <span>{priceLabel(product.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
