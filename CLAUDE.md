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
| `data.js` | Metro va universitetlar (haqiqiy koordinata), lug'atlar, tekshiruv ro'yxati, shikoyat sabablari |
| `districts.js` | 12 tumanning haqiqiy chegarasi (OpenStreetMap), `districtAt(lon, lat)`, `OPEN_D` |
| `core.js` | `esc`, `rpc`, xato matnlari (`ERR`), oynalar, router (`route`, `render`), menyu (`chrome`) |
| `map.js` | MapLibre uslubi, `HM`: uzoqda (`zoom < ZD`) tumanlar va statistikasi, yaqinda pin va klaster; `enter/city/flight` silliq uchish; OSRM piyoda vaqt va yo'l |
| `homes.js` | Xarita sahifasi, ro'yxat, katalog (`F`, `matchHomes`, `catForm`), uy sahifasi, saqlanganlar |
| `account.js` | Kirish, ro'yxatdan o'tish, profil, e'lon berish, e'lonlarim, reklama, xonadosh anketasi, qoidalar |
| `manifest.webmanifest`, `icon-*.png`, `og.png`, `404.html` | Telefon ekraniga qo'shish, havola ulashilganda chiqadigan rasm, noto'g'ri havola sahifasi |
| `chat.js`, `admin.js` | Suhbatlar; admin va moderator paneli |
| `sql/01..05` | Bazaning to'liq sxemasi. Tartib bilan ishga tushiriladi. `04_grants.sql` har yangi funksiyadan keyin yangilanadi |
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

## E'lon yo'li
Egasi yuboradi (`pending`) → admin 5 ta tekshiruvni belgilaydi → `active`, 30 kun. Tahrir qilinsa yana `pending`. Bir hisobda 3 tagacha faol e'lon.

## Hali yo'q
To'lov tizimi (hozir admin qo'lda yoqadi), Telegram bildirishnoma, rus tili, ilova.
