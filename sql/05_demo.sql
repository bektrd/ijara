-- 05_demo.sql: 20 ta NAMUNA e'lon (demo = true). Joylar va piyoda vaqt haqiqiy (OSRM), odam va narxlar o'ylab topilgan, telefon yo'q.
-- O'chirish: Admin > Sozlamalar > "Namuna e'lonlarni ko'rsatish" yoki  delete from public.listings where demo;
delete from public.listings where demo;
with s(ids) as (select string_to_array('biy push hamid temur rajabiy qodiriy minor bodomzor shah yun turkiston mingorik oybek toshkent mashina dostlik mustaq kosmo paxta navoiy ozbek gafur chorsu xalqlar milliy texno yashnobod tuzel inha tatu taqu agrar sanat jidu pediatr tiqxmmi moliya webster gubkin yuridik tibbiyot islom farma plexanov tiu green', ' ')),
d(n,lat,lon,gender,price,fr,total,rooms,floor,floors,district,street,owner_name,w) as (values
(1,41.32704,69.32601,'q',1200000,2,4,2,3,5,'mu','Sayram ko‘chasi','Dilnoza opa','6 22 41 58 59 61 62 68 86 85 100 81 86 80 55 75 74 89 96 96 99 104 118 111 0 75 61 73 26 66 70 71 49 12 55 45 57 86 33 64 44 90 97 42 69 0'),
(2,41.33413,69.32451,'y',1000000,1,4,2,7,10,'mu','Sayram ko‘chasi','Rustam aka','15 31 50 66 68 71 61 57 69 76 90 89 95 88 64 83 82 97 106 106 107 109 118 120 0 84 70 81 19 55 61 61 42 20 45 50 67 96 31 73 53 98 87 33 58 0'),
(3,41.32307,69.32207,'y',950000,2,4,2,2,5,'mu','Mirzo Ulug‘bek ko‘chasi','Sanjar aka','10 17 36 52 54 55 56 65 82 93 108 77 79 73 45 65 68 83 90 90 93 98 112 106 119 65 56 68 35 66 79 79 58 7 63 39 51 80 37 59 37 85 105 51 65 0'),
(4,41.33049,69.33275,'q',1400000,1,3,2,7,9,'mu','Chust ko‘chasi','Nargiza opa','11 33 52 68 70 71 72 72 84 83 98 91 97 91 62 83 84 99 106 106 109 114 0 0 0 85 65 76 24 70 68 69 48 22 53 55 67 96 28 75 55 101 95 40 73 0'),
(5,41.32363,69.33626,'q',850000,2,5,3,3,4,'mu','Ashxobod ko‘chasi','Malika opa','13 34 53 70 72 73 74 82 99 97 112 93 98 92 63 81 86 101 108 108 111 116 0 0 0 79 56 68 38 84 83 83 62 23 67 57 69 98 26 76 56 103 109 55 82 0'),
(6,41.32016,69.32685,'y',1100000,2,4,2,5,5,'mu','Muhammad Yusuf ko‘chasi','Akmal aka','12 25 41 58 60 61 64 78 91 99 114 82 84 77 48 67 74 89 96 96 99 104 118 112 0 65 45 57 40 74 85 85 63 13 69 46 58 86 39 64 42 91 111 57 78 0'),
(7,41.36954,69.29617,'q',1100000,1,4,2,3,5,'yu','Yunusobod 13-mavze','Gulnora opa','95 100 95 96 98 81 71 56 31 9 14 116 119 0 0 0 97 114 110 109 117 96 105 0 0 0 0 0 74 52 27 84 84 101 66 87 78 100 83 96 116 102 23 67 64 0'),
(8,41.37345,69.29089,'y',800000,2,6,3,1,4,'yu','Yunusobod 11-mavze','Botir aka','100 103 99 100 102 85 74 59 35 13 12 120 0 0 0 0 101 117 114 112 120 99 108 0 0 0 0 0 80 56 33 90 89 106 71 90 81 104 88 99 119 105 27 73 68 112'),
(9,41.36675,69.28659,'q',1300000,2,3,2,4,6,'yu','Amir Temur ko‘chasi','Zulfiya opa','95 93 89 89 91 74 64 48 24 9 24 109 111 120 0 0 89 106 102 101 109 88 97 114 0 0 0 0 75 46 28 85 84 101 66 80 71 93 83 88 109 94 38 67 56 117'),
(10,41.36155,69.28972,'y',900000,1,5,3,6,9,'yu','Xushnavo ko‘chasi','Jamshid aka','93 81 77 78 80 63 53 38 13 11 28 98 100 110 113 0 79 95 92 90 99 84 93 111 0 0 0 0 73 34 26 83 82 91 64 69 59 82 81 78 98 83 40 66 46 0'),
(11,41.36713,69.30014,'y',1000000,3,6,3,2,5,'yu','Yangi Yunusobod ko‘chasi','Farhod aka','87 93 94 95 97 80 70 55 30 13 23 115 117 0 0 0 96 112 109 107 116 101 110 0 0 0 0 0 67 51 19 77 76 93 59 86 76 99 75 95 115 100 20 60 63 0'),
(12,41.34247,69.33524,'y',950000,2,4,2,5,9,'mu','Tepamasjid ko‘chasi','Ulug‘ aka','36 52 70 87 89 88 77 69 65 64 79 110 113 110 85 105 104 118 0 0 0 0 0 0 0 110 90 101 9 63 49 43 21 42 27 67 84 115 18 94 75 117 76 14 77 0'),
(13,41.34096,69.34089,'q',1100000,1,4,2,5,8,'mu','Olimlar ko‘chasi','Saida opa','31 54 72 89 91 90 79 76 73 72 86 112 115 112 87 110 105 120 0 0 0 0 0 0 0 109 86 97 10 71 57 47 22 44 34 69 86 114 13 96 76 116 83 21 76 0'),
(14,41.3331,69.33519,'q',1250000,2,4,2,8,10,'mu','Mirzo Ulug‘bek ko‘chasi','Lola opa','18 37 56 73 75 76 77 76 87 85 100 96 102 95 70 91 89 104 111 111 114 119 0 0 0 91 71 83 20 75 71 69 43 27 53 60 72 101 22 79 60 106 97 40 77 0'),
(15,41.32303,69.31686,'q',1250000,1,3,2,2,4,'mu','Mustaqillik ko‘chasi','Shahlo opa','20 13 29 45 47 48 50 63 79 101 116 68 74 68 45 66 62 76 83 83 86 91 105 99 112 67 61 73 44 62 86 88 67 10 72 33 45 73 48 52 32 78 113 60 63 0'),
(16,41.32464,69.30344,'y',1000000,2,5,3,4,10,'mu','Oqqo‘rg‘on ko‘chasi','Otabek aka','38 15 15 32 34 35 25 38 57 80 97 55 58 63 55 76 49 63 71 71 73 75 85 86 99 78 75 86 51 41 74 91 74 28 71 11 31 61 65 39 35 63 100 63 38 0'),
(17,41.31815,69.31621,'q',950000,2,4,2,1,4,'mu','Parkent ko‘chasi','Nodira opa','20 15 26 42 44 46 49 63 80 103 119 66 68 62 36 57 59 73 81 81 83 89 102 96 109 58 54 65 46 64 89 90 69 15 74 30 42 71 47 49 26 76 116 61 62 0'),
(18,41.35562,69.28557,'q',1000000,2,4,2,4,5,'yu','Anorzor ko‘chasi','Feruza opa','91 75 71 71 73 56 46 30 6 23 40 91 93 102 107 0 71 88 85 80 91 72 81 98 110 0 0 0 77 27 32 87 86 85 69 62 53 75 85 70 91 76 46 70 38 0'),
(19,41.35958,69.28844,'y',850000,1,4,2,8,10,'yu','Yunusobod 2-mavze','Islom aka','94 79 75 75 77 60 51 35 11 15 32 95 98 107 112 0 76 92 89 87 95 81 90 108 119 0 0 0 73 32 27 83 83 89 65 67 57 79 82 75 96 80 42 66 43 0'),
(20,41.3482,69.28517,'y',900000,2,5,3,2,4,'yu','Iftihor ko‘chasi','Davron aka','81 64 59 60 62 44 35 19 10 33 50 79 82 91 96 117 60 76 69 67 76 65 74 88 102 118 0 0 73 16 37 83 83 74 65 51 41 59 82 59 80 61 57 66 27 0'))
insert into public.listings(demo,status,lat,lon,gender,price,places_free,places_total,rooms,floor,floors,district,street,owner_name,walk,utilities,min_months,amenities,habits,description,published_at,expires_at)
select true,'active',lat,lon,gender,price,fr,total,rooms,floor,floors,district,street,owner_name,
  (select jsonb_object_agg(k, m::int) from s, unnest(s.ids, string_to_array(w, ' ')) u(k, m) where m <> '0'), n % 3 <> 0, case when n % 2 = 0 then 6 else 3 end,
  array['wifi','muzlatkich','gaz'] || case when n % 2 = 0 then array['kir','mebel'] else array['konditsioner'] end || case when floors > 5 then array['lift'] else '{}' end,
  jsonb_build_object('sleep', (array['erta','kech','farqsiz'])[n % 3 + 1], 'clean', (array['kunlik','haftalik'])[n % 2 + 1], 'smoke', (array['yoq','kochada'])[n % 2 + 1], 'guests', (array['kam','yoq','tez'])[n % 3 + 1]),
  'Bu namuna e’lon. Haqiqiy uylar qo‘shilganda olib tashlanadi.', now() - make_interval(hours => n * 3), now() + interval '1 year'
from d order by n;
