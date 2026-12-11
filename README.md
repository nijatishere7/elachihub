# ƏlaçıHub

Əlaçı Təqaüd Proqramı üçün mentor–menti platforması: tapşırıqlar, təhvil və yoxlama, irəliləyişin izlənməsi.

- **server/**: Node.js, Express 5, MongoDB (Mongoose), JWT, zod
- **client/**: React 19, Vite, Tailwind CSS v4, PWA

## Necə işləyir

Admin panel yoxdur, əlaqələr kodlarla qurulur:

1. Koordinator terminalda birdəfəlik mentor kodu yaradır (`MNT-XXXX-XXXX`).
2. Mentor həmin kodla qeydiyyatdan keçir və qrup kodu alır (`ELC-XXXX-XXXX`).
3. Menti qrup kodu ilə qeydiyyatdan keçir, mentor təsdiqləyəndən sonra tapşırıqları görür.

## İmkanlar

- **Tapşırıqlar:** qrup (bütün və ya seçilmiş mentilər), fərdi (bir menti), şəxsi (yalnız özü üçün). Həftəlik seriya (2–12 həftə), 14 gündən sonra arxiv.
- **Təhvil və yoxlama:** menti link/qeyd və ya fayl ilə təhvil verir; mentor təsdiqləyir və ya səbəb yazıb düzəliş istəyir. Gecikmiş təhvil qeyd olunur, hər addım tarixçədə qalır. Hər tapşırıqda şərh yazışması var.
- **Fayllar (Cloudinary):** tapşırığa material, təhvilə iş faylı. Ən çox 5 fayl; şəkil/sənəd 10 MB, video 50 MB. Fayl brauzerdən birbaşa Cloudinary-yə gedir, linklər 2 saat etibarlıdır. Tapşırıq və ya istifadəçi silinəndə fayllar da silinir.
- **Bildirişlər:** tətbiqdə zəng ikonu + telefon/brauzer push bildirişləri (Web Push). Yeni tapşırıq, təhvil, yoxlama nəticəsi, şərh, son tarixə 24 saat qalması və qoşulma sorğuları üçün.
- **PWA:** "Əsas ekrana əlavə et" ilə tətbiq kimi işləyir; internetsiz açılanda tətbiq qabığı keşdən yüklənir (məlumat keşlənmir). iPhone-da push yalnız quraşdırılmış tətbiqdə işləyir (iOS 16.4+).
- **Şifrə bərpası:** mentor Qrupum-da menti adının yanındakı açar ikonu ilə birdəfəlik kod yaradır (1 saat, 5 səhv cəhd). Menti girişdə "Şifrənizi unutmusunuz?" keçidindən kodla yeni şifrə qoyur. Mentorlar üçün koordinator `reset-password` əmrindən istifadə edir.
- **Təhlükəsizlik:** bcrypt, sorğu limiti, kodlar hash şəklində, şifrə dəyişəndə köhnə sessiyalar bağlanır, bütün girişlər zod ilə yoxlanılır.

## Səhifələr

- `/giris`, `/qeydiyyat`, `/sifre-berpa`: giriş, qeydiyyat, kodla şifrə bərpası
- `/`: tapşırıqlar (vaxta görə qruplanır; `/?tapsiriq=<id>` birbaşa keçid)
- `/qrupum` (mentor): qrup kodu, qoşulma sorğuları, mentilərin irəliləyişi, şifrə sıfırlama kodu
- `/profil`: hesab, şifrə dəyişmə, push bildirişləri, (menti) mentor dəyişmə
- `/gozleme` (menti): mentor təsdiqini gözləmə
- `/sifre-yenile`: müvəqqəti şifrədən sonra məcburi dəyişmə
- `/mexfilik`: məxfilik bildirişi (hamıya açıq)
- `/beledci`: istifadəçi bələdçisi: quraşdırma, bildirişlər, fayl limitləri, şifrə (hamıya açıq)

## Lokal işə salma

Tələb: Node.js 20+.

```powershell
cd server; npm install; copy .env.example .env   # .env-i doldurun
npm run dev          # real baza ilə
npm run dev:memory   # müvəqqəti baza ilə demo (mentor kodları çap olunur)
```

```powershell
cd client; npm install; npm run dev
```

Yoxlamalar:

```powershell
cd server; npm test; npm run build    # API testləri yaddaşdakı bazada işləyir
cd client; npm run lint; npm run build
```

## İdarəetmə əmrləri (`server/`)

Əmrlər `.env`-dəki bazaya qoşulur.

| Əmr | Nə edir |
|---|---|
| `npm run mentor-invite -- --name "Ad Soyad" [--days 7]` | Mentor dəvət kodu (`--list`, `--revoke KOD`) |
| `npm run reset-password -- --email ad@x.az` | Müvəqqəti şifrə; ilk girişdə dəyişmək məcburidir |
| `npm run update-user -- --email ad@x.az [--name "Ad Soyad"] [--new-email yeni@x.az] [--yes]` | Ad və ya e-poçtdakı səhvi düzəldir; `--yes` olmadan yalnız dəyişikliyi göstərir |
| `npm run transfer-mentees -- --from a@x.az --to b@x.az` | Mentiləri başqa mentora köçürür (`--mentee` ilə tək menti) |
| `npm run deactivate-user -- --email ad@x.az [--undo]` | Hesabı silmədən bağlayır |
| `npm run delete-user -- --email ad@x.az --yes` | İstifadəçini, tapşırıqlarını və fayllarını silir |
| `npm run report [-- --out hesabat.csv]` | Qruplar üzrə irəliləyiş, istəyə görə CSV |
| `npm run cleanup-files [-- --yes]` | Heç yerə bağlanmamış köhnə Cloudinary fayllarını silir |
| `npm run backup [-- --out <qovluq>]` | Bütün bazanı `~/ElachiHub-backups/elachihub-backup-*.json.gz` faylına yazır (layihədən kənarda) |
| `npm run restore -- --file <yol> [--yes]` | Nüsxəni geri yükləyir; `--yes` olmadan yalnız nə ediləcəyini göstərir |
| `npm run reset-all [-- --confirm <baza-adı>]` | **Hər şeyi silir**: bütün kolleksiyalar və Cloudinary-dəki `elachihub/` faylları. `--confirm` olmadan yalnız sayları göstərir; silmək üçün baza adını yazın. İndekslər qalır; sonra yeni `mentor-invite` lazımdır |

## Production

- **Server (Render):** root `server`, build `npm ci --include=dev && npm run build`, start `npm start`.
  Mühit dəyişənləri: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (48+ bayt təsadüfi), `CLIENT_ORIGIN`, `TRUST_PROXY=1`.
- **Client (Vercel):** root `client`, `VITE_API_URL=https://<server>/api`. `vercel.json` SPA yönləndirməsini və `sw.js` keşini idarə edir.
- **Fayllar (istəyə bağlı):** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Boşsa fayl əlavə etmək gizlənir.
- **Push (istəyə bağlı):** `npx web-push generate-vapid-keys` → `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (açarları dəyişməyin, yoxsa cihazlar yenidən yazılmalıdır). Boşsa yalnız tətbiqdaxili bildirişlər işləyir.
- **Xatırlatmalar (pulsuz Render üçün vacib):** server boş qalanda yatır və daxili taymer dayanır. `CRON_SECRET` (32+ simvol) təyin edin və [cron-job.org](https://cron-job.org)-da 10 dəqiqədən bir `POST https://<server>/api/internal/reminders` işi yaradın, başlıq: `Authorization: Bearer <CRON_SECRET>`. Bu həm serveri oyadır, həm də xatırlatmaları göndərir. Fayl yükləmə aktivdirsə, ikinci iş yaradın: **gündə bir dəfə** `POST https://<server>/api/internal/cleanup-files` (eyni başlıq), heç yerə bağlanmamış 24 saatdan köhnə faylları Cloudinary-dən silir. Cloudinary Admin API saatlıq limitlidir, bunu tez-tez çağırmayın.
- **Monitorinq:** Render-də Health Check Path = `/api/health` yazın (baza bağlantısı yoxdursa 503 qaytarır). İstəsəniz UptimeRobot-da eyni ünvana pulsuz yoxlama qurun. Server xətaları `[server error]`, brauzer xətaları `[client error]` sözü ilə Render loglarındadır.
- **MongoDB Atlas:** Network Access-də Render-in çıxış IP-lərinə (servis → Connect → Outbound) və skript işlədəndə müvəqqəti öz IP-nizə icazə verin; baza istifadəçisinin şifrəsi güclü olsun.
- **Ehtiyat nüsxəsi:** Atlas M0-da avtomatik nüsxə yoxdur. Həftədə bir `npm run backup` işlədin. Fayl şifrələnmir və içində bütün istifadəçi məlumatları (e-poçtlar, şifrə heşləri) var: OneDrive/Dropbox kimi sinxron qovluqda saxlamayın, kənara köçürəndə şifrələnmiş arxivə (məs. 7-Zip AES-256) qoyun.

`JWT_SECRET` yaratmaq: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
