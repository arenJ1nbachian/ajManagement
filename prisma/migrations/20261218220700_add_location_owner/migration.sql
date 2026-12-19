
BEGIN;

DO $$
BEGIN 
    IF EXISTS ( 
        SELECT l."id", COUNT(ul."userId") AS "owner_count"
            FROM "Location" l
            LEFT JOIN "UserLocation" ul ON l."id" = ul."locationId" AND ul."role" = 'owner'
            GROUP BY l."id"
            HAVING COUNT(ul."userId") <> 1
    ) THEN
        RAISE EXCEPTION 'Migration failed: locations without owners or with multiple owners exist';
    END IF;
END;
$$;

-- AlterTable
ALTER TABLE "Location" ADD COLUMN     "ownerId" TEXT;
-- AddForeignKey
ALTER TABLE "Location" ADD CONSTRAINT "Location_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

UPDATE "Location" SET "ownerId" = "UserLocation"."userId" FROM "UserLocation" WHERE "Location"."id" = "UserLocation"."locationId" AND "UserLocation"."role" = 'owner';

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "Location"
        WHERE "ownerId" IS NULL
    ) THEN
        RAISE EXCEPTION 'Migration failed: locations without owners exist';
    END IF;
END;
$$;

COMMIT;