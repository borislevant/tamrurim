// Resolve a root-absolute public-asset path (e.g. "/signs/101.svg",
// "/questions/3012.jpg") against Vite's configured base URL so it works both
// locally (base "/") and under GitHub Pages (base "/tamrurim/").
//
// Data files store paths with a leading slash; on Pages those would otherwise
// resolve to the domain root and 404. Apply this at every <img>/<image> render
// point that consumes a data-driven path.
export function asset(p: string): string {
  if (!p) return p;
  // Leave already-qualified URLs untouched (http(s), protocol-relative, data:).
  if (/^(https?:)?\/\//.test(p) || p.startsWith("data:")) return p;
  const base = import.meta.env.BASE_URL; // "/" in dev, "/tamrurim/" in prod
  // Idempotent: don't double-prefix something already under base.
  if (base !== "/" && p.startsWith(base)) return p;
  return base + (p.startsWith("/") ? p.slice(1) : p);
}
