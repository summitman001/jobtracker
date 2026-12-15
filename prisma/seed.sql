-- Yalnızca uygulamanın çalışması için gerekli tekil ayar kaydı. Örnek/sahte veri içermez. Tekrar çalıştırmak güvenlidir.
INSERT INTO "UserSettings" ("id", "updatedAt")
VALUES ('singleton', now())
ON CONFLICT ("id") DO NOTHING;
