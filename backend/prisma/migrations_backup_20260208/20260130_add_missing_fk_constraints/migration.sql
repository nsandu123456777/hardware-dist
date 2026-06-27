-- Add missing foreign key constraints for Prisma relations
-- These relations existed in schema.prisma but FK constraints were missing from database

-- BranchStaff.position -> AutomotivePosition
ALTER TABLE "branch_staff"
ADD CONSTRAINT "branch_staff_position_id_fkey"
FOREIGN KEY ("position_id") REFERENCES "automotive_positions"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AutomotivePosition.department -> AutomotiveDepartment
ALTER TABLE "automotive_positions"
ADD CONSTRAINT "automotive_positions_department_id_fkey"
FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
