/* Serve the flagship homepage at "/" (root index.html, which carries the
   grain layer and the new sections). The legacy cinematic front page stays
   reachable at /home/. Query strings are preserved so /?tool=<slug> works. */
export async function onRequest(context) {
  return context.next();
}
