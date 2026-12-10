-- CreateEnum
CREATE TYPE "MistakeItemType" AS ENUM ('KANJI', 'COMPOUND');

-- CreateEnum
CREATE TYPE "MistakeStatus" AS ENUM ('ACTIVE', 'MASTERED');

-- CreateTable
CREATE TABLE "kanjis" (
    "id" TEXT NOT NULL,
    "character" TEXT NOT NULL,
    "han_viet" TEXT NOT NULL,
    "meaning_vi" TEXT NOT NULL,
    "mnemonic" TEXT NOT NULL,
    "jlpt_level" TEXT,
    "similar_kanjis" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_learned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kanjis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compounds" (
    "id" TEXT NOT NULL,
    "word" TEXT NOT NULL,
    "han_viet" TEXT NOT NULL,
    "meaning_vi" TEXT NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compound_kanjis" (
    "compound_id" TEXT NOT NULL,
    "kanji_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "compound_kanjis_pkey" PRIMARY KEY ("compound_id","kanji_id","position")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "jlpt_level" TEXT,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_kanjis" (
    "lesson_id" TEXT NOT NULL,
    "kanji_id" TEXT NOT NULL,
    "order_index" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "lesson_kanjis_pkey" PRIMARY KEY ("lesson_id","kanji_id")
);

-- CreateTable
CREATE TABLE "radicals" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name_vi" TEXT NOT NULL,
    "meaning_vi" TEXT NOT NULL,
    "variant_of_id" TEXT,

    CONSTRAINT "radicals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kanji_radicals" (
    "kanji_id" TEXT NOT NULL,
    "radical_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "kanji_radicals_pkey" PRIMARY KEY ("kanji_id","radical_id")
);

-- CreateTable
CREATE TABLE "topics" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kanji_topics" (
    "kanji_id" TEXT NOT NULL,
    "topic_id" TEXT NOT NULL,

    CONSTRAINT "kanji_topics_pkey" PRIMARY KEY ("kanji_id","topic_id")
);

-- CreateTable
CREATE TABLE "mistake_bank" (
    "id" TEXT NOT NULL,
    "item_type" "MistakeItemType" NOT NULL,
    "kanji_id" TEXT,
    "compound_id" TEXT,
    "wrong_count" INTEGER NOT NULL DEFAULT 1,
    "last_wrong_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "MistakeStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "mistake_bank_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_sets" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "lesson_id" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quiz_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_questions" (
    "id" TEXT NOT NULL,
    "quiz_set_id" TEXT NOT NULL,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "prompt" TEXT NOT NULL,
    "hint" TEXT,
    "options" JSONB NOT NULL,
    "target_kanji_char" TEXT,
    "target_compound_word" TEXT,
    "target_kanji_id" TEXT,
    "target_compound_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_questions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kanjis_character_key" ON "kanjis"("character");

-- CreateIndex
CREATE INDEX "kanjis_is_learned_idx" ON "kanjis"("is_learned");

-- CreateIndex
CREATE UNIQUE INDEX "compounds_word_key" ON "compounds"("word");

-- CreateIndex
CREATE INDEX "compound_kanjis_kanji_id_idx" ON "compound_kanjis"("kanji_id");

-- CreateIndex
CREATE UNIQUE INDEX "lessons_code_key" ON "lessons"("code");

-- CreateIndex
CREATE INDEX "lessons_order_index_idx" ON "lessons"("order_index");

-- CreateIndex
CREATE UNIQUE INDEX "radicals_symbol_key" ON "radicals"("symbol");

-- CreateIndex
CREATE INDEX "radicals_variant_of_id_idx" ON "radicals"("variant_of_id");

-- CreateIndex
CREATE INDEX "kanji_radicals_radical_id_idx" ON "kanji_radicals"("radical_id");

-- CreateIndex
CREATE UNIQUE INDEX "topics_name_key" ON "topics"("name");

-- CreateIndex
CREATE INDEX "kanji_topics_topic_id_idx" ON "kanji_topics"("topic_id");

-- CreateIndex
CREATE UNIQUE INDEX "mistake_bank_kanji_id_key" ON "mistake_bank"("kanji_id");

-- CreateIndex
CREATE UNIQUE INDEX "mistake_bank_compound_id_key" ON "mistake_bank"("compound_id");

-- CreateIndex
CREATE INDEX "mistake_bank_status_wrong_count_idx" ON "mistake_bank"("status", "wrong_count");

-- CreateIndex
CREATE INDEX "mistake_bank_status_last_wrong_at_idx" ON "mistake_bank"("status", "last_wrong_at");

-- CreateIndex
CREATE INDEX "quiz_sets_lesson_id_idx" ON "quiz_sets"("lesson_id");

-- CreateIndex
CREATE INDEX "quiz_questions_quiz_set_id_order_index_idx" ON "quiz_questions"("quiz_set_id", "order_index");

-- CreateIndex
CREATE INDEX "quiz_questions_target_kanji_id_idx" ON "quiz_questions"("target_kanji_id");

-- CreateIndex
CREATE INDEX "quiz_questions_target_compound_id_idx" ON "quiz_questions"("target_compound_id");

-- AddForeignKey
ALTER TABLE "compound_kanjis" ADD CONSTRAINT "compound_kanjis_compound_id_fkey" FOREIGN KEY ("compound_id") REFERENCES "compounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compound_kanjis" ADD CONSTRAINT "compound_kanjis_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_kanjis" ADD CONSTRAINT "lesson_kanjis_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_kanjis" ADD CONSTRAINT "lesson_kanjis_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radicals" ADD CONSTRAINT "radicals_variant_of_id_fkey" FOREIGN KEY ("variant_of_id") REFERENCES "radicals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kanji_radicals" ADD CONSTRAINT "kanji_radicals_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kanji_radicals" ADD CONSTRAINT "kanji_radicals_radical_id_fkey" FOREIGN KEY ("radical_id") REFERENCES "radicals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kanji_topics" ADD CONSTRAINT "kanji_topics_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kanji_topics" ADD CONSTRAINT "kanji_topics_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mistake_bank" ADD CONSTRAINT "mistake_bank_kanji_id_fkey" FOREIGN KEY ("kanji_id") REFERENCES "kanjis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mistake_bank" ADD CONSTRAINT "mistake_bank_compound_id_fkey" FOREIGN KEY ("compound_id") REFERENCES "compounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_sets" ADD CONSTRAINT "quiz_sets_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_quiz_set_id_fkey" FOREIGN KEY ("quiz_set_id") REFERENCES "quiz_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_target_kanji_id_fkey" FOREIGN KEY ("target_kanji_id") REFERENCES "kanjis"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_target_compound_id_fkey" FOREIGN KEY ("target_compound_id") REFERENCES "compounds"("id") ON DELETE SET NULL ON UPDATE CASCADE;
