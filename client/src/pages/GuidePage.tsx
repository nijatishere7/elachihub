import { Link } from 'react-router-dom';
import { DocLayout, DocSection, docListClass } from '../components/DocLayout';
import { linkClass } from '../components/ui';
import { PATHS } from '../routes/paths';

const SECTIONS = [
  { id: 'qurasdirma', title: 'Telefona quraşdırma' },
  { id: 'bildirisler', title: 'Bildirişlər' },
  { id: 'tapsiriqlar', title: 'Tapşırıqlar səhifəsi' },
  { id: 'menti', title: 'Mentilər üçün' },
  { id: 'mentor', title: 'Mentorlar üçün' },
  { id: 'numuneler', title: 'Qrup nümunələri' },
  { id: 'fayllar', title: 'Fayllar' },
  { id: 'sifre', title: 'Şifrə' },
] as const;

const title = (id: (typeof SECTIONS)[number]['id']) => SECTIONS.find((s) => s.id === id)!.title;

export function GuidePage() {
  return (
    <DocLayout title="Bələdçi" subtitle="ƏlaçıHub-dan istifadə üçün qısa təlimat">
      <nav aria-label="Bölmələr">
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className={linkClass}>{s.title}</a>
            </li>
          ))}
        </ul>
      </nav>

      <DocSection id="qurasdirma" title={title('qurasdirma')}>
        <p>ƏlaçıHub-u telefonun əsas ekranına əlavə etsəniz, adi tətbiq kimi açılır və bildiriş ala bilir.</p>
        <ul className={docListClass}>
          <li><b>iPhone:</b> saytı Safari-də açın → Paylaş düyməsi → "Əsas ekrana əlavə et". Sonra ƏlaçıHub-u əsas ekrandakı ikondan açın.</li>
          <li><b>Android:</b> saytı Chrome-da açın → sağ yuxarıdakı menyu → "Tətbiqi quraşdır" və ya "Əsas ekrana əlavə et".</li>
        </ul>
      </DocSection>

      <DocSection id="bildirisler" title={title('bildirisler')}>
        <ul className={docListClass}>
          <li>Profil səhifəsində "Telefon bildirişləri" bölməsindən aktiv edin. Brauzer icazə istəyəndə "İcazə ver" seçin.</li>
          <li><b>iPhone-da</b> bildiriş yalnız əsas ekrana əlavə edilmiş tətbiqdə işləyir, Safari tabında yox.</li>
          <li>Yeni tapşırıq, təhvil, yoxlama nəticəsi, şərh və işiniz nümunə seçiləndə xəbər gəlir. Son tarixə 24 saatdan az qalanda və iş hələ təhvil verilməyibsə, bir dəfə xatırlatma gəlir.</li>
          <li>Hesabdan çıxanda bu cihaza bildirişlər dayanır. İstənilən vaxt Profil səhifəsindən söndürə bilərsiniz.</li>
          <li>Bildiriş gəlmirsə: telefonun ayarlarında ƏlaçıHub (və ya brauzer) üçün bildirişlərin açıq olduğunu yoxlayın.</li>
        </ul>
      </DocSection>

      <DocSection id="tapsiriqlar" title={title('tapsiriqlar')}>
        <ul className={docListClass}>
          <li><b>Süzgəclər:</b> irəliləyiş zolağının altındakı "Gecikən", "48 saat qalıb" və "Yoxlama gözləyir" (mentidə "Yoxlamada") düymələri yalnız həmin tapşırıqları göstərir. Yanındakı rəqəm sayıdır. Yenidən basanda hamısı qayıdır.</li>
          <li><b>Bölmələr:</b> "Yoxlama gözləyir", "Gecikən", "Bu gün", "Bu həftə", "Sonra", "Tamamlanıb" başlıqlarına basıb bölməni bağlaya və aça bilərsiniz. Seçiminiz bu cihazda yadda qalır. Axtarışda və ya süzgəcdə lazım olan bölmə özü açılır.</li>
          <li><b>Axtarış:</b> başlığa görə axtarır, arxivdəki tapşırıqlar da daxil olmaqla.</li>
          <li><b>Son tarix:</b> sahəyə basın, əvvəl günü seçin ("Bu gün", "Sabah", "1 həftə sonra" və ya təqvimdən), sonra saatı və dəqiqəni. Vaxt 24 saatlıq formatda və yerli vaxtınızladır. "←" ilə günə qayıda, "Hazır" ilə bağlaya bilərsiniz.</li>
          <li><b>Telefonda</b> yeni tapşırıq forması siyahının yuxarısındakı "+ Yeni tapşırıq" sətrinə basanda açılır.</li>
          <li><b>Şərhlər:</b> "Şərhlər" yanındakı kəhrəba dairə qarşı tərəfin yazdığı və sizin hələ açmadığınız şərhlərin sayıdır. Şərhləri açanda sayğac sıfırlanır.</li>
        </ul>
      </DocSection>

      <DocSection id="menti" title={title('menti')}>
        <ul className={docListClass}>
          <li><b>Qeydiyyat:</b> mentorunuzun qrup kodu (ELC-...) ilə qeydiyyatdan keçin. Mentor sorğunuzu təsdiqləyəndən sonra tapşırıqlar görünür.</li>
          <li><b>Status:</b> işə başlayanda kartdakı "Görüləcək | İcradadır" düyməsindən "İcradadır"ı seçin. Fikrinizi dəyişsəniz, geri qaytara bilərsiniz. "Yoxlamada" və "Təsdiqləndi" statusları təhvil və mentor qərarı ilə özü dəyişir.</li>
          <li><b>Təhvil:</b> tapşırıqda "Təhvil ver" düyməsinə basın, işin linkini və ya qısa izahını yazın, lazım olsa fayl əlavə edin.</li>
          <li><b>Yoxlama:</b> mentor işi təsdiqləyir və ya düzəliş istəyir. Düzəliş istənibsə, rəyi oxuyub yenidən təhvil verin.</li>
          <li>Yazdığınız təhvil qeydi bu cihazda yadda qalır: səhifə bağlansa və ya internet kəsilsə, növbəti açılışda bərpa olunur. Fayllar isə yenidən seçilməlidir.</li>
          <li>Son tarix keçəndən sonra da təhvil vermək olar, amma iş "gecikmə ilə" kimi qeyd olunur.</li>
        </ul>
      </DocSection>

      <DocSection id="mentor" title={title('mentor')}>
        <ul className={docListClass}>
          <li><b>Qrup kodu:</b> Qrupum səhifəsindədir. Mentilər bu kodla qoşulur, siz sorğunu təsdiqləyirsiniz. "Yeni kod" düyməsi köhnə kodu etibarsız edir.</li>
          <li><b>Mentilər:</b> Qrupum səhifəsində menti kartına basanda yalnız onun tapşırıqları açılır. Kartdakı "⋯" menyusunda şifrə sıfırlama kodu və qrupdan çıxarma var.</li>
          <li><b>Yoxlama:</b> Tapşırıqlar səhifəsində "Yoxlama gözləyir" düyməsinə basın: yalnız yoxlanmamış işlər qalır, ən köhnə təhvil birinci. Düzəliş istəyəndə rəy yazmaq məcburidir.</li>
          <li><b>Tapşırıq növləri:</b> qrup (bütün qrupa və ya seçilmiş mentilərə), fərdi (bir mentiyə), şəxsi (yalnız özünüz üçün).</li>
          <li>Tamamlanmış və son tarixindən 14 gün keçmiş tapşırıqlar siyahının altındakı Arxivə keçir.</li>
        </ul>
      </DocSection>

      <DocSection id="numuneler" title={title('numuneler')}>
        <p>Qrup tapşırığında yaxşı işlər qrup yoldaşlarına nümunə ola bilər. Paylaşma yalnız mentinin öz seçimi ilədir.</p>
        <ul className={docListClass}>
          <li><b>Menti, paylaşmaq:</b> təhvil formasında "Qrup yoldaşlarım bu işi nümunə kimi görə bilsin" seçin. Bunu təhvildən sonra da kartdakı eyni seçimlə aça və ya dayandıra bilərsiniz. İş yalnız mentor təsdiqləyəndən sonra görünür: qeydiniz və fayllarınız, mentor rəyi və şərhlər isə yox.</li>
          <li><b>Menti, baxmaq:</b> kartın altındakı "Qrup nümunələri" düyməsinə basın. Öz işinizi təhvil verməmişsinizsə, yalnız mentorun seçdiyi nümunələri görürsünüz; təhvil verəndən sonra paylaşılmış bütün işlər görünür.</li>
          <li><b>Mentor:</b> menti işini paylaşıbsa, sətirdə "Paylaşılıb" nişanı görünür. Təsdiqlədiyiniz paylaşılmış işdə "Nümunə kimi seç" düyməsi işi siyahının əvvəlinə qaldırır və mentiyə bildiriş göndərir. Yenidən basanda seçim götürülür.</li>
          <li><b>Söndürmək:</b> tapşırıq yaradanda və ya redaktə edəndə "Mentilər təhvillərini qrupla paylaşa bilsin" seçimini götürsəniz, o tapşırıqda paylaşma bağlanır və paylaşılmış işlər hamıdan gizlənir.</li>
        </ul>
      </DocSection>

      <DocSection id="fayllar" title={title('fayllar')}>
        <p>Bir tapşırığa və ya təhvilə ən çox 5 fayl əlavə etmək olar.</p>
        <ul className={docListClass}>
          <li><b>Şəkil</b> (jpg, png, webp): ən çox 10 MB</li>
          <li><b>Sənəd</b> (pdf, doc, docx, ppt, pptx, xls, xlsx, zip): ən çox 10 MB</li>
          <li><b>Video</b> (mp4, webm, mov): ən çox 50 MB</li>
        </ul>
        <p>Böyük fayllar üçün Google Drive və ya oxşar xidmətə yükləyib linkini təhvil qeydinə yazın.</p>
      </DocSection>

      <DocSection id="sifre" title={title('sifre')}>
        <ul className={docListClass}>
          <li><b>Mentilər:</b> şifrəni unutmusunuzsa, mentorunuzdan sıfırlama kodu (RST-...) istəyin və giriş səhifəsindəki "<Link to={PATHS.resetPassword} className={linkClass}>Şifrənizi unutmusunuz?</Link>" keçidindən yeni şifrə qoyun. Kod 1 saat ərzində və bir dəfə işləyir.</li>
          <li><b>Mentorlar:</b> şifrəni unutmusunuzsa, proqram koordinatoruna müraciət edin.</li>
          <li>Şifrəni Profil səhifəsindən dəyişə bilərsiniz. Dəyişəndə digər cihazlardakı sessiyalar bağlanır.</li>
        </ul>
      </DocSection>

      <p className="text-muted">
        Məlumatlarınızın necə saxlandığı: <Link to={PATHS.privacy} className={linkClass}>məxfilik bildirişi</Link>.
      </p>
    </DocLayout>
  );
}
