/* The flagship homepage is the root index.html. The legacy cinematic
   front page stays reachable at /home/ instead of shadowing "/".
   The query string is preserved so /?tool=<slug> still reaches the app. */
export async function onRequest(context) {
  return context.next();
}
