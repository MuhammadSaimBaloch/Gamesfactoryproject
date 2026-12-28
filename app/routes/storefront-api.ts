import { environmentContext } from "../lib/context";
import { type LoaderFunctionArgs } from "react-router";
import { catalogue, productDetail } from "../lib/server/catalog";
import { database } from "../lib/server/db";
import { categories } from "../../db/schema";
import { eq } from "drizzle-orm";
export async function loader({ request, params, context }: LoaderFunctionArgs) {
  const env = context.get(environmentContext);
  const path = params["*"];
  if (path === "products" || path === "search")
    return Response.json(
      await catalogue(env, new URL(request.url).searchParams),
    );
  if (path?.startsWith("products/"))
    return Response.json(await productDetail(env, path.slice(9)));
  if (path === "categories")
    return Response.json(
      await database(env)
        .select()
        .from(categories)
        .where(eq(categories.active, 1)),
    );
  throw new Response("Not found", { status: 404 });
}
