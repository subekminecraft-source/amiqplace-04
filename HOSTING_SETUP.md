# Hosting sklepów AmiQPlace — szybki start

Wykonaj poniższe kroki **jednorazowo**, potem publikacja działa z panelu jednym kliknięciem.

## 1. Baza Supabase (≈2 min)

1. Otwórz [Supabase](https://supabase.com) → projekt z `auth-config.js`.
2. **SQL Editor** → wklej i uruchom:
   - `database/user-shop-schema.sql` (jeśli jeszcze nie)
   - `database/published-shops-schema.sql`

## 2. Deploy na Cloudflare Pages (≈5 min)

1. Połącz repozytorium z Cloudflare Pages.
2. Build: **brak** (statyczna strona) — katalog główny projektu.
3. Opcjonalnie w **Settings → Environment variables** dodaj:
   - `SUPABASE_URL` = URL z Supabase
   - `SUPABASE_ANON_KEY` = klucz publishable (ten sam co w `auth-config.js`)

   Middleware używa tych zmiennych do mapowania własnych domen; bez nich działa fallback z kodu.

4. Wdróż — folder `functions/` obsługuje DNS verify i routing domen.

## 3. DNS platformy (opcjonalnie, dla `*.amiqplace.pl`)

U rejestratora domeny `amiqplace.pl`:

| Typ   | Host | Wartość              |
|-------|------|----------------------|
| CNAME | `*`  | `<twoj-projekt>.pages.dev` |
| CNAME | `shops` | `<twoj-projekt>.pages.dev` |

Sklepy działają też pod adresem **`https://twoja-domena.com/s/twoj-slug`** bez wildcardu.

## 4. Publikacja sklepu (z panelu)

1. Ukończ checklistę publikacji.
2. Kliknij **Opublikuj sklep**.
3. Skopiuj link — format: `https://…/s/twoj-slug` lub `twoj-slug.amiqplace.pl` (po DNS).

## 5. Własna domena klienta

1. Panel → **Ustawienia → Domena** (plan Pro Seller+).
2. Wpisz domenę → skopiuj rekordy DNS:
   - **TXT** `_amiqplace-verification` → token weryfikacji
   - **CNAME** `www` → `shops.amiqplace.com` (lub wartość z panelu)
   - **A** `@` → IP z panelu (jeśli rejestrator nie obsługuje CNAME na apex)
3. **Sprawdź DNS** → **Aktywuj SSL**.

Cloudflare automatycznie przekieruje ruch z własnej domeny na opublikowany sklep.

---

**Test lokalny:** otwórz `sklep.html?slug=twoj-slug` (po publikacji i zalogowaniu w tej samej przeglądarce).

**Pliki:** `hosting-config.js`, `supabase-published.js`, `sklep.html`, `functions/_middleware.js`, `functions/api/dns-verify.js`
