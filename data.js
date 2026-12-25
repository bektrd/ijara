// Bekatlar, universitetlar va lug'atlar. Koordinatalar OpenStreetMap'dan olingan haqiqiy nuqtalar.
// Yangi bekat qo'shsangiz: id ni keyin o'zgartirmang (e'lonlardagi piyoda vaqt shu id bilan saqlanadi)
// va Admin > E'lonlar > "Piyoda vaqtni qayta hisoblash" ni bosing.
const STATIONS = [
  // m = metro, u = universitet;  [id, tur, nomi, lat, lon]
  ['biy', 'm', 'Buyuk Ipak Yo‘li', 41.32611, 69.32856], ['push', 'm', 'Pushkin', 41.32195, 69.31110], ['hamid', 'm', 'Hamid Olimjon', 41.31816, 69.29574],
  ['temur', 'm', 'Amir Temur xiyoboni', 41.31267, 69.28327], ['rajabiy', 'm', 'Yunus Rajabiy', 41.31389, 69.28351], ['qodiriy', 'm', 'Abdulla Qodiriy', 41.32019, 69.28176],
  ['minor', 'm', 'Minor', 41.32689, 69.28342], ['bodomzor', 'm', 'Bodomzor', 41.33717, 69.28457], ['shah', 'm', 'Shahriston', 41.35312, 69.28811],
  ['yun', 'm', 'Yunusobod', 41.36684, 69.29230], ['turkiston', 'm', 'Turkiston', 41.37752, 69.29602], ['mingorik', 'm', 'Ming O‘rik', 41.29966, 69.27441],
  ['oybek', 'm', 'Oybek', 41.29801, 69.27405], ['toshkent', 'm', 'Toshkent', 41.29329, 69.28772], ['mashina', 'm', 'Mashinasozlar', 41.29898, 69.30513],
  ['dostlik', 'm', 'Do‘stlik', 41.29364, 69.32224], ['mustaq', 'm', 'Mustaqillik maydoni', 41.31495, 69.27106], ['kosmo', 'm', 'Kosmonavtlar', 41.30516, 69.26472],
  ['paxta', 'm', 'Paxtakor', 41.31779, 69.25509], ['navoiy', 'm', 'Alisher Navoiy', 41.31892, 69.25430], ['ozbek', 'm', 'O‘zbekiston', 41.31194, 69.25341],
  ['gafur', 'm', 'G‘afur G‘ulom', 41.32788, 69.24583], ['chorsu', 'm', 'Chorsu', 41.32586, 69.23682], ['xalqlar', 'm', 'Xalqlar do‘stligi', 41.31190, 69.24310],
  ['milliy', 'm', 'Milliy bog‘', 41.30339, 69.23567], ['texno', 'm', 'Texnopark', 41.29463, 69.32319], ['yashnobod', 'm', 'Yashnobod', 41.29759, 69.34978], ['tuzel', 'm', 'Tuzel', 41.29201, 69.35618],
  ['inha', 'u', 'Inha universiteti', 41.33820, 69.33528], ['tatu', 'u', 'TATU', 41.34094, 69.28844], ['taqu', 'u', 'TAQU (arxitektura)', 41.36052, 69.30543],
  ['agrar', 'u', 'Agrar universitet', 41.36248, 69.34253], ['sanat', 'u', 'San’at va madaniyat instituti', 41.35155, 69.34301], ['jidu', 'u', 'JIDU', 41.32402, 69.32077],
  ['pediatr', 'u', 'Pediatriya instituti', 41.35462, 69.33179], ['tiqxmmi', 'u', 'TIQXMMI', 41.32338, 69.29515], ['moliya', 'u', 'Moliya instituti', 41.32438, 69.28407],
  ['webster', 'u', 'Webster universiteti', 41.31987, 69.26158], ['gubkin', 'u', 'Gubkin filiali', 41.33551, 69.34208], ['yuridik', 'u', 'Yuridik universitet', 41.31167, 69.27790],
  ['tibbiyot', 'u', 'Tibbiyot universiteti', 41.31033, 69.30264], ['islom', 'u', 'Islom akademiyasi', 41.32351, 69.25807], ['farma', 'u', 'Farmatsevtika instituti', 41.37375, 69.31089],
  ['plexanov', 'u', 'Plexanov filiali', 41.34961, 69.33626], ['tiu', 'u', 'Tashkent International University', 41.33430, 69.27954], ['green', 'u', 'Green University', 41.38808, 69.29183]
].map(([id, t, name, lat, lon]) => ({ id, t, name, lat, lon }));
const ST = Object.fromEntries(STATIONS.map(s => [s.id, s]));
const UNIS = STATIONS.filter(s => s.t === 'u').map(s => s.name).concat(['O‘zMU', 'TDTU', 'Boshqa']);

const DISTRICTS = { mu: 'Mirzo Ulug‘bek', yu: 'Yunusobod' };
const GENDER = { q: 'Qizlarga', y: 'Yigitlarga', o: 'Oilaga' };   // o: uy butunicha oilaga, narx ham butun uyga
const AMENITIES = { wifi: 'Wi-Fi', kir: 'Kir mashina', muzlatkich: 'Muzlatkich', konditsioner: 'Konditsioner', gaz: 'Gaz plita', isitish: 'Isitish', mebel: 'Mebel', televizor: 'Televizor', lift: 'Lift', balkon: 'Balkon', parking: 'Mashina joyi', oshxona: 'Alohida oshxona' };
const HABITS = {
  sleep: ['Uyqu', { erta: '23:00 gacha', kech: 'Kech yotamiz', farqsiz: 'Farqi yo‘q' }],
  clean: ['Tozalik', { kunlik: 'Har kuni', haftalik: 'Haftada bir', farqsiz: 'Farqi yo‘q' }],
  smoke: ['Chekish', { yoq: 'Yo‘q', kochada: 'Faqat tashqarida', ha: 'Mumkin' }],
  guests: ['Mehmon', { yoq: 'Kelmaydi', kam: 'Kamdan-kam', tez: 'Tez-tez' }],
  food: ['Ovqat', { birga: 'Birga', alohida: 'Alohida', farqsiz: 'Farqi yo‘q' }],
  social: ['Muhit', { tinch: 'Tinch', ochiq: 'Gaplashib yuradigan', farqsiz: 'Farqi yo‘q' }]
};
const CHECKS = [
  ['call', 'Mas’ul shaxsga qo‘ng‘iroq qilindi', 'Ism-familiyasini so‘rang. E’lon haqiqiymi yoki shunchaki ermakka qo‘yilganmi, aniqlang.'],
  ['phone', 'Raqam Telegram’dagi odamga tegishli', 'Shu raqamga Telegram’dan yozing, javob bergan odam egasi ekanini aniqlang.'],
  ['photos', 'Rasmlar internetdan olinmagan', 'Har rasm ostidagi “Rasmni qidirish” orqali tekshiring.'],
  ['video', 'Video qo‘ng‘iroqda uy ko‘rsatildi', 'Kirish eshigi, xonalar, oshxona va hammom. Yozib olingan video emas, jonli.'],
  ['doc', 'Uy hujjati videoda ko‘rsatildi', 'Ism va manzil mos kelsin. Nusxasini so‘ramang va saqlamang.'],
  ['price', 'Narx shubhali past emas', 'O‘rtacha narxdan 40% va undan past bo‘lsa, sababini so‘rang.']
];
const REJECTS = ['Makler', 'Rasm soxta', 'Hujjat mos emas', 'Videoga chiqmadi'];
const REPORTS = { listing: ['Makler', 'Uy yo‘q yoki berilgan', 'Rasm yoki narx soxta', 'Oldindan pul so‘radi', 'Boshqa'], user: ['Haqorat yoki tahdid', 'Bezovta qilyapti', 'Firibgarlik', 'Soxta anketa', 'Boshqa'], chat: ['Firibgarlik belgisi', 'Haqorat yoki tahdid', 'Makler', 'Karta yoki kod so‘rayapti', 'Boshqa'] };
// reklama arizasining holati: sayt faqat "active" ni ko'rsatadi
const PROMO = { new: ['Yangi ariza', 'bl'], approved: ['To‘lov kutilmoqda', 'bl'], active: ['Saytda', 'gn'], paused: ['To‘xtatilgan', 'gr'], done: ['Yakunlangan', 'gr'], cancelled: ['Rad etilgan', 'rd'] };
const ROLES = { user: 'Foydalanuvchi', moderator: 'Moderator', admin: 'Admin', boss: 'Bosh admin' };
