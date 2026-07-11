# Cloudflare — hosting sklepów AmiQPlace

## ERR_TOO_MANY_REDIRECTS — naprawione

Przyczyna: petla `/sklep` <-> `/sklep.html` (Cloudflare pretty URLs + _redirects).

Rozwiazanie: usunieto reguly _redirects dla sklepow. Sklepy serwuje **tylko** folder `functions/`:

| URL | Plik |
|-----|------|
| `/sklep?slug=kod` | `functions/sklep.js` |
| `/s/kod` | `functions/s/[slug].js` |
| `/sklep.html?slug=kod` | `functions/sklep.html.js` → 301 → `/sklep?slug=kod` |

## Po push

1. Cloudflare → **Caching → Purge Everything**
2. Test incognito: `https://amiqplace.com/sklep?slug=moda-lookbook`
3. Usun regule Redirect Rules jesli masz `/s/*` → `/sklep` bez slug

