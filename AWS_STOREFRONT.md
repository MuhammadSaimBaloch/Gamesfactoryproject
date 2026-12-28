# Games Factory storefront preview

The existing Cloudflare build remains the default. For the separate read-only DevPilot target, use Node 24 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build:aws
pnpm test:aws
pnpm start:aws
```

Open [the storefront](http://127.0.0.1:8080/) and try a search, a product and the shopping bag. Stop the local process before rebuilding on Windows so SQLite can release the file. The DevPilot container binds to all interfaces inside the task and expects HTTP on port 8080 behind the Sydney load balancer. Local execution binds to loopback. The health endpoint is `/health`.

## What ships

React Router renders the public catalogue, search results, product pages and informational pages on the server. Bag items stay in the browser. The AWS build omits the checkout, services and admin route modules. Requests can only read public content. Customer accounts, live inventory, order submission, payments, notifications and uploads are out of scope. This preview must never take customer information.

The build uses the 17 tracked migrations, four public catalogue files and bundled images. It loads the catalogue before the price and homepage migrations. Keep the development seed, Wrangler data, secrets, database exports and private overrides out of the image. The database opens read-only. Changes to the catalogue require another reviewed build. Review new migrations, prices and image rights before public release.

## Release

Use the `react-router-storefront-v1` DevPilot profile after reviewing and merging the adapter. Generate the Dockerfile, CI and Terraform against the resulting default branch commit. Require the check job to run the isolated preview tests and verify container health. Keep AWS access out of validation. Protect the two AWS environments, review exact OIDC subjects and approve estimated charges and each infrastructure plan before applying. Verify the actual URL, search, product route and rejected writes before claiming a live release.
