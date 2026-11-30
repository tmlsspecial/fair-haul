-- Founding Driver numbers used to be counted fresh each time a badge was shown. They are stored from now on,
-- so a driver's number can never change. Drivers who were verified before this get theirs here, in the order
-- they were verified (the order the badge has always counted them in). Their invite codes are added by the app.
-- Runs once, and only while no number has been given yet.
UPDATE "drivers" AS d
SET "founding_number" = n.rn
FROM (
  SELECT "id", row_number() OVER (ORDER BY "verified_at", "created_at", "id") AS rn
  FROM "drivers"
  WHERE "status" = 'verified' AND "is_demo" = false AND "verified_at" IS NOT NULL
) AS n
WHERE d."id" = n."id"
  AND n.rn <= 1000
  AND NOT EXISTS (SELECT 1 FROM "drivers" WHERE "founding_number" IS NOT NULL);
