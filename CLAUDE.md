# Ijara: talabalar uchun ijara va xonadosh sayti, loyiha qo'llanmasi

Foydalanuvchi: Bekzod (GitHub: `bektrd`). Javoblar **o'zbek tilida**, qisqa va sodda. Ishni boshidan oxirigacha (tahrir, sinov, push) Claude o'zi qiladi.

- Sayt: https://bektrd.github.io/ijara/ (GitHub Pages, `main`, root). Baza: Supabase loyihasi `ijara` (`xdqxlifjhsjryftjmflx`). diePerspektive (`menschen`) bazasiga aralashtirmang.
- Brend nomi hali tanlanmagan. "Ijara" vaqtinchalik nom: `config.js` (`SITE_NAME`), `index.html` title, `logo.svg`.
- Hozircha faqat Mirzo Ulug'bek va Yunusobod tumanlari ochiq. Yangi tuman ochish: `data.js` dagi `DISTRICTS` ga kod qo'shing (kodlar `districts.js` da) va bazadagi `listings.district` tekshiruvi hamda `save_mate` ro'yxatini kengaytiring.

## Fayllar
| Fayl | Vazifasi |
|---|---|
| `index.html` | Qobiq, CSP, kutubxonalar (aniq versiya + integrity) |
| `style.css` | Butun dizayn. Telefon asosiy, 900px dan kompyuter ko'rinishi |
| `config.js` | Nomi, Supabase manzili va ochiq (publishable) kalit |
| `i18n.js`, `ru.js` | Uch til: `T()`, `kir()` (lotin → kirill, avtomatik), ruscha lug'at va qoliplar |
| `data.js` | Metro va universitetlar (haqiqiy koordinata), lug'atlar, tekshiruv ro'yxati, shikoyat sabablari |
| `districts.js` | 12 tumanning haqiqiy chegarasi (OpenStreetMap), `districtAt(lon, lat)`, `OPEN_D` |
| `core.js` | `esc`, `rpc`, xato matnlari (`ERR`), oynalar, router (`route`, `render`), menyu (`chrome`) |
| `map.js` | MapLibre uslubi, `HM`: uzoqda (`zoom < ZD`) tumanlar va statistikasi, yaqinda pin va klaster; `enter/city/flight` silliq uchish; OSRM piyoda vaqt va yo'l |
| `homes.js` | Xarita sahifasi, ro'yxat, katalog (`F`, `matchHomes`, `catForm`), uy sahifasi, saqlanganlar |
| `account.js` | Kirish, ro'yxatdan o'tish, profil, e'lon berish, e'lonlarim, reklama, xonadosh anketasi, qoidalar |
| `manifest.webmanifest`, `icon-*.png`, `og.png`, `404.html` | Telefon ekraniga qo'shish, havola ulashilganda chiqadigan rasm, noto'g'ri havola sahifasi |
| `chat.js`, `admin.js` | Suhbatlar; admin va moderator paneli |
| `sql/01..05` | Bazaning to'liq sxemasi. Tartib bilan ishga tushiriladi. `04_grants.sql` har yangi funksiyadan keyin yangilanadi |
| `sql/yangilanish/*.sql` | Jonli bazaga ishga tushirilgan o'zgarishlar (tarix). Yangi baza uchun kerak emas |
| `supabase/functions/signup` | Hisob ochish (email yo'q, `login@ijara.invalid`) |

## Qoidalar
1. **Hech qachon** `service_role`/`secret` kalitini saytga yoki repoga qo'ymang. Huquqlar bazada tekshiriladi, brauzerda emas.
2. Sayt jadvallarga to'g'ridan-to'g'ri yozmaydi (`saved` dan tashqari), faqat `security definer` funksiyalar orqali. Yangi funksiya yozsangiz: ichida `private.need_user()` / `need_admin()` / `is_staff()`, keyin `04_grants.sql` ga qo'shing (Postgres yangi funksiyani hammaga ochib qo'yadi).
3. Odamdan yoki bazadan kelgan matn HTML ga faqat `esc()` orqali qo'yiladi. `onclick=` atributlari ishlamaydi (CSP).
4. Uyning aniq joyi, manzili va telefoni `listing_private` da. `listings` dagi nuqta 45-90 m surilgan. Aniq joyni hech qachon ochiq jadvalga yozmang.
5. Odamlarga adminlar suhbatni ko'rishi ochiq aytilgan (ro'yxatdan o'tish, har suhbat tepasi, qoidalar sahifasi). **Buni olib tashlamang.** Kim qaysi suhbatni ochgani `chat_log` da.
6. Reklama tekshiruvni chetlab o'tmaydi, filtrga mos kelmasa ko'rinmaydi, "reklama" deb belgilanadi, bir qidiruvda ko'pi bilan 3 ta TOP.
7. "Admin video orqali ko'rgan" kafolat emas, matnni kuchaytirmang. Pasport va hujjat nusxasini yig'mang.
8. Namuna e'lonlar (`demo = true`) doim "Namuna" deb belgilanadi, soxta telefon qo'yilmaydi.
9. CSS/JS o'zgarsa, `index.html` dagi `?v=` raqamini oshiring. Push'dan oldin `node --check *.js`.
10. Metro yoki universitet qo'shilsa, `id` ni keyin o'zgartirmang; Admin > Sozlamalar > "Hammasini qayta hisoblash".

## Uch til (O'ZB, РУС, ЎЗБ)
- Kodda hamma matn **o'zbek lotinida** yoziladi. Ekranga chiqayotganda `i18n.js` o'zi o'giradi: kirill avtomatik, ruscha `ru.js` dan.
- Yangi yoki o'zgargan matnni **`ru.js` ga ham qo'shing**: o'zgarmas matn `RU` ga, ichida son/ism/sana bo'lsa `RUP` ga qolip qilib (`{n} ta uy`). Umumiy qoliplar (`{s}, {n} so‘m`) oxirida turadi. Lug'atda yo'q matn o'zbekcha qolib ketadi. Tekshirish: saytni ruscha ochib, konsolda `[...MISS]`.
- Odam yozgan xabarlar `data-raw` ichida, tarjima qilinmaydi. Bazadagi avtomatik xabarlar (`private.notify`) `sysT()` orqali, matni o'zgarsa `ru.js` dagi qolipini ham o'zgartiring.
- `<option>` va radio qiymatlarini matndan emas, `value` dan oling (matn tarjima bo'ladi).

## Dizayn qoidalari
- Ranglar faqat `style.css` boshidagi o'zgaruvchilardan: `--pri` ko'k (asosiy tugma, tanlangan narsa), `--ink` siyoh (matn, Katalog tugmasi, xarita pinlari), `--ok` yashil (bo'sh joy, tekshirilgan), `--ad` sariq **faqat reklama**, `--bad` qizil (xato, o'chirish), `--metro` metro belgisi. Xaritadagi ko'k `map.js` da alohida yozilgan (`#1D4ED8`).
- Har ekranda bitta to'liq ko'k tugma (`btn pri`). Ikkinchisi `sec` (kulrang), tepadagi "E'lon berish" `ton` (och ko'k). Tanlangan holat: och ko'k fon + ko'k chegara.
- Shrift Onest. Narxlarga `tabular-nums` qo'ymang ("1 ,2 mln" bo'lib qoladi). Gradient, shisha effekt, emoji yo'q. Soya faqat xarita ustidagi narsalarda.
- Bosiladigan narsa kamida 44px. `:hover` faqat `@media(hover:hover)` ichida.
- Xato maydonning ostida chiqadi: `fieldErr(form, 'nomi', 'matn')`. Server xatosi qaysi maydonga tegishli ekani `core.js` dagi `FIELD` da.
- `.ld` klassi band (xarita yuklanmoqda yozuvi). `document.title` sahifadagi `h1` dan olinadi (`data-t` bo'lsa, undan).
- Logo o'zgarsa: `logo.svg`, `icon-*.png`, `og.png`, `manifest.webmanifest`.

## Rollar
`user` < `moderator` (barcha suhbatlarni faqat o'qiydi, "Adminga bildirish" tugmasi) < `admin` (hamma narsa, moderator tayinlaydi) < `boss` (bosh admin: adminlarni faqat u tayinlaydi, unga hech kim tegolmaydi).
E'lonni (namunani ham) `admin` va `boss` o'chira oladi: `admin_delete_listing`, egasiga xabar boradi, `admin_log` ga yoziladi. Moderator o'chira olmaydi. Namunalarni foydalanuvchining o'zi aytmaguncha o'chirmang.

## E'lon yo'li
Egasi yuboradi (`pending`) → admin 6 ta tekshiruvni belgilaydi (birinchisi: mas'ul shaxsga qo'ng'iroq) → `active`, 30 kun. Tahrir qilinsa yana `pending`. Bir hisobda 3 tagacha faol e'lon.

- **Kimga** (`gender`): `q` qizlarga, `y` yigitlarga, `o` oilaga. "Hammaga" degani yo'q. Oilaga uy butunicha beriladi: narx ham butun uyga, `places_free = places_total`, talabalar narxi bilan qo'shib o'rtacha hisoblanmaydi (`stats`).
- **Mas'ul shaxs** (`listing_private.resp_name`, `resp_phone`): majburiy, faqat adminlarga ko'rinadi. Ochiq jadvalga chiqarmang.

## Reklama yo'li
Egasi ariza yuboradi (`new`) → admin tasdiqlaydi (`approved`, to'lov kutiladi) → "To'landi, yoqish" (`active`) → `paused` / `done`; rad etilsa `cancelled`. Hammasi `admin_promo_status` orqali. Saytdagi TOP, VIP va ko'tarish **faqat `active` arizalardan** yig'iladi (`private.sync_promo`), `listings.top_until` ni qo'lda o'zgartirmang. Arizasiz berish: `admin_promo_grant` (to'langan yoki bepul).

## Hali yo'q
To'lov tizimi (hozir admin qo'lda yoqadi), Telegram bildirishnoma, ilova.
