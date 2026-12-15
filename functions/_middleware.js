/* Serve the cinematic grain front page at "/" while the editorial homepage
   stays intact at /index.html. The query string is preserved so
   /?tool=<slug> still reaches the app. */
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.pathname === "/") {
    const asset = new URL("/home/index.html", url);
    asset.search = url.search;
    return context.env.ASSETS.fetch(asset);
  }
  return context.next();
}
