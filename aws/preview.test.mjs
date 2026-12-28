import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { storefront } from "./server.mjs";
import { openCatalogue } from "./catalogue.mjs";

let base;
const app = storefront();
before(async () => {
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  base = "http://127.0.0.1:" + app.address().port;
});
after(() => app.close());

test("HTTP health, SSR HTML and generated assets work without Cloudflare", async () => {
  const health = await fetch(base + "/health");
  assert.equal(health.status, 200);
  assert.equal(await health.text(), "ok");
  const res = await fetch(base);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Catalogue preview/);
  assert.match(html, /\/product\//);
  assert.ok(res.headers.get("content-security-policy")?.includes("'nonce-"));
  assert.ok(!res.headers.has("set-cookie"));
  for (const pattern of [
    /\/assets\/[\w.-]+\.js/,
    /\/assets\/[\w.-]+\.css/,
    /\/catalogue\/optimized\/[\w.-]+\.webp/,
  ]) {
    const resource = html.match(pattern)?.[0];
    assert.ok(resource);
    assert.equal(
      (await fetch(base + resource, { method: "HEAD" })).status,
      200,
    );
  }
});
test("search reads the catalogue and the product page is rendered on the server", async () => {
  const { items } = await (await fetch(base + "/api/search?q=xbox")).json();
  assert.ok(items.length > 0);
  const response = await fetch(base + "/product/" + items[0].slug);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(html.includes(items[0].name));
  assert.doesNotMatch(html, /Buy now|action="\/services|href="\/checkout/);
  assert.equal((await fetch(base + "/shop.data")).status, 200);
  assert.equal((await fetch(base + "/shop")).status, 200);
});
test("sensitive routes, non-public files and all mutations stay closed", async () => {
  for (const path of [
    "/admin",
    "/account",
    "/checkout",
    "/services/contact",
    "/api/orders",
    "/api/admin/backup",
    "/media/products/fade.webp",
    "/catalogue.sqlite",
    "/.env",
    "/catalogue/sources.json",
    "/assets/%2e%2e%2fserver%2findex.js",
  ]) {
    const res = await fetch(base + path);
    assert.equal(res.status, 404, path);
    await res.body?.cancel();
  }
  for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
    assert.equal((await fetch(base + "/api/orders", { method })).status, 405);
  }
});
test("SQL adapter preserves positional joins and enforces read-only storage", async () => {
  const { DB, close } = openCatalogue();
  try {
    assert.deepEqual(
      await DB.prepare("select ? as x, ? as x").bind(1, 2).raw(),
      [[1, 2]],
    );
    assert.equal(await DB.prepare("select 1 where 0").first(), null);
    await assert.rejects(DB.prepare("DELETE FROM products").all(), /readonly/);
  } finally {
    close();
  }
});

test("storefront backfills prices and platform collections before packaging", async () => {
  const { DB, close } = openCatalogue();
  try {
    const rows = await DB.prepare(
      "SELECT p.platform, p.product_type, d.generation, COUNT(DISTINCT p.id) AS entries, MIN(v.price_pkr) AS price FROM products p JOIN product_details d ON d.product_id=p.id JOIN product_variants v ON v.product_id=p.id WHERE p.active=1 AND p.demo=0 AND v.available=1 AND d.homepage_showcase=1 GROUP BY p.platform,p.product_type,d.generation",
    ).all();
    for (const [kind, platform, generation] of [
      ["controller", "PlayStation", "PS5"],
      ["controller", "PlayStation", "PS4"],
      ["controller", "Xbox"],
      ["physical-game", "PlayStation", "PS4"],
      ["physical-game", "PlayStation", "PS5"],
      ["physical-game", "Xbox"],
      ["physical-game", "Nintendo"],
    ]) {
      const matching = rows.results.filter(
        (r) =>
          r.product_type === kind &&
          r.platform === platform &&
          (!generation || r.generation === generation),
      );
      assert.ok(
        matching.reduce((total, row) => total + row.entries, 0) >= 3,
        platform + " " + kind,
      );
      assert.ok(matching.every((row) => row.price > 0));
    }
    assert.equal(
      await DB.prepare("SELECT id FROM products WHERE id='ci-slide'").first(),
      null,
    );
  } finally {
    close();
  }
});
