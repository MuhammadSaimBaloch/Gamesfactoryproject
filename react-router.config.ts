import type { Config } from "@react-router/dev/config";
export default {
  ssr: true,
  buildDirectory: process.env.GFP_TARGET === "aws" ? "build-aws" : "build",
} satisfies Config;
