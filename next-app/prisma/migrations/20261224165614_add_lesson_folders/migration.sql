-- CreateTable
CREATE TABLE "lesson_folders" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parent_id" TEXT,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lesson_folders_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "lessons" ADD COLUMN "folder_id" TEXT;

-- CreateIndex
CREATE INDEX "lesson_folders_parent_id_order_index_idx" ON "lesson_folders"("parent_id", "order_index");

-- CreateIndex
CREATE INDEX "lessons_folder_id_order_index_idx" ON "lessons"("folder_id", "order_index");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_folders_root_name_ci_key"
  ON "lesson_folders" (LOWER(BTRIM("name")))
  WHERE "parent_id" IS NULL;

CREATE UNIQUE INDEX "lesson_folders_parent_name_ci_key"
  ON "lesson_folders" ("parent_id", LOWER(BTRIM("name")))
  WHERE "parent_id" IS NOT NULL;

-- AddForeignKey
ALTER TABLE "lesson_folders" ADD CONSTRAINT "lesson_folders_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "lesson_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "lesson_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
