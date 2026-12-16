/* Serve the cinematic grain front page at "/" while the editorial homepage
   stays intact at /index.html. The query string is preserved so
   /?tool=<slug> still reaches the app.

   Also does two SEO jobs:
   1. 301s the www host to the apex canonical host, so only one hostname is
      ever indexed (the www host previously served a full 200 duplicate).
   2. Strips the X-Robots-Tag header that _headers attaches to /home/* before
      the rewritten document is returned for "/". Without this the public
      front page was served as "noindex, follow". */
export async function onRequest(context) {
  const url = new URL(context.request.url);

  if (url.hostname.startsWith("www.")) {
    const target = new URL(url);
    target.hostname = url.hostname.slice(4);
    return Response.redirect(target.toString(), 301);
  }

  if (url.pathname === "/") {
    const asset = new URL("/home/index.html", url);
    asset.search = url.search;
    const response = await context.env.ASSETS.fetch(asset);
    if (response.headers.has("x-robots-tag")) {
      const headers = new Headers(response.headers);
      headers.delete("x-robots-tag");
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    }
    return response;
  }

  return context.next();
}
