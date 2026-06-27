-- CreateTable
CREATE TABLE IF NOT EXISTS "branch_staff" (
    "id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "branch_role" TEXT,
    "start_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "end_date" TIMESTAMP(3),
    "assigned_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "branch_staff_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "branch_staff_branch_id_user_id_key" ON "branch_staff"("branch_id", "user_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "branch_staff_branch_id_idx" ON "branch_staff"("branch_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "branch_staff_user_id_idx" ON "branch_staff"("user_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "branch_staff_user_id_is_primary_idx" ON "branch_staff"("user_id", "is_primary");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "branch_staff_assigned_by_idx" ON "branch_staff"("assigned_by");

-- AddForeignKey
ALTER TABLE "branch_staff" ADD CONSTRAINT "branch_staff_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_staff" ADD CONSTRAINT "branch_staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_staff" ADD CONSTRAINT "branch_staff_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
