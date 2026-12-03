import { NextResponse, type NextRequest } from "next/server";
import { FILTER_KEY, categorySlugByTitle } from "@/lib/catalog-ui";

const APEX = "https://martial-store.ru";
const WWW_HOST = "www.martial-store.ru";

function hostnameFrom(value: string | null) {
  if (!value) return "";
  const first = value.split(",")[0]?.trim().toLowerCase() ?? "";
  return first.replace(/:\d+$/, "");
}

function requestHost(request: NextRequest) {
  return hostnameFrom(request.headers.get("x-forwarded-host")) || hostnameFrom(request.headers.get("host"));
}

export function middleware(request: NextRequest) {
  const host = requestHost(request);
  const url = request.nextUrl;
  const categoryName = url.searchParams.get(FILTER_KEY);
  const categorySlug = categoryName ? categorySlugByTitle[categoryName] : undefined;

  if (url.pathname === "/catalog" && categorySlug) {
    return NextResponse.redirect(new URL(`/catalog/${categorySlug}`, APEX), 301);
  }

  if (host === WWW_HOST) {
    return NextResponse.redirect(new URL(`${url.pathname}${url.search}`, APEX), 301);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    {
      source: "/:path*",
      has: [{ type: "host", value: "www.martial-store.ru" }],
    },
    {
      source: "/:path*",
      has: [{ type: "header", key: "x-forwarded-host", value: "www\\.martial-store\\.ru(?::\\d+)?(?:,.*)?" }],
    },
    {
      source: "/catalog",
      has: [{ type: "query", key: "tfc_storepartuid[940665966]" }],
    },
  ],
};
