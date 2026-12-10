// Solo existe una dirección oficial: gymray.app. Cualquier visita a
// gymray.pages.dev se redirige ahí conservando la ruta.
export async function onRequest({ request, next }) {
  const url = new URL(request.url)
  if (url.hostname === 'gymray.pages.dev' || url.hostname === 'www.gymray.app') {
    return Response.redirect(`https://gymray.app${url.pathname}${url.search}`, 301)
  }
  return next()
}
