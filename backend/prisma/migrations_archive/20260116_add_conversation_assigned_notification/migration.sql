-- Add conversation_assigned notification type
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'conversation_assigned';
