# Portfolio

Personal portfolio website built with Next.js and Tailwind CSS.

## Run

```bash
bun install
bun run dev
```

## Hosting

The site (ahmedkhaleel.com) runs on Cloudflare Workers, built with
[OpenNext](https://opennext.js.org/cloudflare). Every page is prerendered at
build time and ships with the Worker's static files.

- **Deploys:** a push to `main` deploys by itself through
  `.github/workflows/deploy.yml` (about two minutes). Pushes that only change
  Markdown files do not deploy.
- **By hand:** `bun run cf:deploy`, with `CLOUDFLARE_API_TOKEN` and the two
  `NEXT_PUBLIC_POSTHOG_*` values set. `bun run cf:preview` runs the Worker
  locally.
- **Settings:** `wrangler.jsonc` (Worker `portfolio`, its addresses, the image
  resizer), `open-next.config.ts`, and `cloudflare-worker.mjs`, which adds the
  `www` redirect and a few response headers. `public/_headers` sets headers
  for static files.
- **Analytics:** the PostHog token and host are compiled in at build time.
  GitHub Actions reads them from the repository variables
  `NEXT_PUBLIC_POSTHOG_TOKEN` and `NEXT_PUBLIC_POSTHOG_HOST`.
- **Domain:** registered at Vercel, with Cloudflare's nameservers. DNS is
  managed in the Cloudflare zone `ahmedkhaleel.com`: the proxied records for
  the bare domain and `www` send every request to the Worker's routes.
- **Roll back a deploy:** `bunx wrangler rollback`.
- **Patch:** `patches/` fixes a cookie import in `@opennextjs/aws` that made
  every request with a cookie crash. Drop it once upstream fixes that. CI
  builds the Worker and loads it with a cookie (`scripts/smoke-worker.sh`), so
  an update that brings the crash back can't merge.

## Dependency updates

A scheduled T3 job on ahmed-vps ("Portfolio weekly dependency update") does
this every Monday at 6am Toronto time. It replaced Dependabot.

- Update every bun package and the GitHub Actions versions. Hold back
  `typescript` and `eslint` majors, and anything published less than 3 days
  ago.
- Work in a fresh worktree off `origin/main`. Minors and patches together,
  then each major alone: keep it only if `bun run check`, `bun run cf:build`
  and `./scripts/smoke-worker.sh` pass with at most small fixes.
- Nothing changed: no commit. Otherwise one commit, `git pull --rebase`, push
  to `main` (that deploys), watch the deploy, and check ahmedkhaleel.com and
  `www` answer 200 with the page intact. Broken live: `bunx wrangler rollback`
  and revert the commit.

## Vercel fallback

The Vercel project `portfolio` still builds every push and is the fallback:
the DNS records still name Vercel's addresses behind Cloudflare. To go back
to it, switch those two records to "DNS only" in Cloudflare, or set the
domain's nameservers at Vercel back to `ns1.vercel-dns.com` and
`ns2.vercel-dns.com`.
