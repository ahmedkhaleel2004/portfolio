// Documents are complete at build time. Keep the server and the incremental
// cache off the path for normal page loads, even on a cold edge.
import buildId from "./.next/BUILD_ID";
import home from "./.next/server/app/index.html";
import old from "./.next/server/app/old.html";
import about from "./.next/server/app/old/about.html";
import experience from "./.next/server/app/old/experience.html";
import projects from "./.next/server/app/old/projects.html";

const documents = new Map([
  ["/", home],
  ["/old", old],
  ["/old/about", about],
  ["/old/experience", experience],
  ["/old/projects", projects],
]);

// Tell browsers what to start fetching before they parse the document.
// Only take versioned, same-origin files from the build's own head.
const hints = new Map();
for (const [path, document] of documents) {
  const head = document.slice(0, document.indexOf("</head>"));
  const style = head.match(
    /<link rel="stylesheet" href="(\/_next\/static\/[^"]+\.css)"/,
  );
  const font = head.match(
    /<link rel="preload" href="(\/_next\/static\/[^"]+\.woff2)" as="font"/,
  );
  hints.set(
    path,
    [
      style && `<${style[1]}>; rel=preload; as=style`,
      font && `<${font[1]}>; rel=preload; as=font; crossorigin`,
    ]
      .filter(Boolean)
      .join(", "),
  );
}

const SITE_HOST = "ahmedkhaleel.com";
const HSTS = "max-age=63072000";
const PAGE_CACHE_CONTROL = "public, max-age=0, must-revalidate";

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.hostname === `www.${SITE_HOST}`) {
      url.hostname = SITE_HOST;
      url.protocol = "https:";
      return new Response(null, {
        status: 307,
        headers: {
          Location: url.toString(),
          "Cache-Control": PAGE_CACHE_CONTROL,
          "Strict-Transport-Security": HSTS,
        },
      });
    }

    const html = documents.get(url.pathname);
    if (
      html &&
      (request.method === "GET" || request.method === "HEAD") &&
      !request.headers.has("RSC") &&
      !url.searchParams.has("_rsc")
    ) {
      const etag = `W/"${buildId}:${url.pathname}"`;
      const headers = new Headers({
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": PAGE_CACHE_CONTROL,
        "Strict-Transport-Security": HSTS,
        ETag: etag,
        Vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch, Next-Url",
      });
      if (url.hostname !== SITE_HOST) headers.set("X-Robots-Tag", "noindex");
      const link = hints.get(url.pathname);
      if (link) headers.set("Link", link);
      // Edge HTML transformations can strip ETags. Browsers can also
      // validate against the deploy time. Exact equality handles rollbacks.
      const modified =
        env.VERSION?.timestamp && new Date(env.VERSION.timestamp).toUTCString();
      if (modified) headers.set("Last-Modified", modified);
      const tags = request.headers.get("If-None-Match")?.split(/\s*,\s*/);
      if (
        tags
          ? tags.some(
              (tag) => tag === "*" || tag === etag || tag === etag.slice(2),
            )
          : modified && request.headers.get("If-Modified-Since") === modified
      ) {
        return new Response(null, { status: 304, headers });
      }
      return new Response(request.method === "HEAD" ? null : html, { headers });
    }

    // Router requests, analytics, images, redirects and 404s still use Next.
    const { default: openNext } = await import("./.open-next/worker.js");
    const response = await openNext.fetch(request, env, ctx);
    const headers = new Headers(response.headers);
    headers.set("Strict-Transport-Security", HSTS);
    if (headers.get("Content-Type")?.startsWith("text/html")) {
      headers.set("Cache-Control", PAGE_CACHE_CONTROL);
    }
    // Copies of the site at other addresses (workers.dev) stay out of search.
    if (url.hostname !== SITE_HOST) headers.set("X-Robots-Tag", "noindex");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};

export default worker;
