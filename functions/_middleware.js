/* Serve the cinematic front page at "/" while the legacy homepage stays
   intact at /index.html. Pages Functions run before static assets, so this
   wins over the root index.html without deleting anyone's work. */
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.pathname === "/") {
    return context.env.ASSETS.fetch(new URL("/home/index.html", url));
  }
  return context.next();
}
