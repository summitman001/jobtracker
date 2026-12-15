-- Aşama 9: Application.nextFollowUpAt ile açık FOLLOW_UP hatırlatması senkronu için mevcut kayıtların tamamlanması.
-- Şema değişmez. Takip tarihi dolu olup açık takip hatırlatması olmayan başvurulara hatırlatma eklenir.
-- dueAt: takip gününün İstanbul (UTC+3) gün başlangıcı. Tekrar çalıştırmak güvenlidir (NOT EXISTS).
INSERT INTO "Reminder" ("id", "applicationId", "type", "title", "dueAt", "updatedAt")
SELECT
  'c' || substr(md5(random()::text || clock_timestamp()::text || a."id"), 1, 24),
  a."id",
  'FOLLOW_UP',
  'Takip: ' || a."position",
  (a."nextFollowUpAt"::timestamp AT TIME ZONE 'Europe/Istanbul'),
  now()
FROM "Application" a
WHERE a."nextFollowUpAt" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "Reminder" r
    WHERE r."applicationId" = a."id" AND r."type" = 'FOLLOW_UP' AND r."doneAt" IS NULL
  );
