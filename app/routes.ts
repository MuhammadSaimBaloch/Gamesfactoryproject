import { index, route, type RouteConfig } from "@react-router/dev/routes";
const storefront = process.env.GFP_TARGET === "aws";
export default [
  index("routes/home.tsx"),
  ...[
    "shop",
    "category/:slug",
    "platform/:slug",
    "controllers",
    "games",
    "pre-orders",
    "search",
  ].map((p, i) => route(p, "routes/catalogue.tsx", { id: `catalogue-${i}` })),
  route("product/:slug", "routes/product.tsx"),
  route("cart", "routes/cart.tsx"),
  ...(storefront
    ? []
    : [
        route("checkout", "routes/checkout.tsx"),
        route("services/*", "routes/services.tsx"),
      ]),
  ...[
    "about",
    "branches",
    "contact",
    "faq",
    "policies/shipping",
    "policies/returns",
    "privacy",
    "policies/payment",
    "policies/warranty",
  ].map((p, i) => route(p, "routes/information.tsx", { id: `info-${i}` })),
  ...(storefront
    ? [route("api/*", "routes/storefront-api.ts")]
    : [route("admin/*", "routes/admin.tsx"), route("api/*", "routes/api.ts")]),
  route("media/*", "routes/media.ts"),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("robots.txt", "routes/robots.ts"),
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
