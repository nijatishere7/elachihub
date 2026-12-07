# ƏlaçıHub

Əlaçı Təqaüd Proqramı üçün mentor–menti platforması: tapşırıqlar, deadlinelar, qrup və fərdi işlər, irəliləyişin izlənməsi.

- **server/**: Node.js, Express 5, MongoDB (Mongoose), JWT
- **client/**: React 19, Vite, Tailwind CSS

## Səhifələr

| Ünvan | Kim üçün | Məzmun |
|---|---|---|
| `/giris`, `/qeydiyyat` | Hamı | Giriş və qeydiyyat |
| `/` | Hamı | Tapşırıqlar vaxta görə qruplanır (Yoxlama gözləyir, Gecikən, Bu gün, Bu həftə, Sonra, Tamamlanıb). Filtr URL-də: `/?nov=group`; bildirişdən keçid: `/?tapsiriq=<id>`; (mentor) bir mentinin tapşırıqları: `/?menti=<id>` |
| `/qrupum` | Mentor | Qrup kodu, qoşulma sorğuları, mentilərin irəliləyişi |
| `/profil` | Hamı | Hesab məlumatları, şifrə dəyişmə, (menti) başqa mentora keçid |
| `/gozleme` | Menti | Mentorun təsdiqini gözləmə (30 saniyədə bir avtomatik yoxlanılır) |
| `/sifre-yenile` | Hamı | Koordinator şifrəni bərpa etdikdən sonra məcburi şifrə dəyişmə |

### Client strukturu

```
client/src/
  context/     AuthContext (sessiya), FeedbackContext (bildirişlər, təsdiq pəncərəsi)
  routes/      ünvanlar və qoruyucular (giriş, rol, təsdiq yoxlaması)
  layouts/     menyulu əsas çərçivə
  pages/       hər ünvan üçün bir səhifə
  features/    tasks/ (tapşırıq kartı, təhvil, yoxlama, tarixçə), mentor/ (qrup paneli), notifications/ (zəng)
  components/  ümumi hissələr (AuthCard, ErrorBoundary, ChangePasswordForm)
```

## Necə işləyir

Platformada admin panel yoxdur. Hər kəs hesabını özü yaradır, əlaqələr isə kodlarla qurulur:

```
Koordinator ── (terminalda) birdəfəlik mentor kodu yaradır: MNT-XXXX-XXXX
     │
Mentor ── həmin kodla qeydiyyatdan keçir → avtomatik qrup kodu alır: ELC-XXXX-XXXX
     │
Menti ── qrup kodu ilə qeydiyyatdan keçir → "təsdiq gözləyir"
     │
Mentor ── paneldə mentini təsdiqləyir → menti tapşırıqları görür
```

| Tapşırıq növü | Kim yaradır | Kim görür |
|---|---|---|
| **Qrup** | Mentor | Mentorun bütün təsdiqlənmiş mentiləri və ya yalnız seçilmiş mentilər. Hər mentinin statusu ayrıca izlənir |
| **Fərdi** | Mentor | Yalnız seçilmiş bir menti |
| **Şəxsi** | Hər kəs | Yalnız yaradan şəxs |

- **Həftəlik seriya:** "Hər həftə təkrarla" ilə 2–12 ayrıca tapşırıq yaranır, son tarixləri 7 gün ara ilə ("Başlıq (1/4)"…). Mentilər bir bildiriş alır.
- **Arxiv:** tamamlanmış və son tarixindən 14 gün keçmiş tapşırıqlar əsas siyahıdan çıxır, "Arxiv" bölməsində açılır.
- **Fayllar:** mentor tapşırığa material (şəkil, video, sənəd), menti təhvilə fayl əlavə edə bilər. Ən çox 5 fayl; şəkil və sənəd 10 MB, video 50 MB. İcazəli: jpg, png, webp, mp4, webm, mov, pdf, doc(x), ppt(x), xls(x), zip. Fayllar Cloudinary-də saxlanılır (aşağıya bax), linklər 2 saat etibarlıdır və yalnız tapşırığı görən istifadəçiyə verilir.
- **Mobil:** sayt telefona "Əsas ekrana əlavə et" ilə tətbiq kimi qoyula bilər (manifest).

### Təhvil və yoxlama

Mentor tapşırıqlarında (qrup və fərdi) hər mentinin icrası ayrıca izlənir:

```
Görüləcək → İcradadır → Təhvil ver (link/qeyd məcburidir) → Yoxlamada
                                                               │
                         ┌── Mentor "Düzəliş istə" (səbəb məcburidir) → Düzəliş lazımdır → yenidən təhvil
                         └── Mentor "Təsdiqlə" → Təsdiqləndi (kilidlənir)
```

- Menti işi özü "tamamlandı" edə bilməz; yalnız mentor təsdiqi ilə bitir. Hesabatda da yalnız təsdiqlənmiş işlər sayılır.
- Mentor yoxlayana qədər menti təhvili geri götürüb düzəldə bilər.
- Deadline keçdikdən sonra verilən təhvil "gecikmə ilə" qeyd olunur.
- Hər təhvil, geri götürmə və mentor qərarı tarixçədə saxlanılır (son 50 qeyd).
- Şəxsi tapşırıqlarda status sərbəst dəyişir.
- Hər tapşırıqda mentor və menti arasında şərh yazışması var (son 100 şərh); qarşı tərəf bildiriş alır.
- Mentor tez-tez yazdığı rəyləri "Hazır rəy" kimi saxlaya bilər (yalnız həmin brauzerdə, 12-yə qədər).

### Bildirişlər

Yuxarı menyudakı zəngdə görünür (dəqiqədə bir və səhifə dəyişəndə yenilənir, 60 gündən sonra avtomatik silinir):

| Hadisə | Kim alır |
|---|---|
| Yeni tapşırıq, deadline dəyişdi | Menti |
| Deadline-a 24 saatdan az qaldı (bir dəfə; deadline dəyişərsə yenidən) | Hələ təhvil verməmiş menti, şəxsi tapşırıqda sahibi |
| İş təhvil verildi | Mentor |
| Yeni şərh | Mentor və ya menti (qarşı tərəf) |
| İş təsdiqləndi / düzəliş istənildi | Menti |
| Qoşulma sorğusu / sorğu təsdiqləndi | Mentor / menti |
| Menti başqa mentora keçdi | Köhnə mentor |
| Qoşulma sorğusu rədd edildi / qrupdan çıxarıldı | Menti (gözləmə səhifəsində görünür) |

Xatırlatmalar server daxilində 10 dəqiqədən bir yoxlanılır. E-poçt xatırlatmaları hələ yoxdur: bunun üçün e-poçt göndərmə xidməti (məs. Resend, SendGrid və ya Gmail SMTP) hesabı lazımdır. Telefon (push) bildirişləri də xarici push xidməti tələb etdiyi üçün hələ yoxdur.

### Təhlükəsizlik

- Mentor kodları **birdəfəlikdir**, vaxtı keçir (standart 7 gün) və bazada yalnız hash şəklində saxlanılır.
- Qrup kodu sızsa belə, mentor təsdiqləmədən heç kim qrupa daxil ola bilmir. Mentor kodu istənilən vaxt yeniləyə bilir.
- Şifrələr bcrypt ilə saxlanılır. Giriş, qeydiyyat və kod daxil etmə üçün sorğu limiti var (15 dəqiqədə 20 cəhd).
- Hər sorğuda istifadəçi bazadan yoxlanılır. Şifrə dəyişdikdə köhnə sessiyalar dərhal etibarsız olur.
- Bütün daxil olan məlumatlar sxem üzrə yoxlanılır (zod). Server daxili xəta detallarını istifadəçiyə göstərmir.

## Quraşdırma

Tələblər: Node.js 20 və ya daha yeni, MongoDB (Atlas və ya lokal).

```powershell
cd server
npm install
copy .env.example .env   # sonra .env-i doldurun
npm run dev
```

```powershell
cd client
npm install
npm run dev
```

`JWT_SECRET` yaratmaq üçün:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Real baza olmadan sınaq (demo)

```powershell
cd server
npm run dev:memory
```

Bu əmr yaddaşdakı müvəqqəti MongoDB ilə serveri işə salır və 3 mentor dəvət kodu çap edir. Server dayandıqda bütün məlumatlar silinir. İlk işə salmada MongoDB faylı yüklənir, bu bir neçə dəqiqə çəkə bilər.

## İdarəetmə əmrləri (koordinator üçün)

Əmrlər `server/` qovluğunda işlədilir və `.env`-dəki bazaya qoşulur.

| Əmr | Nə edir |
|---|---|
| `npm run mentor-invite -- --name "Ad Soyad" [--days 7]` | Yeni mentor üçün birdəfəlik dəvət kodu yaradır |
| `npm run mentor-invite -- --list` | Yaradılmış kodları və statuslarını göstərir |
| `npm run reset-password -- --email ad@example.com` | Müvəqqəti şifrə verir (əsasən mentorlar üçün). İstifadəçi ilk girişdə şifrəsini dəyişməlidir. Mentilərin şifrəsini mentor özü bərpa edir: Qrupum → menti adının yanında açar ikonu → birdəfəlik kod (1 saat); menti giriş səhifəsində "Şifrənizi unutmusunuz?" keçidindən kodu daxil edir |
| `npm run mentor-invite -- --revoke MNT-XXXX-XXXX` | İstifadə olunmamış dəvət kodunu dərhal ləğv edir |
| `npm run transfer-mentees -- --from kohne@x.az --to yeni@x.az` | Mentorun bütün mentilərini başqa mentora köçürür |
| `npm run transfer-mentees -- --mentee menti@x.az --to yeni@x.az` | Yalnız bir mentini köçürür |
| `npm run deactivate-user -- --email ad@example.com [--undo]` | Hesabı silmədən bağlayır (giriş qadağan, tarixçə qalır). Mentoru bağlamazdan əvvəl mentiləri köçürün |
| `npm run report [-- --out hesabat.csv]` | Bütün qruplar üzrə irəliləyiş: ekranda xülasə, istəyə görə CSV (Excel üçün) |
| `npm run delete-user -- --email ad@example.com --yes` | İstifadəçini, ona aid tapşırıqları və onların fayllarını silir |
| `npm run cleanup-files [-- --yes]` | Yüklənib heç yerə bağlanmamış (24 saatdan köhnə) Cloudinary fayllarını göstərir; `--yes` ilə silir |

## Testlər

```powershell
cd server
npm test
```

API üçün avtomatik testlər var: icazələr, qrup sərhədləri, kodlar, sessiyalar və məlumat yoxlanışı. Testlər yaddaşdakı müvəqqəti bazada işləyir, real bazaya toxunmur.

## Production-a çıxarma

1. `server`: `npm run build` sonra `npm start`. `.env`-də `NODE_ENV=production` və `CLIENT_ORIGIN=https://sizin-domen.az` təyin edin. Server proxy arxasındadırsa (Render, Railway, Nginx) `TRUST_PROXY=1` də əlavə edin.
2. `client`: `.env.production`-da `VITE_API_URL=https://api.sizin-domen.az/api` yazın (və ya hostinqin mühit dəyişənlərində təyin edin; yoxdursa build dayanır), sonra `npm run build`. `dist/` qovluğunu statik hostinqə (Vercel, Netlify) yükləyin. `vercel.json` və `public/_redirects` faylları hazırdır: onlar sayəsində `/qrupum` kimi ünvanlarda səhifəni yeniləyəndə 404 çıxmır.
3. Fayl yükləmə üçün [Cloudinary](https://cloudinary.com) pulsuz hesabı açın: Settings → API Keys bölməsindən `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` dəyərlərini serverin mühit dəyişənlərinə yazın. Boş qalsa, sayt işləyir, sadəcə fayl əlavə etmək görünmür. Fayl brauzerdən birbaşa Cloudinary-yə gedir, Render diskinə yazılmır.
4. Telefon bildirişləri üçün `cd server && npx web-push generate-vapid-keys` ilə açar cütü yaradın və `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` dəyərlərini serverin mühit dəyişənlərinə yazın (gizli açarı heç yerdə paylaşmayın). İstifadəçi Profil səhifəsində "Bildirişləri aç" düyməsi ilə öz cihazını yazır. iPhone-da bu yalnız "Əsas ekrana əlavə et" ilə quraşdırılmış tətbiqdə işləyir (iOS 16.4+).
5. MongoDB Atlas-da **Network Access** bölməsində yalnız serverin IP ünvanına icazə verin.
