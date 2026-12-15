/* Serve the cinematic front page at "/" while the editorial homepage stays
   intact at /index.html. Pages Functions run before static assets, so this
   wins over the root index.html without deleting anyone's work.
   The query string is preserved so /?tool=<slug> still reaches the app. */
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.pathname === "/") {
    const asset = new URL("/home/index.html", url);
    asset.search = url.search;
    return context.env.ASSETS.fetch(asset);
  }
  return context.next();
}
