# JobTracker

Kişisel iş arama ve başvuru takibi için web uygulaması: şirketler ve İK kişileri, başvurular, PDF CV'ler, e-posta şablonları, hatırlatmalar ve tek panelden özet. Tek kullanıcılıdır, parola ile korunur ve yerelde çalışır.

**Durum:** Gmail ile gönderim ve yanıt denetimi kodlanmış ve sahte (fake) Gmail ile test edilmiştir; gerçek bir Google hesabıyla **henüz denenmemiştir** ve şu an devre dışı kullanılır (aşağıda). Şablon, taslak ve önizleme çalışır.

## Teknolojiler

Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui, PostgreSQL 17 + Prisma 7, React Hook Form, Zod, Recharts, Lucide, Vitest. Gmail için googleapis (OAuth 2.0) ve MIME için nodemailer.

## Gereksinimler

- Node.js 20.19 veya üzeri (Node 24 ile test edildi) ve npm
- Docker (yerel PostgreSQL için)

## Kurulum

1. Bağımlılıkları kurun (Prisma istemcisi otomatik üretilir):

   ```powershell
   npm install
   ```

2. Ortam dosyasını oluşturun ve doldurun. `.env` asla commit edilmez.

   ```powershell
   Copy-Item .env.example .env
   ```

   Doldurulacaklar: `POSTGRES_PASSWORD` ve `DATABASE_URL` içindeki aynı parola, `SESSION_SECRET` (en az 32 karakter rastgele), `AUTH_PASSWORD_HASH` (sonraki adım).

3. Giriş parolanızın hash'ini üretip `.env` içindeki `AUTH_PASSWORD_HASH` satırına yapıştırın (parolanın kendisi saklanmaz):

   ```powershell
   npm run auth:hash
   ```

4. Veritabanını başlatın, şemayı uygulayın ve başlangıç kaydını ekleyin:

   ```powershell
   docker compose up -d --wait
   npm run db:deploy
   npm run db:seed
   ```

5. Geliştirme sunucusu:

   ```powershell
   npm run dev
   ```

   Üretim derlemesi için `npm run build` ve ardından `npm start`. Adres: `http://localhost:3000`.

## Ortam değişkenleri

Tam liste ve açıklamalar `.env.example` içindedir. Özet:

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `DATABASE_URL` | evet | PostgreSQL bağlantısı |
| `POSTGRES_*` | evet (Docker) | `docker-compose.yml` bu değerleri kullanır |
| `APP_URL` | evet | Uygulamanın adresi |
| `AUTH_PASSWORD_HASH` | evet | `npm run auth:hash` çıktısı |
| `SESSION_SECRET` | evet | Oturum çerezi imzası; değişirse oturumlar düşer |
| `STORAGE_LOCAL_DIR`, `CV_MAX_BYTES` | hayır | CV klasörü (varsayılan `./storage`) ve en büyük boyut (5 MB) |
| `TOKEN_ENCRYPTION_KEY`, `GOOGLE_*` | Gmail için | Dördü birlikte dolu olmalı ya da hepsi boş |
| `TEST_DATABASE_URL` | hayır | Entegrasyon testleri; ad `_test` ile bitmeli |

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run dev` / `build` / `start` | Geliştirme, derleme, üretim sunucusu |
| `npm run lint` | ESLint |
| `npm run typecheck` | Tip denetimi |
| `npm test` | Birim ve (varsa) entegrasyon testleri |
| `npm run db:deploy` | Bekleyen migrasyonları uygular |
| `npm run db:migrate` | Geliştirmede yeni migrasyon oluşturur |
| `npm run db:seed` | Tekil ayar kaydını ekler |

### Testler

Birim testleri veritabanı gerektirmez. Entegrasyon testleri gerçek PostgreSQL ister ve ilgili tabloları **temizler**; bu yüzden ayrı bir test veritabanı kullanın:

```powershell
docker compose exec db createdb -U jobtracker jobtracker_test
$env:TEST_DATABASE_URL = "postgresql://jobtracker:PAROLA@localhost:5432/jobtracker_test"
$env:DATABASE_URL = $env:TEST_DATABASE_URL; npm run db:deploy
npm test
```

`TEST_DATABASE_URL` boşsa entegrasyon testleri atlanır (sonuçta "skipped" görünür).

## Modüller

- **Dashboard:** sayaçlar, durum grafiği, son başvurular; bugün, gecikmiş, yaklaşan görüşme ve yanıt bekleyen listeleri. Tüm veri veritabanından gelir.
- **Şirketler ve kişiler:** arama/filtre, tekrar kontrolü, "iletişim kurma" işareti, e-posta kaynağı.
- **Başvurular:** durum geçişleri, tekrar uyarısı, tablo filtreleri.
- **CV'ler:** yalnızca PDF, boyut ve içerik denetimi, aynı dosya iki kez yüklenmez; indirme yalnızca oturumla.
- **E-posta:** şablonlar ({{company}}, {{position}}, {{contactName}}, {{senderName}}), taslak, önizleme, kullanıcı onayıyla gönderim, gönderim geçmişi.
- **Hatırlatmalar:** başvurudaki "Sonraki takip" tarihi otomatik takip hatırlatması üretir; görüşme ve özel hatırlatmalar elle eklenir. Yalnızca uygulama içi (bildirim yok). Günler Europe/Istanbul'a göre hesaplanır.
- **Ayarlar:** gönderen bilgisi, günlük gönderim sınırı, Gmail bağlantısı ve KVKK araçları.

## Gmail (şu an kapalı)

Gmail bağlanmadığında uygulama çalışır; Ayarlar ve E-posta sayfaları "yapılandırılmadı / bağlı değil" der, gönderim düğmeleri kapalıdır ve hiçbir e-posta gönderilmez. Bağlamak istediğinizde `PLAN.md` §15'teki adımları izleyin (Google Cloud OAuth istemcisi, `.env` değerleri, ilk gerçek gönderimi yalnızca kendi adresinize deneme). Gerçek Google ile doğrulanmamış noktalar o bölümde "DOĞRULANACAK" olarak listelidir.

## Güvenlik ve KVKK

- Tek parola, scrypt hash; imzalı, httpOnly oturum çerezi. Middleware yanında her Server Action ve API rotası oturumu ayrıca denetler.
- Gmail şifresi hiç saklanmaz (OAuth 2.0). Refresh token AES-256-GCM ile şifreli saklanır.
- CV'ler `public` dışında tutulur, yalnızca oturumlu indirme rotasıyla sunulur.
- Güvenlik başlıkları: Content-Security-Policy (`frame-ancestors 'none'`, `object-src 'none'`, harici kaynak yok), `nosniff`, `X-Frame-Options`, Referrer-Policy, Permissions-Policy, COOP.
- Her gönderim kullanıcı onayıyla yapılır; aynı taslak iki kez gönderilemez; toplu gönderim yoktur; "iletişim kurma" işaretli kişiye gönderim engellenir.
- **Ayarlar → Kişisel veri araçları:** bir e-posta adresine göre kişi kaydı ve yazışmaları JSON olarak dışa aktarma, kalıcı silme ve belirli aydan eski e-posta kayıtlarını elle temizleme. Başvurular, şirketler ve CV'ler bu işlemlerle silinmez.
- Bu proje hukuki danışmanlık değildir; yedeklerde silinen verinin kopyası kalabilir, yedek politikası kullanıcıya aittir.

## Bilinen sınırlar

- Liste sayfalarında sayfalama yok (en fazla 200 kayıt gösterilir).
- Giriş denemesi sınırlayıcısı bellek içidir; sunucu yeniden başlayınca sıfırlanır.
- Şirket adı tekrar kontrolünde Türkçe ı/I ayrımı tam çözülmemiştir.
- CSP `script-src 'unsafe-inline'` içerir (Next.js ve tema betiği için); nonce tabanlı sıkılaştırma yapılmadı.
- HTTPS/HSTS yoktur; yalnızca yerelde (localhost) çalıştırmak için tasarlanmıştır. Sunucuya açacaksanız HTTPS arkasına alın ve HSTS ekleyin.
- Hatırlatmalarda saat yok (yalnızca gün); harici bildirim yok.
- Otomatik uçtan uca (Playwright) test yoktur; arayüz akışları tarayıcıda elle doğrulanmıştır.
- Uzak depo ve CI yoktur.
