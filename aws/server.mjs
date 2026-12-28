import { createServer } from "node:http";
import { createReadStream, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import * as build from "../build-aws/server/index.js";
import { openCatalogue } from "./catalogue.mjs";

const assets = new Map();
const root = fileURLToPath(new URL("../build-aws/client/", import.meta.url));
const mime = new Map(
  Object.entries({
    ".css": "text/css",
    ".js": "text/javascript",
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".avif": "image/avif",
    ".woff2": "font/woff2",
  }),
);
// A request only looks up an exact key. Never construct filesystem paths from URLs.
function collect(dir, prefix) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    const url = prefix + "/" + item.name;
    if (item.isDirectory()) collect(path, url);
    const type = mime.get(extname(item.name));
    if (
      item.isFile() &&
      type &&
      /^\/(assets\/|catalogue\/|brand\/|favicon\.svg$)/.test(url)
    ) {
      assets.set(url, { path, type });
    }
  }
}
collect(root, "");
const handler = build.entry.module.createStorefrontHandler(build, "production");
const { serveApplication } = build.entry.module;

export function storefront() {
  const catalogue = openCatalogue();
  const server = createServer(
    { requestTimeout: 15000, headersTimeout: 10000 },
    async (req, res) => {
      const finish = (status, text = "") => {
        res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(text);
      };
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      res.setHeader("Cache-Control", "no-store");
      try {
        if (!["GET", "HEAD"].includes(req.method)) {
          res.setHeader("Allow", "GET, HEAD");
          res.setHeader("Connection", "close");
          return finish(405, "Read-only storefront");
        }
        if (
          req.headers["transfer-encoding"] ||
          Number(req.headers["content-length"] ?? 0) !== 0
        )
          return finish(400);
        if (req.url === "/health") {
          return catalogue.ready() && assets.has("/favicon.svg")
            ? finish(200, "ok")
            : finish(503);
        }
        const host = req.headers.host ?? "";
        if (
          !/^(?:localhost|127\.0\.0\.1)(?::[0-9]{1,5})?$/.test(host) &&
          !/^[a-z0-9-]+\.ap-southeast-2\.elb\.amazonaws\.com(?::80)?$/i.test(
            host,
          )
        )
          return finish(421);
        if (
          !req.url.startsWith("/") ||
          req.url.startsWith("//") ||
          req.url.includes("\\")
        )
          return finish(400);
        const url = new URL("http://" + host + req.url);
        const asset = assets.get(url.pathname);
        if (asset) {
          res.setHeader("Content-Type", asset.type);
          res.setHeader(
            "Cache-Control",
            /^\/(assets|catalogue\/optimized)\//.test(url.pathname)
              ? "public, max-age=31536000, immutable"
              : "public, max-age=600",
          );
          if (req.method === "HEAD") return res.end();
          return await pipeline(createReadStream(asset.path), res);
        }
        if (
          /^\/(?:admin|account|services|checkout|api\/(?:admin|orders))(?:[./]|$)/i.test(
            url.pathname,
          )
        )
          return finish(404);
        if (
          url.pathname.startsWith("/media/") &&
          !url.pathname.startsWith("/media/catalogue/")
        )
          return finish(404);
        const headers = new Headers();
        for (const name of [
          "accept",
          "accept-language",
          "user-agent",
          "x-react-router-data-request",
        ]) {
          if (req.headers[name]) headers.set(name, req.headers[name]);
        }
        const abort = new AbortController();
        res.once("close", () => abort.abort());
        const request = new Request(url, { headers, signal: abort.signal });
        const response = await serveApplication(
          request,
          {
            ENVIRONMENT: "aws-preview",
            SITE_URL: url.origin,
            DEMO_MODE: "false",
            DB: catalogue.DB,
            MEDIA: { get: async () => null },
          },
          handler,
        );
        res.statusCode = response.status;
        for (const [k, v] of response.headers) {
          if (!["set-cookie", "strict-transport-security"].includes(k))
            res.setHeader(k, v);
        }
        if (!response.body || req.method === "HEAD") {
          await response.body?.cancel();
          return res.end();
        }
        await pipeline(response.body, res);
      } catch (error) {
        if (res.destroyed) return;
        console.error("Storefront request failed", error.name);
        if (res.headersSent) res.destroy();
        else finish(500, "Storefront unavailable");
      }
    },
  );
  server.once("close", () => catalogue.close());
  return server;
}

if (import.meta.main) {
  const port = Number(process.env.PORT || 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Invalid port");
  const host = process.env.BIND_ADDRESS ?? "127.0.0.1";
  const server = storefront();
  server.listen(port, host, () =>
    console.log("Storefront listening on", host, port),
  );
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => server.close());
}
