-- A student who missed a subject on a test. Their mark is saved as 0 (so it counts in totals,
-- percentages and positions) and this flag makes the card print "A" instead of "0".
ALTER TABLE "StudentScore" ADD COLUMN "absent" BOOLEAN NOT NULL DEFAULT false;
