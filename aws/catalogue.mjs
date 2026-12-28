import {
  readFileSync,
  readdirSync,
  existsSync,
  renameSync,
  rmSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";

export const publicCatalogue = [
  "initial-catalogue",
  "showcase-catalogue",
  "category-transparent-images",
  "platform-catalogue",
];
const output = new URL("../build-aws/catalogue.sqlite", import.meta.url);

// Only tracked migrations and reviewed public catalogue files are inputs. No Wrangler state, customer databases,
// owner overrides or development seed files are copied into the image.
export function createCatalogue() {
  const dir = new URL("../db/migrations/", import.meta.url);
  const files = readdirSync(dir)
    .filter((n) => n.endsWith(".sql"))
    .sort();
  if (
    files.length !== 17 ||
    files.some((n, i) => !n.startsWith(String(i).padStart(4, "0") + "_"))
  ) {
    throw Error(
      "Review the new migration set before publishing the catalogue.",
    );
  }
  const pending = new URL("catalogue.pending", output);
  rmSync(pending, { force: true });
  const db = new DatabaseSync(pending);
  try {
    db.exec("BEGIN");
    for (const file of files) {
      // Pricing and homepage backfills must see the starter products.
      if (file === "0011_catalogue_prices.sql") {
        for (const group of publicCatalogue)
          db.exec(readFileSync(new URL("../" + group + ".sql", dir), "utf8"));
      }
      db.exec(readFileSync(new URL(file, dir), "utf8"));
    }
    if (db.prepare("PRAGMA foreign_key_check").get())
      throw Error("Invalid catalogue references");
    for (const table of [
      "orders",
      "customers",
      "customer_addresses",
      "customer_tokens",
      "customer_sessions",
      "store_inquiries",
      "newsletter_subscribers",
      "digital_deliveries",
      "admin_audit_logs",
    ]) {
      if (db.prepare("SELECT 1 FROM " + table + " LIMIT 1").get())
        throw Error("Unexpected private data in catalogue build");
    }
    db.exec(`UPDATE site_settings SET value='false' WHERE key IN ('contact_enabled','whatsapp_verified','newsletter_enabled','preorders_enabled');
   UPDATE site_settings SET value='' WHERE key='whatsapp_number';`);
    for (const { r2_key: key } of db
      .prepare(
        "SELECT r2_key FROM product_images UNION SELECT r2_key FROM media_assets",
      )
      .all()) {
      if (
        !/^catalogue\/[a-z0-9-]+\.(png|jpg|webp|avif)$/.test(key) ||
        !existsSync(new URL("../build-aws/client/" + key, import.meta.url))
      )
        throw Error("Missing bundled product image");
    }
    const { count } = db
      .prepare(
        "SELECT count(*) AS count FROM products WHERE active=1 AND demo=0",
      )
      .get();
    if (!count) throw Error("Empty catalogue");
    db.exec("COMMIT");
    console.log(
      "Built public catalogue with",
      count,
      "active products from",
      files.length,
      "migrations.",
    );
  } finally {
    db.close();
  }
  renameSync(pending, output);
}

// Minimal D1 read interface consumed by Drizzle and the storefront loaders.
// Preserve positional columns for joins, even if two columns have the same name.
export function openCatalogue() {
  const db = new DatabaseSync(output, { readOnly: true });
  db.exec("PRAGMA query_only=ON");
  function prepared(sql, values = []) {
    return {
      bind(...args) {
        return prepared(sql, args);
      },
      async first() {
        return db.prepare(sql).get(...values) ?? null;
      },
      async all() {
        return { success: true, results: db.prepare(sql).all(...values) };
      },
      async raw() {
        const q = db.prepare(sql);
        q.setReturnArrays(true);
        return q.all(...values);
      },
    };
  }
  const ready = db.prepare(
    "SELECT 1 FROM products WHERE active=1 AND demo=0 LIMIT 1",
  );
  return {
    DB: { prepare: prepared },
    ready: () => Boolean(ready.get()),
    close: () => db.close(),
  };
}
