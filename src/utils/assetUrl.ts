/**
 * Resolves a public asset path against Vite's configured `BASE_URL`
 * so assets work both at root (`/`) and on subpaths like `/al-quran/`.
 */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}
