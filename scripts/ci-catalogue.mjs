import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { publicCatalogue } from "../aws/catalogue.mjs";

// Assemble only a fresh, local CI database. Never edit the project's migrations.
const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
if (config.d1_databases[0].database_id !== "local-only")
  throw Error("CI requires the local D1 database");
const dir = ".wrangler/ci-migrations";
mkdirSync(dir, { recursive: true });
const files = readdirSync("db/migrations")
  .filter((n) => n.endsWith(".sql"))
  .sort();
if (files[11] !== "0011_catalogue_prices.sql")
  throw Error("Review the catalogue migration order");
for (const file of files) {
  const stock =
    file === files[11]
      ? publicCatalogue
          .map((name) => readFileSync("db/" + name + ".sql", "utf8"))
          .join("\n")
      : "";
  writeFileSync(
    dir + "/" + file,
    stock + "\n" + readFileSync("db/migrations/" + file, "utf8"),
  );
}
config.d1_databases[0].migrations_dir = dir;
writeFileSync("wrangler.ci.json", JSON.stringify(config));
