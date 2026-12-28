import { createRequestHandler } from "react-router";
import { serveApplication } from "../app/lib/server/request";
import type { Env } from "../app/types/env";
const handler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);
export default {
  async fetch(incoming, env) {
    return serveApplication(incoming, env, handler);
  },
} satisfies ExportedHandler<Env>;
