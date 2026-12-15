# JobTracker — Aşama 0: Yapı, Mimari ve Geliştirme Planı

Durum: **TASLAK, onay bekliyor.** Bu aşamada kod, paket kurulumu ve komut çalıştırma yapılmadı; tek çıktı bu dosyadır.
İşaretler: **VARSAYIM** = benim yaptığım, senin onaylaman gereken varsayım. **DOĞRULANACAK** = ilgili aşamada resmi dokümandan / `npm view` ile kontrol edilmeden kesin sayılmaz.

---

## 1. Mevcut durum (inceleme sonucu)

| Konu | Bulgu |
|---|---|
| Proje klasörü | `C:\Users\enesa\Desktop\is_Takip`, içinde **yalnızca `CLAUDE.md`** var. Kod, `package.json`, `.env` yok. |
| Git | **Git deposu değil** (`not a git repository`). |
| Node / npm | Node `v24.21.0`, npm `11.19.0` |
| pnpm / yarn | Kurulu değil |
| Git sürümü | `2.54.0.windows.1` |
| Docker | `29.9.2` kurulu (yerel PostgreSQL için kullanılabilir) |
| psql | Kurulu değil (yerel Postgres sunucusu yok; Docker yolu mümkün) |

**Sıfırdan kurulacaklar:** Next.js projesi, TypeScript/Tailwind/shadcn yapılandırması, Prisma + PostgreSQL, tüm modüller, test altyapısı, `.env.example`, git deposu.

**Riskler / notlar**
- `create-next-app` dolu klasörde uyarı verebilir; Aşama 1'de önce ayrı geçici klasöre kurup taşımak gerekebilir. (DOĞRULANACAK)
- Paket sürümleri (Next, Prisma, Tailwind, shadcn) bu dosyada **bilerek yazılmadı**; Aşama 1'de `npm view` ile güncel kararlı sürüm doğrulanıp sabitlenecek. Node 24 ile uyumluluk da o zaman denenecek.
- Paket yöneticisi: **npm** (zaten kurulu, ek kurulum gerektirmez). **VARSAYIM**

---

## 2. Klasör yapısı

Modüller (companies, applications, cv, email, reminders, dashboard) `src/modules/` altında **dikey dilimler** olarak yaşar; her modül kendi şema, servis, action ve bileşenlerini taşır. `app/` yalnızca ince yönlendirme katmanıdır. Düz bir `services/` klasörü yerine modül içi `service.ts` tercih edildi: bir modülü silince onunla ilgili her şey birlikte gider. **VARSAYIM** (istersen düz `services/` yapısına çevrilir.)

```
is_Takip/
├─ CLAUDE.md                     # proje talimatları (git'e girmez)
├─ PLAN.md
├─ .env.example                  # gizli olmayan şablon (commit edilir)
├─ .env                          # gerçek değerler (gitignore)
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts                    # yalnızca UserSettings tekil kaydı + varsayılan şablon; sahte veri YOK
├─ storage/                      # yerel CV deposu (public DIŞINDA, gitignore)
├─ tests/
│  ├─ integration/               # gerçek test veritabanı ile servis testleri
│  └─ e2e/                       # (Aşama 10, isteğe bağlı)
└─ src/
   ├─ app/
   │  ├─ layout.tsx              # tema sağlayıcı, toaster
   │  ├─ (auth)/login/
   │  ├─ (app)/                  # sidebar'lı korumalı alan
   │  │  ├─ layout.tsx
   │  │  ├─ page.tsx             # Dashboard
   │  │  ├─ companies/  applications/  cv/  email/  reminders/  settings/
   │  └─ api/
   │     ├─ auth/google/{start,callback}/route.ts   # Gmail OAuth
   │     ├─ cv/[id]/route.ts                         # yetkili CV indirme/akış
   │     └─ gmail/sync/route.ts                      # yanıt senkronu (manuel tetik)
   ├─ modules/
   │  ├─ companies/    { schema.ts, service.ts, actions.ts, queries.ts, components/, index.ts }
   │  ├─ contacts/     (companies'e bağlı alt modül; aynı yapı)
   │  ├─ applications/ { ... + status.ts (durum geçiş kuralları) }
   │  ├─ cv/           { ... + validate.ts }
   │  ├─ email/        { templates/, compose/, send/, tracking/, ... }
   │  ├─ reminders/    { ... }
   │  ├─ dashboard/    { queries.ts, components/ }   # yalnızca okur
   │  └─ settings/     { ... }
   ├─ components/
   │  ├─ ui/                     # shadcn/ui üretilen bileşenler
   │  ├─ layout/                 # Sidebar, Topbar, PageHeader, ThemeToggle
   │  └─ shared/                 # DataTable, EmptyState, ConfirmDialog, StatusBadge
   ├─ lib/
   │  ├─ db.ts                   # Prisma istemci tekili
   │  ├─ env.ts                  # Zod ile doğrulanmış environment
   │  ├─ auth/                   # oturum (imzalı cookie), middleware yardımcıları
   │  ├─ crypto.ts               # AES-256-GCM şifreleme
   │  ├─ storage/                # StorageProvider arayüzü + local sürücü (+ ileride supabase)
   │  ├─ gmail/                  # OAuth istemcisi, MIME üretimi, gönderim sarmalayıcı
   │  ├─ actions.ts              # server action sarmalayıcı (auth + zod + hata biçimi)
   │  └─ dates.ts                # Europe/Istanbul gün hesapları
   └─ proxy.ts                  # (Next.js 16'da "middleware" bu adı aldı) oturum yoksa /login'e yönlendirir
```

| Klasör | Sorumluluk |
|---|---|
| `src/app` | Sadece rota, layout ve sayfa kompozisyonu; iş mantığı içermez. |
| `src/modules/<modül>` | Bir iş alanının şeması, servisi, action'ları ve bileşenleri; diğer modüller yalnızca `index.ts` üzerinden erişir. |
| `src/components` | Modüle bağlı olmayan ortak arayüz bileşenleri (shadcn, layout, tablo). |
| `src/lib` | Modüllerden bağımsız altyapı: DB, env, auth, şifreleme, depolama, Gmail istemcisi. |
| `prisma` | Tek doğruluk kaynağı olan veri şeması, migration'lar, seed. |
| `storage` | Yerel diskte CV dosyaları; `public/` dışında, web'den doğrudan erişilemez. |
| `tests` | Gerçek DB'ye karşı entegrasyon ve (isteğe bağlı) uçtan uca testler; birim testler kaynakla yan yana (`*.test.ts`). |

**Bağımsızlık kuralları**
- Bir modül başka modülün iç dosyasını import etmez, yalnızca `index.ts` (genel API). Bunu yerleşik ESLint kuralı `no-restricted-imports` ile zorlarım (ek paket gerekmez).
- `dashboard` yalnızca okur, hiçbir şey yazmaz.
- `email` → `applications`/`companies`/`cv` ile yalnızca onların genel API'si üzerinden konuşur; tersi yön yok.

---

## 3. Teknik mimari

### 3.1 Veri akışı
```
Sayfa (Server Component) ──okuma──► modül queries/service ──► Prisma ──► PostgreSQL
Form (Client, RHF) ──► Server Action ──► [auth → Zod parse → service → revalidatePath] ──► Prisma
Dış tetikleyici (OAuth dönüşü, CV akışı, sync) ──► Route Handler ──► service
```
- **Okuma:** Server Component doğrudan modülün `queries`/`service` fonksiyonunu çağırır (ara API yok).
- **Yazma:** Server Action. Server Action'lar herkese açık POST uç noktası gibi davranır, bu yüzden **her action içinde oturum kontrolü** zorunludur; `lib/actions.ts` sarmalayıcısı bunu tek yerde yapar (auth → Zod → servis → standart `{ ok, data | error }` dönüşü).
- **Route Handler** yalnızca action'ın uygun olmadığı yerlerde: OAuth callback (tarayıcı yönlendirmesi), CV akışı (binary yanıt), sync.
- **Servis katmanı** saf iş kuralı + Prisma; `"use server"` veya HTTP bilgisi taşımaz, bu yüzden test edilebilir.
- Hata yönetimi: servisler tiplenmiş hatalar fırlatır (`NotFound`, `Conflict`, `Validation`, `External`); sarmalayıcı bunları kullanıcıya gösterilecek mesaja çevirir, beklenmeyen hatalar loglanır ve genel mesaj döner (içerik/token loglanmaz).

### 3.2 Zod + React Hook Form paylaşımı
- Her modülde tek `schema.ts`: Zod şeması hem istemcide (`zodResolver`, paket: `@hookform/resolvers`) hem sunucuda (`schema.parse`) kullanılır. İstemci doğrulaması yalnızca UX içindir; **sunucu her zaman yeniden doğrular**.
- Tip türetme: `z.input<>` (form değerleri) ve `z.output<>` (servise giden temiz veri) ayrı kullanılır; tarih alanlarında `z.coerce.date()` yerine form girdisi string, çıktı Date olacak şekilde açık dönüşüm.
- Enum'lar Prisma enum'larıyla birebir; Zod `z.nativeEnum` / türetilmiş liste ile tek kaynaktan.
- Dosya yükleme `FormData` ile gider; `File` için Zod yeterli olmadığından CV modülünde ayrı `validate.ts` (bkz. 3.3).

### 3.3 CV depolama ve doğrulama
- `StorageProvider` arayüzü: `put(key, bytes)`, `getStream(key)`, `delete(key)`. İlk sürücü **yerel disk** (`storage/`, `public/` dışında). Sürücü env ile seçilir; ileride Supabase Storage (özel bucket) eklenebilir.
- Dosya adı diskte **rastgele UUID anahtar** (`cv/<uuid>.pdf`); kullanıcının verdiği ad yalnızca `CvFile.fileName` içinde (temizlenmiş, yol ayırıcısız) tutulur → path traversal ve ad çakışması yok.
- Doğrulama (sunucuda, hepsi geçmeli): uzantı `.pdf`; bildirilen MIME `application/pdf`; **içerik ilk baytları `%PDF-`**; boyut ≤ `CV_MAX_BYTES` (varsayılan **5 MB, VARSAYIM**); SHA-256 ile aynı içerik tekrar yüklenirse uyarı/engel.
- Not: Next Server Action gövde sınırı varsayılan düşüktür (≈1 MB, DOĞRULANACAK); `next.config` içinde `serverActions.bodySizeLimit` artırılacak.
- Sunum: `/api/cv/[id]` route handler'ı oturum kontrolü sonrası akıtır; `Content-Type: application/pdf`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`. Kalıcı/herkese açık URL yoktur.
- **Sınır:** PDF içinde zararlı içerik taraması (antivirüs) yapılmaz; yalnızca kendi yüklediğin dosyalar için makul kabul edilir. Diskte uygulama düzeyinde şifreleme yok; yerel kullanımda disk şifrelemesine (BitLocker) güvenilir. **VARSAYIM**

### 3.4 Gmail OAuth 2.0 ve gizli bilgiler
- Akış: Authorization Code (sunucu tarafı). `/api/auth/google/start` → rastgele `state` üretir, **httpOnly, SameSite=Lax cookie**'ye yazar → Google izin ekranı (`access_type=offline`, `prompt=consent`). `/api/auth/google/callback` → `state` eşleşmesini doğrular, `code`'u token'a çevirir, bağlanan hesabın e-postasını doğrular, **refresh token'ı şifreleyip** `UserSettings`'e yazar.
- **Access token saklanmaz**; her gönderimde refresh token ile bellekte alınır. Böylece diskte tek ve şifreli gizli kalır.
- Şifreleme: Node `crypto`, **AES-256-GCM**, rastgele IV, auth tag; saklanan biçim `v1:<iv>:<tag>:<ciphertext>` (anahtar rotasyonu için sürüm öneki). Anahtar `TOKEN_ENCRYPTION_KEY` (32 bayt, base64) env'den; kod/repo/log'da yok. Ek kütüphane gerekmez.
- Bağlantıyı kesme: Google'da token iptal (revoke) + DB'den silme. `invalid_grant` gelirse bağlantı "yeniden bağlanmalı" durumuna alınır ve arayüzde gösterilir.
- Scope'lar: önce yalnızca `gmail.send` + kimlik için `openid email`. Yanıt takibi için okuma kapsamı gerekirse **o aşamada, artımlı izinle** istenir. `gmail.readonly` "kısıtlı" scope sınıfındadır; kişisel kullanımda sorun olmayabilir ama kapsam ve doğrulama koşulları **DOĞRULANACAK**.
- **Önemli, DOĞRULANACAK:** Google Cloud projesi "Testing" durumundayken refresh token'lar yaklaşık 7 gün sonra geçersiz olabilir. Çözüm seçenekleri (Aşama 8'de karar): uygulamayı "In production (doğrulanmamış)" yapmak veya düzenli yeniden bağlanmak. Hesap yalnızca sana ait olacağı için doğrulama süreci gerekmeyebilir.
- Kütüphane: `googleapis` (OAuth + Gmail), MIME (Türkçe karakterli konu, ek) için `nodemailer`'in `MailComposer`'ı. Elle MIME yazmak kodlama hatalarına açık olduğundan seçildi. **VARSAYIM**, Aşama 8'de doğrulanacak.
- `.env` yönetimi: `lib/env.ts` Zod ile tüm değişkenleri açılışta doğrular, eksikse uygulama başlamaz. `server-only` ile istemciye sızması engellenir. `NEXT_PUBLIC_` ile gizli bilgi **asla** verilmez. `.env.example` commit edilir, `.env` gitignore'dadır.
  Değişkenler: `DATABASE_URL`, `DIRECT_URL`, `APP_URL`, `AUTH_PASSWORD_HASH`, `SESSION_SECRET`, `TOKEN_ENCRYPTION_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `STORAGE_DRIVER`, `STORAGE_LOCAL_DIR`, `CV_MAX_BYTES`.

### 3.5 Kullanıcı onaylı gönderim ve tekrar önleme (idempotency)
Gönderim **iki adımlı ve sunucu durum makinesiyle** korunur; istemci tarafı içerik göndermeyi onaylamaz:

1. **Taslak:** Kullanıcı şablondan başvuru + kişi + CV seçer. Sunucu değişkenleri doldurur, `EmailLog` kaydı `DRAFT` olarak oluşturur (alıcı, konu, gövde, ek CV adı **anlık görüntü olarak** kaydedilir).
2. **Önizleme:** Kullanıcı o kaydı (gerçek alıcı, konu, gövde, ek) görür. "Gönder" düğmesi açıkça onaylanır.
3. **Gönderim:** Action yalnızca `emailLogId` alır (içerik istemciden tekrar kabul edilmez). Atomik geçiş: `UPDATE ... SET status='SENDING' WHERE id=? AND status='DRAFT'`; etkilenen satır 1 değilse **hiçbir şey gönderilmez** (çift tıklama, yenileme, ikinci sekme güvenli).
4. Gmail çağrısı sonrası `SENT` (+ `gmailMessageId`, `gmailThreadId`, `sentAt`) veya `FAILED` (+ hata metni). Başvurunun durumu/son iletişim tarihi **gönderim başarılı olduktan sonra** güncellenir.
5. **Belirsiz durum:** `SENDING`'de kalan kayıt otomatik yeniden denenmez (Gmail gönderilmiş olabilir). Arayüz "Belirsiz; Gmail Gönderilmiş'i kontrol et" gösterir, kullanıcı elle `SENT`/`FAILED` işaretler.
6. **Ek tekrar koruması:** Aynı başvuru + aynı alıcıya daha önce `SENT` kaydı varsa, ek bir "Daha önce gönderildi, yine de gönder" onayı istenir. Veritabanı seviyesinde `EmailLog.idempotencyKey` unique.
7. **Kontrolsüz toplu gönderim yok:** her gönderim tek kayıt, tek tıklama onayı. Ek olarak günlük üst sınır (`UserSettings.dailySendLimit`, varsayılan **20, VARSAYIM**) uygulanır.
8. `doNotContact` işaretli kişiye gönderim engellenir.

### 3.6 Tema ve toast
- Tema: Tailwind `dark` sınıfı stratejisi + `next-themes` (açık / koyu / sistem; hidrasyon titremesini önler; shadcn ile standart eşleşme). Renkler shadcn CSS değişkenleri üzerinden; bileşenlerde sabit renk yok.
- Toast: `sonner` (shadcn'in önerdiği). Action sonucu `{ ok, error }` standardı tek yerde toast'a çevrilir. Yıkıcı işlemler `ConfirmDialog` ister.
- Ek paketler, CLAUDE.md listesinde olmayanlar ve gerekçeleri: `next-themes`, `sonner`, `@hookform/resolvers`, `googleapis`, `nodemailer` (yalnızca MIME), `vitest`. **VARSAYIM**: bunları onaylıyor musun?

### 3.7 Kimlik doğrulama (öneri; karar bekliyor)
Tek kullanıcı, ama uygulama CV'ler, Gmail yetkisi ve kişisel veri tuttuğu için **giriş koruması öneriyorum**: tek parola (env'de yalnızca hash), imzalı/httpOnly oturum çerezi, `middleware.ts` + her action'da kontrol, başarısız denemede gecikme. Ek auth kütüphanesi kullanılmaz (SaaS kapsamı yok). Ayrıntı için bkz. §6, Soru 2.

### 3.8 KVKK ve e-posta iletişimi için tasarım önlemleri
*(Hukuki danışmanlık değildir; kişisel kullanım için teknik önlem listesidir. İK çalışanlarının e-postaları 3. kişilerin kişisel verisidir.)*
- **Veri minimizasyonu:** Kişi için yalnızca ad, e-posta, departman, isteğe bağlı telefon. `Contact.emailSource` (adres nereden alındı, örn. şirketin kariyer sayfası) alanı şeffaflık içindir.
- **Taciz/istenmeyen iletişim engeli:** `Contact.doNotContact` işaretliyse gönderim sistem tarafından engellenir.
- **İzleme yok:** Takip pikseli, link izleme, 3. taraf analitik yok. Hiçbir veri Gmail ve kendi veritabanın dışına gitmez.
- **Silme / dışa aktarma:** Kişi bazında "tüm verilerini sil" (kişi + ilişkili e-posta kayıtları) ve "dışa aktar (JSON)" işlemleri (Aşama 10).
- **Saklama süresi:** `UserSettings.retentionMonths` ile eski e-posta gövdeleri ve kapanmış başvurulardaki kişi verilerinin temizlenmesi için manuel "temizle" aracı (otomatik silme yok). Varsayılan değer senin kararına bağlı, **VARSAYIM yok, soru olarak listelendi**.
- **Gönderen kimliği:** E-posta şablonlarında gönderenin adı/iletişim bilgisi bulunur; şablona istenirse "bu yazışmanın devamını istemiyorsanız yanıtlamanız yeterlidir" satırı eklenir.
- **Gizlilik:** Token şifreli, log'larda e-posta gövdesi/token/PII yok, CV özel ve yetkili akış, HTTPS (deploy'da), güvenlik başlıkları (`nosniff`, `frame-ancestors`).
- **Yedek:** Silinen veri yedeklerde kalabilir; yedek politikası belgelenecek.
- **ETK / ticari ileti:** İş başvurusu tekil, kişiye yönelik yazışmadır; toplu ticari ileti değildir. Bu yüzden kontrolsüz toplu gönderim bilinçli olarak yok. Bu değerlendirme **VARSAYIM**, kesin hukuki görüş için danışman gerekir.

---

## 4. Veritabanı taslağı (henüz `schema.prisma` yazılmadı)

Genel kurallar: ID = `String @id @default(cuid())` (**VARSAYIM**, `uuid` de olur). Tüm modellerde `createdAt`, `updatedAt`. Zaman damgaları `timestamptz`; yalnızca takvim günü olan alanlar (`appliedAt`, `nextFollowUpAt`) `@db.Date`, "bugün" `Europe/Istanbul` ile hesaplanır (**VARSAYIM**). Enum'lar Prisma enum'u.

### Enum'lar
| Enum | Değerler |
|---|---|
| `ApplicationStatus` | PREPARING (Hazırlanıyor), SENT (Gönderildi), AWAITING_REPLY (Yanıt Bekleniyor), REPLIED (Yanıt Geldi), INTERVIEW (Görüşme), REJECTED (Olumsuz), OFFER (Teklif), COMPLETED (Tamamlandı) |
| `ApplicationMethod` | EMAIL, WEBSITE, LINKEDIN, REFERRAL, OTHER (**VARSAYIM**: CLAUDE.md değerleri belirtmiyor) |
| `EmailDirection` | OUTBOUND, INBOUND |
| `EmailStatus` | DRAFT, SENDING, SENT, FAILED, RECEIVED |
| `ReminderType` | FOLLOW_UP, INTERVIEW, CUSTOM |

### Company
| Alan | Tip | Not |
|---|---|---|
| id | String PK | |
| name | String | Görünen ad |
| nameKey | String | `name` küçük harf + boşluk normalize; **UNIQUE** (tekrar kontrolü) |
| website | String? | |
| industry | String? | Sektör |
| city | String? | |
| description | String? | |
| notes | String? | |
| createdAt / updatedAt | DateTime | |

İlişkiler: 1–N Contact, 1–N Application, 1–N EmailLog.
Index: `@@index([city])`, `@@index([industry])`; arama için `nameKey`.

### Contact
| Alan | Tip | Not |
|---|---|---|
| id | String PK | |
| companyId | String FK → Company | **onDelete: Cascade** |
| name | String | |
| email | String | Küçük harfe normalize |
| department | String? | |
| phone | String? | Opsiyonel |
| emailSource | String? | KVKK şeffaflık (**VARSAYIM**, alan eklendi) |
| doNotContact | Boolean @default(false) | Gönderim engeli (**VARSAYIM**) |
| createdAt / updatedAt | DateTime | |

Unique: `@@unique([companyId, email])`. Index: `@@index([email])`.
Silme: Şirket silinirse kişileri de silinir; `EmailLog.contactId` `SetNull` olur (anlık görüntü alanları geçmişi korur).

### Application
| Alan | Tip | Not |
|---|---|---|
| id | String PK | |
| companyId | String FK → Company | **onDelete: Restrict** |
| cvFileId | String? FK → CvFile | **onDelete: Restrict** |
| position | String | |
| jobUrl | String? | (**VARSAYIM**, ilan bağlantısı için eklendi) |
| appliedAt | Date? | Hazırlanıyor aşamasında boş olabilir |
| method | ApplicationMethod | |
| status | ApplicationStatus @default(PREPARING) | |
| notes | String? | |
| lastContactAt | DateTime? | |
| nextFollowUpAt | Date? | Takip tarihi |
| respondedAt | DateTime? | İlk yanıt alındığında set edilir; "yanıt alınan" sayacının kaynağı (**VARSAYIM**) |
| interviewInvitedAt | DateTime? | İlk kez INTERVIEW olduğunda set edilir; "görüşmeye çağrılan" sayacının kaynağı (**VARSAYIM**) |
| createdAt / updatedAt | DateTime | |

İlişkiler: N–1 Company, N–1 CvFile, 1–N EmailLog, 1–N Reminder.
Index: `[status]`, `[companyId]`, `[appliedAt]`, `[nextFollowUpAt]`, `[status, nextFollowUpAt]`.
Tekrar kontrolü: DB unique **yok** (aynı pozisyona yeniden başvurmak meşru olabilir); servis katmanında aynı şirket + aynı pozisyon (büyük/küçük harf duyarsız) + aktif durum için **uyarı** verilir.
Silme: Şirkette başvuru varsa şirket silinemez (Restrict); arayüz sayı gösterir ve önce başvuruların silinmesini ister. Başvuru silinince Reminder'lar silinir, EmailLog'lar `SetNull` ile korunur.

### CvFile
| Alan | Tip | Not |
|---|---|---|
| id | String PK | |
| fileName | String | Temizlenmiş görünen ad |
| description | String? | |
| storageKey | String | **UNIQUE**, rastgele UUID anahtarı (dosya konumu) |
| mimeType | String | `application/pdf` |
| sizeBytes | Int | |
| sha256 | String | **UNIQUE** (aynı dosyayı çift yüklemeyi önler) |
| archivedAt | DateTime? | Kullanılmış CV silinmez, arşivlenir |
| createdAt (= yüklenme tarihi) / updatedAt | DateTime | |

İlişkiler: 1–N Application. Index: `[archivedAt]`.
Silme: Başvuruda kullanılan CV silinemez (Restrict), yalnızca arşivlenir; hiç kullanılmamış CV silinirse dosya da depodan silinir.

### EmailTemplate
| Alan | Tip | Not |
|---|---|---|
| id | String PK | |
| name | String | **UNIQUE** |
| subject | String | `{{company}}`, `{{position}}` vb. yer tutucular |
| body | String | Düz metin (HTML değil, **VARSAYIM**: güvenlik ve basitlik) |
| createdAt / updatedAt | DateTime | |

İlişki: 1–N EmailLog. Silme: şablon silinince `EmailLog.templateId` SetNull.

### EmailLog
| Alan | Tip | Not |
|---|---|---|
| id | String PK | |
| direction | EmailDirection | |
| status | EmailStatus | |
| applicationId | String? FK → Application | **onDelete: SetNull** |
| companyId | String? FK → Company | **SetNull** |
| contactId | String? FK → Contact | **SetNull** |
| templateId | String? FK → EmailTemplate | **SetNull** |
| cvFileId | String? FK → CvFile | **SetNull** |
| toEmail / fromEmail | String | **Anlık görüntü** (ilişki silinse de geçmiş okunur) |
| subject / body | String | Anlık görüntü |
| attachmentName | String? | Anlık görüntü |
| idempotencyKey | String | **UNIQUE** |
| gmailMessageId | String? | **UNIQUE** (null'lar çakışmaz) |
| gmailThreadId | String? | Yanıt eşleştirme için |
| errorMessage | String? | Hata durumu; hassas veri içermez |
| sentAt / receivedAt | DateTime? | |
| createdAt / updatedAt | DateTime | |

Index: `[applicationId]`, `[companyId]`, `[gmailThreadId]`, `[status]`, `[toEmail]`, `[sentAt]`.

### Reminder
| Alan | Tip | Not |
|---|---|---|
| id | String PK | |
| applicationId | String FK → Application | **onDelete: Cascade** |
| type | ReminderType | |
| title | String | |
| note | String? | |
| dueAt | DateTime | |
| doneAt | DateTime? | Tamamlandı |
| createdAt / updatedAt | DateTime | |

Index: `[dueAt]`, `[doneAt, dueAt]`, `[applicationId]`.
**Tek doğruluk kaynağı kuralı (VARSAYIM):** Başvuru formundaki `nextFollowUpAt` alanı servis katmanında aynı transaction içinde bir `FOLLOW_UP` Reminder'ı ile senkron tutulur; görüşmeler `INTERVIEW` Reminder'ıdır. Dashboard "bugün / gecikmiş / yaklaşan" listesini Reminder üzerinden okur.

### UserSettings (tekil kayıt: `id = "singleton"`)
| Alan | Tip | Not |
|---|---|---|
| id | String PK | Sabit `"singleton"` |
| displayName | String? | Şablonlarda gönderen adı |
| signature | String? | |
| defaultCvFileId | String? FK → CvFile | **SetNull** |
| defaultFollowUpDays | Int @default(7) | **VARSAYIM** |
| dailySendLimit | Int @default(20) | **VARSAYIM** |
| retentionMonths | Int? | Boşsa otomatik/manuel temizleme önerisi yok |
| gmailAddress | String? | Bağlı hesap |
| gmailRefreshTokenEnc | String? | AES-256-GCM, `v1:...` |
| gmailScopes | String? | |
| gmailConnectedAt | DateTime? | |
| gmailNeedsReauth | Boolean @default(false) | `invalid_grant` durumu |
| createdAt / updatedAt | DateTime | |

Tema tercihi veritabanında değil, `next-themes` (istemci) tarafındadır.

### İlişki özeti
```
Company 1─N Contact          (Cascade)
Company 1─N Application      (Restrict)
CvFile  1─N Application      (Restrict, arşivle)
Application 1─N Reminder     (Cascade)
Application/Company/Contact/Template/CvFile 1─N EmailLog   (hepsi SetNull, anlık görüntü alanlarıyla)
UserSettings ─► CvFile (varsayılan CV, SetNull)
```

---

## 5. On aşamalı geliştirme planı

Her aşama sonunda (CLAUDE.md §7): yapılanlar, değişen dosyalar, çalıştırılacak komutlar, test sonuçları (sayılarıyla), eksik/hatalı noktalar raporlanır; **onayın olmadan sonraki aşamaya geçilmez.** Her aşama sonunda `tsc --noEmit`, `lint`, `test`, `build` çalıştırılır. Commit'ler (git kurulursa) küçük ve tek amaçlı olur.

### Aşama 1 — Proje kurulumu ve temel mimari
- **Hedef:** Çalışan boş uygulama iskeleti, tema, auth iskeleti, env doğrulama.
- **Ana dosyalar:** `package.json`, `next.config.ts`, `tsconfig.json`, `eslint` yapılandırması, `components.json` (shadcn), `src/app/layout.tsx`, `src/lib/{env,db,actions}.ts`, `src/lib/auth/*`, `src/middleware.ts`, `.env.example`, `.gitignore`, `src/components/layout/*` (Sidebar, Topbar, ThemeToggle), `vitest.config.ts`.
- **Kabul:** `npm run dev` açılır; giriş yapılmadan `/login` dışına erişilemez; açık/koyu tema geçişi çalışır ve yenilemede korunur; toast tetiklenebilir; eksik env ile uygulama anlaşılır hata verir; modüller arası import kuralı lint ile zorlanır.
- **Test:** `tsc`, `lint`, `build`; env ve oturum için birim testleri; elle tarayıcı kontrolü.

### Aşama 2 — Veritabanı tasarımı
- **Hedef:** Bölüm 4'teki şemanın Prisma'ya aktarılması ve migration.
- **Ana dosyalar:** `prisma/schema.prisma`, `prisma/migrations/*`, `prisma/seed.ts` (yalnızca `UserSettings` tekili), `src/lib/db.ts`.
- **Kabul:** `migrate dev` hatasız; tüm FK, unique, index tanımları DB'de var; `onDelete` davranışları tabloyla birebir; sahte/örnek kayıt yok.
- **Test:** Gerçek test veritabanında entegrasyon testleri: unique ihlali, Cascade (şirket→kişi), Restrict (başvurulu şirket silinemez), SetNull (EmailLog korunur); `prisma validate`.

### Aşama 3 — Dashboard arayüzü
- **Hedef:** Sidebar, sayfa başlığı, istatistik kartları, grafik alanı, son başvurular; tamamı gerçek sorgularla.
- **Ana dosyalar:** `src/modules/dashboard/{queries.ts,components/*}`, `src/app/(app)/page.tsx`, `src/components/shared/{StatCard,EmptyState,StatusBadge}`.
- **Kabul:** Veritabanı boşken sıfırlar ve anlamlı boş durumlar görünür (sahte veri yok); veri eklenince sayılar doğru; henüz uygulanmamış parçalar (hatırlatma listeleri) **gizlenir ya da "Aşama 9'da" diye açıkça belirtilir**, çalışıyormuş gibi gösterilmez; responsive ve iki temada okunaklı.
- **Test:** Sorgu fonksiyonları için entegrasyon testi (tohumlanmış geçici kayıtlarla, test DB'sinde); tarayıcıda 375/768/1280 px kontrolü.

### Aşama 4 — Şirket yönetimi (+ iletişim kişileri)
- **Hedef:** Şirket ve kişi CRUD, arama, filtre.
- **Ana dosyalar:** `src/modules/companies/*`, `src/modules/contacts/*`, `src/app/(app)/companies/*`.
- **Kabul:** Ekle/düzenle/sil; aynı adlı şirket engellenir; aynı şirkette aynı e-posta engellenir; arama ve sektör/şehir filtresi çalışır; başvurusu olan şirket silinemez ve neden söylenir; silme onay penceresi ister.
- **Test:** Zod şema birim testleri; servis entegrasyon testleri (tekrar, Restrict, Cascade); form ve toast elle kontrolü.

### Aşama 5 — Başvuru yönetimi
- **Hedef:** Başvuru CRUD, tablo, filtre, durum geçişleri.
- **Ana dosyalar:** `src/modules/applications/*` (`status.ts` dahil), `src/app/(app)/applications/*`, ortak `DataTable`.
- **Kabul:** Her başvuru şirkete bağlı; durum/şirket/tarih aralığı filtreleri çalışır; durum değişiminde `respondedAt` ve `interviewInvitedAt` kuralları doğru işler; benzer aktif başvuruda uyarı çıkar; CV seçimi bu aşamada alan olarak hazır ama CV listesi Aşama 6'ya kadar boştur.
- **Test:** Durum kuralları için birim testleri; filtre sorguları için entegrasyon testi.

### Aşama 6 — CV yükleme
- **Hedef:** Güvenli PDF yükleme, listeleme, indirme, başvuruya bağlama.
- **Ana dosyalar:** `src/modules/cv/*`, `src/lib/storage/*`, `src/app/api/cv/[id]/route.ts`, `src/app/(app)/cv/*`.
- **Kabul:** `.pdf` olmayan, `%PDF-` ile başlamayan veya boyut sınırını aşan dosya reddedilir; aynı içerik tekrar yüklenmez; dosya `public/` altında değildir; oturumsuz istek CV'yi alamaz; kullanılan CV silinemez, arşivlenir; başvuruda CV seçilebilir.
- **Test:** `validate.ts` birim testleri (sahte uzantı, sahte MIME, sıfır bayt, büyük dosya); entegrasyon testi; oturumsuz `curl` ile 401/redirect kontrolü.

### Aşama 7 — E-posta şablonları
- **Hedef:** Şablon CRUD, yer tutucu doldurma, önizleme.
- **Ana dosyalar:** `src/modules/email/templates/*`, `src/app/(app)/email/templates/*`.
- **Kabul:** `{{company}}`, `{{position}}`, `{{contactName}}`, `{{senderName}}` doldurulur; bilinmeyen yer tutucu hata verir (sessizce boş bırakmaz); düz metin; HTML enjeksiyonu mümkün değil.
- **Test:** Şablon motoru birim testleri (eksik değişken, özel karakter, Türkçe karakter).

### Aşama 8 — Gmail entegrasyonu
- **Hedef:** OAuth bağlama/kesme, taslak → önizleme → onaylı gönderim, gönderim geçmişi, hata gösterimi, yanıt takibi altyapısı.
- **Ana dosyalar:** `src/lib/gmail/*`, `src/lib/crypto.ts`, `src/app/api/auth/google/*`, `src/modules/email/{compose,send,tracking}/*`, `src/app/(app)/email/*`, `src/app/(app)/settings/*`.
- **Kabul:** Bağlanınca token yalnızca şifreli hâlde DB'de (düz metin yok); kesince Google'da iptal + DB'den silinir; onay olmadan gönderim yok; aynı taslak iki kez gönderilemez; `doNotContact` ve günlük limit çalışır; gönderilen mail başvuruya bağlanır, başvuru durumu/son iletişim güncellenir; hata kullanıcıya gösterilir. Yanıt takibi: `gmailThreadId` ile eşleştirme altyapısı ve **manuel tetiklenen** "yanıtları denetle"; **durum yine kullanıcı tarafından manuel güncellenir** (otomatik eşleştirme sonraki sürüm).
- **Test:** `crypto.ts` birim testleri (şifrele/çöz, bozulmuş veri, yanlış anahtar); idempotency için eşzamanlı çift gönderim entegrasyon testi (Gmail istemcisi sahte/arayüz arkasında); **gerçek gönderim testi yalnızca senin kendi hesabına, senin onayınla ve elle** yapılır; OAuth akışı elle.
- **Not:** Gmail istemcisi bir arayüz arkasında olduğundan otomatik testler gerçek Gmail'e gitmez. Bu "gerçek Gmail ile doğrulandı" anlamına gelmez; gerçek doğrulama ayrıca raporlanır.

### Aşama 9 — Hatırlatma sistemi
- **Hedef:** Takip tarihleri, Reminder CRUD, dashboard listeleri.
- **Ana dosyalar:** `src/modules/reminders/*`, `src/app/(app)/reminders/*`, `dashboard` sorgularının Reminder'a bağlanması.
- **Kabul:** Dashboard'da bugün / gecikmiş / yaklaşan görüşmeler / yanıt bekleyen listeleri doğru; `nextFollowUpAt` ile FOLLOW_UP Reminder senkron; "bugün" Europe/Istanbul'a göre; tamamlanan hatırlatma listeden düşer.
- **Test:** Tarih sınırı birim testleri (gece yarısı, saat dilimi); senkron entegrasyon testi.
- **Not:** Harici bildirim (e-posta/push) kapsam dışıdır; yalnızca uygulama içi gösterim. **VARSAYIM**

### Aşama 10 — Test ve iyileştirme
- **Hedef:** Güvenlik/erişilebilirlik gözden geçirme, KVKK araçları, boşlukların kapatılması.
- **Ana dosyalar:** KVKK dışa aktar/sil araçları, güvenlik başlıkları, hata sayfaları, `tests/e2e/*` (isteğe bağlı), README.
- **Kabul:** Tüm testler, lint, tsc, build geçer; yetkisiz erişim denemeleri engellenir; kişi dışa aktarma/silme çalışır; klavye ile gezinme ve kontrast makul; README'de kurulum ve ortam değişkenleri doğru.
- **Test:** Tam test paketi; güvenlik kontrol listesi elle; (onaylarsan) Playwright ile giriş → şirket → başvuru → CV akışı. **VARSAYIM**: Playwright ek bağımlılıktır, onayına bağlı.

---

## 6. Açık kararlar (senin cevabın gerekiyor)

| # | Soru | Önerim | Neden |
|---|---|---|---|
| 1 | **Supabase mi, yerel PostgreSQL mi?** | **Geliştirmede Docker ile yerel PostgreSQL** (Docker kurulu, psql yok). Canlıya çıkarsan Supabase'in yalnızca Postgres'ini kullan. Prisma için `DATABASE_URL` + `DIRECT_URL` baştan ayrı tutulur, geçiş yalnızca env değişikliği olur. | Kişisel veri (İK kişileri, başvurular) önce kendi makinende kalır; hesap/ağ bağımlılığı yok, test DB'si ücretsiz. Supabase dış servise veri göndermeyi gerektirir. |
| 2 | **Giriş koruması (auth) olacak mı?** | **Evet:** tek parola + imzalı oturum çerezi, ek kütüphane yok. | Uygulama CV'leri, Gmail gönderme yetkisini ve 3. kişilerin e-postalarını tutuyor. İnternete açılırsa korumasız uygulama senin adına e-posta gönderebilir. Yerelde bile aynı makineyi kullanan başkası erişebilir. Maliyeti düşük. |
| 3 | **CV depolama: Supabase Storage mı, yerel disk mi?** | **Yerel disk** (`storage/`, public dışında), `StorageProvider` arayüzü arkasında. | Soru 1 ve 4 ile tutarlı. Yerelde ek servis gerekmez, dosya özel kalır. Vercel'e geçilirse disk kalıcı olmadığı için Supabase Storage (özel bucket) sürücüsü eklenir; arayüz sayesinde kod değişmez. |
| 4 | **Deploy hedefi: yerel mi, Vercel mi?** | **Önce yerel** (`npm run build && npm start`), Vercel'i sonraya bırak. | Tek kullanıcılı kişisel araç; Gmail token'ı ve KVKK yükü yerelde daha az. Vercel'de kalıcı disk yok (CV'ler Supabase'e), cron/sync ve parola koruması şart olur. Kararı Aşama 10'a kadar erteleyebiliriz. |
| 5 | **Ek paketleri onaylıyor musun?** (`next-themes`, `sonner`, `@hookform/resolvers`, `googleapis`, `nodemailer` (yalnızca MIME), `vitest`) | Evet. | Hepsi ya shadcn ekosisteminin standardı ya da elle yazılması riskli iş (MIME, OAuth). |
| 6 | **Git:** Klasör git deposu değil. `git init` yapılsın mı, uzak depo var mı? | Aşama 1'de `git init`; `CLAUDE.md` ve `.claude/` commit dışında tutulur. | Küçük adımlı commit akışı için gerekli. Hangi uzak depo (varsa) bana ayrıca söylenmeli; bu klasör için bir remote bilmiyorum. |
| 7 | **Saklama süresi (KVKK):** E-posta kayıtları/kişi verileri ne kadar tutulsun? | Otomatik silme yok; ayarlanabilir süre + manuel "temizle" aracı, varsayılan boş. | Süre senin tercihin; kendi başına varsayım yapmadım. |
| 8 | **Yanıt takibi kapsamı:** Aşama 8'de yalnızca gönderim + manuel yanıt mı, yoksa okuma scope'u ve "yanıtları denetle" altyapısı da mı? | Önce yalnızca `gmail.send`; okuma scope'u istenirse Aşama 8 sonunda ayrı bir adım olarak. | Gmail'de okuma izni daha geniş ve riskli; ihtiyaç doğmadan istenmemeli (en az yetki). |
| 9 | **Başvuru yöntemi değerleri** (EMAIL, WEBSITE, LINKEDIN, REFERRAL, OTHER) ve fazladan alanlar (`jobUrl`, `emailSource`, `doNotContact`, `respondedAt`, `interviewInvitedAt`) uygun mu? | Evet, ama değiştirmek istediğin varsa Aşama 2 öncesi söyle. | CLAUDE.md'de yok; "yanıt alınan/görüşmeye çağrılan" sayaçlarını durum geçişlerinden bağımsız doğru saymak için gerekli. |
| 10 | **E2E testi (Playwright):** Aşama 10'da eklensin mi? | Evet, ama isteğe bağlı. | Akış regresyonlarını yakalar; ek bağımlılık ve tarayıcı indirmesi getirir. |

---

## 7. Bu planın bilinen sınırları
- Hiçbir şey çalıştırılmadı; mimari kararlar henüz kodla doğrulanmadı.
- Google OAuth'un token ömrü ve scope sınıflandırması, `googleapis`/`nodemailer` uyumu, Server Action gövde sınırı ve paket sürümleri **DOĞRULANACAK** olarak işaretlendi.
- KVKK/ETK bölümü teknik önlem listesidir, hukuki görüş değildir.
- Antivirüs taraması, uygulama düzeyinde CV şifrelemesi, otomatik yanıt eşleştirme ve çok kullanıcılı mimari bu sürümün **dışındadır**.

**Onay bekleniyor: Aşama 1'e geçmeden önce §6'daki kararlar ve bu plan.**

---

## 8. Aşama 1 sonrası: doğrulanan maddeler ve sapmalar

**Seçilen sürümler** (`npm view` ve kurulumla doğrulandı, 2026-12-15):
- Next.js `16.5.1`, React `19.3.1`, Tailwind CSS `4.3.3` (scaffold'ın seçtiği), shadcn CLI `4.24.1` (stil: `radix-nova`), TypeScript `5.9.x`, ESLint `10.x`, Vitest `5.1.x`, Zod `4.6.x`.
- **TypeScript 7.0.2 seçilmedi:** `eslint-config-next` TypeScript `<6.1.0` istiyor; scaffold'ın seçtiği `^5` ile devam edildi.
- **Prisma `7.10.1` (kararlı) seçildi.** npm'deki `latest` etiketi `8.0.0-rc.43` (sürüm adayı) olduğu için kullanılmadı; Prisma'nın kendi dokümanı da 7 için `prisma@prev` diyor.
- Prisma 7, `@prisma/adapter-pg` + `pg` sürücü bağdaştırıcısını **zorunlu** kılıyor (plana ek paket: `@prisma/adapter-pg`, `pg`, `@types/pg`). `dotenv` eklenmedi; yapılandırma `.env`'i Node'un `process.loadEnvFile` ile yüklüyor.
- Config dosyası `prisma7.config.ts` (Prisma 7.10+ adlandırması); üretilen istemci `src/generated/prisma` (gitignore'da, `postinstall` ile üretilir).

**Kapatılan "DOĞRULANACAK" maddeleri**
- Middleware → **`proxy.ts`** (Next 16'da yeniden adlandırıldı, varsayılan Node.js runtime). Doğrulandı.
- Server Action gövde sınırı: varsayılan 1 MB, ayar `experimental.serverActions.bodySizeLimit` altında. Aşama 6'da CV için artırılacak.
- Paket sürümleri ve Node 24 uyumu: Next/Prisma/Vitest Node 24 ile kuruldu ve çalıştı.

**Hâlâ açık:** Google OAuth token ömrü ve scope sınıfı, `googleapis`/`nodemailer` uyumu (Aşama 8).

**Sapmalar**
- `cacheComponents` / `partialPrefetching`: `create-next-app` bunları varsayılan açıyordu; kimlik doğrulamalı, dinamik bir uygulamada gereksiz olduğundan **kapatıldı**.
- shadcn `cn` paketini (shadcn'in kendi `clsx`+`tailwind-merge` yerine geçen paketi) ve `radix-ui`, `class-variance-authority`, `tw-animate-css` bağımlılıklarını ekledi.
- Parola özeti `scrypt:N:r:p:salt:hash` biçiminde (`$` içermez; `.env` değişken genişletmesinde bozulmasın diye).

## 9. Aşama 2 notları

- Şema `prisma/schema.prisma`, tek migration `*_init`. PLAN.md §4 ile birebir; ek olarak tüm `DateTime` alanları `timestamptz(3)`, `appliedAt`/`nextFollowUpAt` `date`.
- Migration'a elle eklenen CHECK kısıtları: `Company.nameKey` normalize, `Contact.email` küçük harf, `CvFile.sizeBytes > 0`, `UserSettings.id = 'singleton'` ve ayar sınırları.
- Seed `prisma/seed.sql` (düz SQL, `tsx` gibi ek paket gerektirmez); yalnızca `UserSettings` tekil kaydını ekler, tekrar çalıştırmak güvenlidir.
- Entegrasyon testleri `TEST_DATABASE_URL` (adı `_test` ile bitmeli) olmadan atlanır.

## 10. Aşama 3 notları

- Dashboard tamamen gerçek sorgularla çalışır; boş veritabanında sıfırlar ve boş durum metinleri gösterir.
- Takip listeleri bu aşamada `Application.nextFollowUpAt`'ten okunur (kapanmış durumlar hariç); Aşama 9'da `Reminder`'a bağlanacak. "Yaklaşan görüşmeler" bilerek eklenmedi (Aşama 9).
- Grafik tek seriyli yatay çubuk (tek ton, renk tek başına anlam taşımaz: etiket + değer + gizli tablo). Çok serili/renkli grafik olmadığı için palet doğrulaması gerekmedi.
- Entegrasyon test dosyaları aynı DB'yi temizlediği için `fileParallelism: false`.

## 11. Aşama 4 notları

- `companies` ve `contacts` modülleri: Zod şeması → Server Action (`runAction` ile oturum denetimi) → servis → Prisma. Formlar React Hook Form + aynı Zod şeması; sunucu her zaman yeniden doğrular.
- Şirket tekrar kontrolü `nameKey` ile (NFKC + boşluk sadeleştirme + locale'den bağımsız `toLowerCase`). Bilinen sınır: "YAZILIM" ile "Yazılım" Türkçe ı/I farkı yüzünden aynı sayılmaz.
- Arama/filtre sunucu tarafı GET formu (URL'de kalır); arama metnindeki `% _ \` karakterleri kaçırılır.
- Liste en fazla 200 şirket gösterir (sayfalama yok); fazlası varsa ekranda belirtilir.
- Şirket silme: başvurusu varsa engellenir ve sayı söylenir; kişiler şirketle birlikte silinir.

## 12. Aşama 5 notları

- Durum kuralları (`transitions.ts`): yanıt durumlarına (Yanıt Geldi, Görüşme, Teklif, Olumsuz) ilk geçişte `respondedAt`, Görüşme'ye ilk geçişte `interviewInvitedAt` set edilir; bir kez set edilen alanlar durum geri alınsa da silinmez. Hazırlanıyor → Gönderildi geçişinde başvuru tarihi boşsa bugün (İstanbul) yazılır.
- Olası tekrar: aynı şirket + aynı pozisyon (harf duyarsız) için kapanmamış başvuru varsa kayıt, kullanıcı "Yine de kaydet" diyene kadar yapılmaz (DB unique yok, bilinçli).
- `lastContactAt` formda gün olarak girilir, İstanbul gün başı olarak saklanır (Türkiye sabit UTC+3).
- CV seçimi alanı hazır; CV listesi Aşama 6'ya kadar boştur. `listCvOptions` şimdilik `applications` servisinde, Aşama 6'da `cv` modülüne taşınabilir.
- `nextFollowUpAt` yalnızca başvuru alanıdır; `Reminder` ile senkronu Aşama 9'da.

## 13. Aşama 6 notları

- Yükleme Server Action ile (`uploadCvAction`, FormData). Sunucu her zaman yeniden doğrular: uzantı `.pdf`, MIME `application/pdf`, boyut (`CV_MAX_BYTES`, varsayılan 5 MB), dosya başı `%PDF-` imzası. İstemci denetimi yalnızca hızlı geri bildirimdir.
- Diskteki anahtar rastgele (`cv/<uuid>.pdf`); kullanıcının verdiği ad yalnızca görünen ad olarak temizlenip saklanır. İçerik SHA-256 ile tekrar yüklemeyi engeller (ad farklı olsa da).
- İndirme `GET /api/cv/[id]`: `proxy.ts` ve route içinde oturum kontrolü, `attachment`, `nosniff`, `private, no-store`. Dosyalar `public/` altında değil, `STORAGE_LOCAL_DIR` altında.
- Başvuruda kullanılan CV silinemez (DB `Restrict` + servis kontrolü); arşivlenir. Arşivli CV yeni başvuruda seçilemez, zaten bağlı olan başvuruda kalır.
- `bodySizeLimit` 26 MB: `CV_MAX_BYTES` üst sınırı (25 MB) kadar; gerçek sınır sunucu kodunda uygulanır. Bu sınır diğer Server Action'ları da kapsar.
- VARSAYIM: PDF içeriğinin zararsızlığı (gömülü script vb.) taranmaz; yalnızca imza kontrol edilir ve dosya hiç satır içi (inline) sunulmaz, hep indirilir.
- Virüs taraması, `defaultCvFileId` ayarı (Aşama 7/10) ve önizleme yoktur.

## 14. Aşama 7 notları

- Şablon motoru `template-engine.ts`: yalnızca `{{company}}`, `{{position}}`, `{{contactName}}`, `{{senderName}}`. Bilinmeyen yer tutucu, `{{{`/`}}}` ve kapanmamış parantez kayıtta ve doldurmada hata verir. Kullanılan değişkenin değeri boş/eksikse hata verir (sessizce boş bırakılmaz). Tek geçiş: değerlerin içindeki `{{...}}` yeniden işlenmez. Konuda satır sonları boşluğa çevrilir (başlık enjeksiyonu).
- Çıktı yalnızca düz metin; önizleme `<pre>` içinde React kaçışıyla gösterilir. Gönderimde (Aşama 8) `text/plain` gönderilmeli.
- Şablon adı harf duyarsız benzersiz. Şablon silinince `EmailLog.templateId` boşalır, kayıtlar kalır.
- Önizleme tarayıcıda aynı motorla çalışır; değerler elle girilir veya gerçek bir başvuru/kişiden doldurulur. Örnek veri önceden yazılmaz.
- `senderName` için `UserSettings.displayName` Ayarlar sayfası (Aşama 8) gelince kullanılacak; şimdilik önizlemede elle girilir.
- Şablon sayfası `/email` içinde; `/email/templates` ayrı rotası yok. Gönderim ve geçmiş Aşama 8'de aynı sayfaya eklenecek.
- Varsayılan/örnek şablon eklenmedi (sahte içerik yok); "devamını istemiyorsanız yanıtlayın" satırı isteğe bağlı olarak şablon metnine elle yazılır.

## 15. Aşama 8 notları

### Mimari
- `src/lib/gmail/types.ts`: `GmailClient` arayüzü (`send`, `listThreadMessages`) ve `GmailError` (`definite`: mesajın gönderilmediği kesin mi, `needsReauth`). Uygulama yalnızca bu arayüzü bilir; `google.ts` gerçek `googleapis` uygulamasıdır. Otomatik testler **sahte** istemci kullanır, gerçek Gmail'e gitmez.
- `src/lib/crypto.ts`: AES-256-GCM, `v1:<iv>:<tag>:<ct>`. Yalnızca **refresh token** saklanır (şifreli); access token hiç saklanmaz.
- `src/lib/gmail/mime.ts`: `nodemailer/lib/mail-composer` ile text/plain UTF-8 MIME + tek PDF eki. Başlıklarda satır sonu ve çoklu alıcı reddedilir.
- OAuth: `/api/auth/google/start` (state + PKCE, httpOnly `jt_oauth` çerezi, 10 dk) ve `/callback` (state zamanlama-güvenli karşılaştırılır, çerez tek kullanımlık). `id_token` doğrulanır, `email_verified` aranır. Gönderme izni verilmediyse bağlanmaz.
- Kapsamlar: varsayılan `openid email gmail.send`. "Okuma izniyle bağla" seçilirse ek olarak `gmail.readonly` (yanıt takibi için).

### Gönderim akışı (PLAN §3.5 uygulaması)
Taslak (anlık görüntü) → önizleme sayfası `/email/[id]` → onay penceresi → `sendDraft(id)`:
kontroller (doNotContact adres bazında, günlük sınır, aynı başvuru+adrese tekrar onayı) → ek/token hazırlığı → **atomik `DRAFT→SENDING`** (`updateMany ... WHERE status='DRAFT'`) → Gmail → `SENT`/`FAILED`.
- Kesin hata (4xx, geçersiz token, MIME hatası) → `FAILED`; "Taslağa geri al" ile yeniden önizlenip onaylanabilir.
- Belirsiz hata (ağ, 5xx, zaman aşımı) → `SENDING`'de kalır, otomatik yeniden deneme yok; kullanıcı Gmail'i kontrol edip "gönderilmiş/gönderilmemiş" işaretler.
- Başarılı gönderimde başvurunun `lastContactAt` alanı güncellenir; "Hazırlanıyor" ise "Gönderildi" olur. Daha ilerideki durum (örn. Görüşme) geri alınmaz. Bu yan etki başarısız olsa gönderim sonucunu bozmaz.
- Yanıt takibi: yalnızca **elle** "Yanıtları denetle". Son 60 gündeki en çok 50 konuşma taranır; yeni mesajlar `INBOUND/RECEIVED` kaydı olur (gönderen, konu, Gmail özeti; tam gövde okunmaz). **Başvuru durumu otomatik değişmez.**

### Senin yapman gerekenler (gerçek Gmail için)
1. Google Cloud Console'da proje aç, **Gmail API**'yi etkinleştir.
2. OAuth consent screen: User type External; kendi hesabını test kullanıcısı olarak ekle.
3. Credentials > OAuth client ID > Web application; Authorized redirect URI: `http://localhost:3000/api/auth/google/callback`.
4. `.env`'e `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `TOKEN_ENCRYPTION_KEY` ekle; sunucuyu yeniden başlat.
5. Ayarlar'dan adını gir, Gmail'i bağla. **Gerçek gönderim testini yalnızca kendi hesabına, kendin onaylayarak yap.**

### DOĞRULANACAK / sınırlar
- Gerçek Google akışı (izin ekranı, token değişimi, gerçek gönderim, thread okuma, revoke) bu oturumda **denenmedi**; yalnızca sahte istemci ve birim/entegrasyon testleri var.
- "Testing" durumundaki Google projelerinde refresh token yaklaşık 7 gün sonra geçersiz olabilir; olursa uygulama "yeniden bağlanmalı" der. Kalıcı çözüm için uygulamayı "In production" yapmak (doğrulama gerekmeyebilir) veya periyodik yeniden bağlanmak gerekir.
- `gmail.readonly` kısıtlı kapsamdır; kişisel kullanımda sorun çıkması beklenmez ama koşullar doğrulanmadı.
- `googleapis@191`, `nodemailer@10.6.7` ile gerçek MIME oluşturma birim testle doğrulandı; Gmail'in bu MIME'ı kabulü gerçek gönderimde doğrulanacak.
- `TOKEN_ENCRYPTION_KEY` kaybolursa kayıtlı token çözülemez → Gmail yeniden bağlanır (veri kaybı yok).
- Günlük sınır sayımı ile gönderim arası eşzamanlı yarış kabul edildi (tek kullanıcı, VARSAYIM).
- Mesajlar yalnızca düz metin; imza/HTML yok. Taslak düzenleme yok (sil ve yeniden hazırla).

## 16. Aşama 9 — Hatırlatma sistemi (uygulandı)

**Kapsam:** Hatırlatma (Reminder) CRUD, `Application.nextFollowUpAt` ile senkron, dashboard listeleri, `/reminders` sayfası. Yalnızca uygulama içi; e-posta/push bildirimi yok (VARSAYIM). Kullanıcı kararı: Gmail şimdilik bağlanmayacak/gönderim yapılmayacak; şablon ve önizleme ekranları olduğu gibi kalır, Gmail kurulum adımları (§15) ertelendi.

**Kararlar**
- Bir başvurunun en fazla bir açık (doneAt boş) FOLLOW_UP hatırlatması olur; başvuru oluşturma/güncelleme aynı işlemde (transaction) bunu senkronlar. Tarih boşsa silinir, doluysa güncellenir/oluşturulur. `dueAt` = takip gününün İstanbul gün başı.
- Takip hatırlatması tamamlanınca veya silinince başvurudaki takip tarihi temizlenir. Tamamlanan takip yeniden açılamaz (yeni tarih başvurudan verilir). FOLLOW_UP türü elle oluşturulamaz/düzenlenemez; INTERVIEW ve CUSTOM elle yönetilir.
- Dashboard: Bugün / Gecikmiş / Yaklaşan görüşmeler / Yanıt bekleyen başvurular. Gün sınırları Europe/Istanbul. Tamamlananlar listelerde yok; Olumsuz/Tamamlandı başvuruların takip ve görüşme hatırlatmaları gizlenir, özel (CUSTOM) hatırlatmalar görünür kalır. Liste 8 kayıtla sınırlı, sayaç gerçek toplamı verir.
- Mevcut kayıtlar için `20261215210000_backfill_follow_up_reminders` veri migrasyonu (şema değişmez, tekrar çalıştırılabilir).

**Bilinen sınırlar:** Hatırlatma listesi 200 kayıtla sınırlı; saat bilgisi yok (yalnızca gün); bildirim yok.

## 17. Aşama 10 — Test ve iyileştirme (uygulandı)

**Kapsam:** KVKK araçları, güvenlik başlıkları (CSP), README. Playwright eklenmedi (ek bağımlılık; onay istenmedi, VARSAYIM: ertelendi).

**KVKK (Ayarlar → Kişisel veri araçları):** e-posta adresine göre (büyük/küçük harf duyarsız) kişi kayıtları ve e-posta geçmişi özeti; JSON dışa aktarma (`/api/privacy/export`, oturumlu, no-store, token/ayar yok); kalıcı silme (kişi kayıtları + o adresin tüm e-posta kayıtları; başvuru, şirket, CV korunur; SENDING kayıt varsa reddedilir); saklama temizliği (N aydan eski SENT/FAILED/RECEIVED kayıtlar, önce sayım sonra onay; taslak ve SENDING korunur). `UserSettings.retentionMonths` kullanılmadı: süre her seferinde elle girilir (otomatik silme yok).

**Başlıklar:** CSP (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri`/`form-action 'self'`; `script-src 'unsafe-inline'` Next.js/tema betiği için, geliştirmede ayrıca `unsafe-eval`), COOP same-origin; mevcutlar korundu. HSTS eklenmedi (yalnızca yerel HTTP).

**Bilinen sınırlar:** README'deki liste. Silinen veri yedeklerde kalabilir.
