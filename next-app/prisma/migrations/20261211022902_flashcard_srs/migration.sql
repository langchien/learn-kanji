-- CreateTable
CREATE TABLE "flashcard_srs" (
    "id" TEXT NOT NULL,
    "item_type" "MistakeItemType" NOT NULL,
    "kanji_id" TEXT,
    "compound_id" TEXT,
    "ease" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "interval_days" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "repetitions" INTEGER NOT NULL DEFAULT 0,
    "lapses" INTEGER NOT NULL DEFAULT 0,
    "due_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "flashcard_srs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "flashcard_srs_kanji_id_key" ON "flashcard_srs"("kanji_id");

-- CreateIndex
CREATE UNIQUE INDEX "flashcard_srs_compound_id_key" ON "flashcard_srs"("compound_id");

-- CreateIndex
CREATE INDEX "flashcard_srs_item_type_due_at_idx" ON "flashcard_srs"("item_type", "due_at");

-- AddForeignKey
ALTER TABLE "flashcard_srs" ADD CONSTRAINT "flashcard_srs_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "flashcard_srs" ADD CONSTRAINT "flashcard_srs_compound_id_fkey" FOREIGN KEY ("compound_id") REFERENCES "compounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
