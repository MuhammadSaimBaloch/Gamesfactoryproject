import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
export default defineConfig({
  define: {
    "import.meta.env.GFP_STOREFRONT": JSON.stringify(
      process.env.GFP_TARGET === "aws",
    ),
  },
  ssr: process.env.GFP_TARGET === "aws" ? { noExternal: true } : undefined,
  plugins: [
    process.env.GFP_TARGET !== "aws" &&
      cloudflare({
        configPath: process.env.GFP_CONFIG || "wrangler.jsonc",
        viteEnvironment: { name: "ssr" },
      }),
    tailwindcss(),
    reactRouter(),
  ],
});
