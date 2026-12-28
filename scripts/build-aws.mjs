import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createCatalogue } from "../aws/catalogue.mjs";

const cli = fileURLToPath(
  new URL("bin.cjs", import.meta.resolve("@react-router/dev/package.json")),
);
execFileSync(process.execPath, [cli, "build"], {
  env: { ...process.env, GFP_TARGET: "aws" },
  stdio: "inherit",
});
createCatalogue();
