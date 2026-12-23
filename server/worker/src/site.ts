const SITE_FILES = new Set(["/", "/og.png", "/robots.txt", "/sitemap.xml"]);

export function belongsToSite(pathname: string): boolean {
  return SITE_FILES.has(pathname) || pathname.startsWith("/site/");
}

export function redirectFromWorkersDev(url: URL, publicOrigin: string): Response | null {
  const moved = url.hostname.endsWith(".workers.dev") && url.origin !== publicOrigin;
  if (!moved || url.pathname.startsWith("/api/")) return null;
  return Response.redirect(`${publicOrigin}${url.pathname}${url.search}`, 308);
}
