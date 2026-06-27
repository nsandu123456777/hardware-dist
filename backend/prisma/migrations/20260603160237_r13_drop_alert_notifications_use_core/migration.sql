/*
  Warnings:

  - You are about to drop the `alert_notifications` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "alert_notifications" DROP CONSTRAINT "alert_notifications_alert_rule_id_fkey";

-- DropForeignKey
ALTER TABLE "alert_notifications" DROP CONSTRAINT "alert_notifications_tenant_id_fkey";

-- DropTable
DROP TABLE "alert_notifications";
