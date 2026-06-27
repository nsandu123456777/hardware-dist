-- CreateEnum
CREATE TYPE "TenantType" AS ENUM ('platform', 'partner', 'client');

-- CreateEnum
CREATE TYPE "LifecycleStage" AS ENUM ('lead', 'mql', 'sql', 'opportunity', 'customer', 'evangelist', 'churned');

-- CreateEnum
CREATE TYPE "ContactGroupType" AS ENUM ('static', 'smart');

-- CreateEnum
CREATE TYPE "InboxFolderType" AS ENUM ('manual', 'smart');

-- CreateEnum
CREATE TYPE "ActivityType" AS ENUM ('task', 'note', 'call', 'meeting', 'email', 'quote_event', 'invoice_event', 'deal_event', 'booking_event');

-- CreateEnum
CREATE TYPE "QuoteEventType" AS ENUM ('sent', 'viewed', 'accepted', 'rejected', 'comment');

-- CreateEnum
CREATE TYPE "InvoiceEventType" AS ENUM ('created', 'sent', 'viewed', 'paid', 'partially_paid', 'overdue', 'cancelled', 'reminder_sent', 'payment_recorded');

-- CreateEnum
CREATE TYPE "DealEventType" AS ENUM ('created', 'stage_changed', 'won', 'lost');

-- CreateEnum
CREATE TYPE "BookingEventType" AS ENUM ('scheduled', 'completed', 'cancelled', 'no_show');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('low', 'medium', 'high', 'urgent');

-- CreateEnum
CREATE TYPE "CallDirection" AS ENUM ('inbound', 'outbound');

-- CreateEnum
CREATE TYPE "CompletionType" AS ENUM ('manual', 'document_upload');

-- CreateEnum
CREATE TYPE "RecurrenceFrequency" AS ENUM ('none', 'daily', 'weekly', 'monthly', 'custom');

-- CreateEnum
CREATE TYPE "MeetingStatus" AS ENUM ('scheduled', 'completed', 'cancelled', 'no_show');

-- CreateEnum
CREATE TYPE "ProductCategory" AS ENUM ('services', 'software', 'hardware', 'subscription', 'other');

-- CreateEnum
CREATE TYPE "ProductBillingType" AS ENUM ('one_time', 'recurring');

-- CreateEnum
CREATE TYPE "ProductVariableType" AS ENUM ('number', 'select', 'boolean');

-- CreateEnum
CREATE TYPE "ProductImpactType" AS ENUM ('modifier', 'per_unit_cost', 'addon', 'percentage', 'discount');

-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('draft', 'sent', 'viewed', 'accepted', 'rejected', 'expired');

-- CreateEnum
CREATE TYPE "InvoiceType" AS ENUM ('vehicle_sale', 'service', 'general');

-- CreateEnum
CREATE TYPE "LineItemType" AS ENUM ('vehicle', 'addon', 'trade_in_allowance', 'warranty', 'service', 'fee', 'part', 'sublet', 'discount');

-- CreateEnum
CREATE TYPE "FulfillmentStatus" AS ENUM ('available', 'pending_transfer', 'in_transit', 'received', 'fulfilled');

-- CreateEnum
CREATE TYPE "QuoteRecipientType" AS ENUM ('to', 'cc', 'bcc');

-- CreateEnum
CREATE TYPE "PDFLayout" AS ENUM ('standard', 'modern', 'minimal');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('pending', 'confirmed', 'cancelled', 'completed', 'no_show');

-- CreateEnum
CREATE TYPE "BookingMode" AS ENUM ('meeting', 'appointment');

-- CreateEnum
CREATE TYPE "DepositType" AS ENUM ('none', 'fixed', 'percentage');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('not_required', 'pending', 'deposit_paid', 'paid_in_full', 'refunded', 'failed');

-- CreateEnum
CREATE TYPE "CalendarProvider" AS ENUM ('google', 'outlook');

-- CreateEnum
CREATE TYPE "ConversationChannel" AS ENUM ('email', 'sms', 'whatsapp', 'chat', 'facebook', 'instagram', 'telegram', 'line', 'api');

-- CreateEnum
CREATE TYPE "ExternalProvider" AS ENUM ('chatwoot');

-- CreateEnum
CREATE TYPE "ConversationStatus" AS ENUM ('pending', 'open', 'closed', 'archived');

-- CreateEnum
CREATE TYPE "MessageDirection" AS ENUM ('inbound', 'outbound');

-- CreateEnum
CREATE TYPE "ScheduledMessageStatus" AS ENUM ('pending', 'sent', 'cancelled', 'failed');

-- CreateEnum
CREATE TYPE "SequenceStatus" AS ENUM ('draft', 'active', 'paused');

-- CreateEnum
CREATE TYPE "CustomFieldType" AS ENUM ('text', 'long_text', 'number', 'currency', 'percent', 'date', 'datetime', 'checkbox', 'select', 'multi_select', 'url', 'email', 'phone', 'user', 'contact', 'company', 'deal', 'file', 'formula');

-- CreateEnum
CREATE TYPE "SequenceEmailStatus" AS ENUM ('pending', 'scheduled', 'sending', 'sent', 'delivered', 'opened', 'clicked', 'replied', 'bounced', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "EmailProvider" AS ENUM ('gmail', 'outlook', 'imap');

-- CreateEnum
CREATE TYPE "EmailConnectionStatus" AS ENUM ('active', 'error', 'disconnected', 'pending');

-- CreateEnum
CREATE TYPE "EmailLogDirection" AS ENUM ('inbound', 'outbound');

-- CreateEnum
CREATE TYPE "EmailLogStatus" AS ENUM ('queued', 'sending', 'sent', 'delivered', 'failed', 'received', 'bounced');

-- CreateEnum
CREATE TYPE "ChatwootConnectionStatus" AS ENUM ('active', 'error', 'disconnected', 'pending');

-- CreateEnum
CREATE TYPE "ChatwootInboxType" AS ENUM ('web_widget', 'api', 'email', 'facebook', 'twitter', 'telegram', 'whatsapp', 'sms', 'line', 'instagram');

-- CreateEnum
CREATE TYPE "ChannelScope" AS ENUM ('personal', 'department', 'branch', 'workspace');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('task_assigned', 'task_due', 'task_completed', 'email_received', 'sequence_reply', 'contact_created', 'deal_won', 'deal_lost', 'deal_stage_changed', 'mention', 'system', 'quote_viewed', 'quote_accepted', 'quote_rejected', 'meeting_booked', 'meeting_cancelled', 'meeting_rescheduled', 'meeting_reminder', 'conversation_assigned', 'channel_message', 'channel_mention', 'direct_message', 'dynamic_group_message', 'trade_in_submitted', 'trade_in_appraised', 'trade_in_approval_requested', 'trade_in_approved', 'trade_in_rejected', 'trade_in_converted');

-- CreateEnum
CREATE TYPE "SuppressionReason" AS ENUM ('unsubscribed', 'hard_bounce', 'soft_bounce_limit', 'complaint', 'manual', 'invalid_email');

-- CreateEnum
CREATE TYPE "DataSubjectRequestType" AS ENUM ('access', 'rectification', 'deletion', 'portability', 'restriction', 'objection');

-- CreateEnum
CREATE TYPE "DataSubjectRequestStatus" AS ENUM ('pending', 'verifying', 'processing', 'completed', 'rejected', 'cancelled');

-- CreateEnum
CREATE TYPE "DataSubjectRequestPriority" AS ENUM ('low', 'normal', 'high', 'urgent');

-- CreateEnum
CREATE TYPE "CrmCustomFieldType" AS ENUM ('text', 'long_text', 'number', 'currency', 'date', 'datetime', 'single_select', 'multi_select', 'checkbox', 'url', 'email', 'phone');

-- CreateEnum
CREATE TYPE "CrmEntityType" AS ENUM ('contact', 'deal', 'company');

-- CreateEnum
CREATE TYPE "AutomationTrigger" AS ENUM ('on_group_enter', 'on_group_leave');

-- CreateEnum
CREATE TYPE "AutomationAction" AS ENUM ('start_sequence', 'send_notification', 'update_field', 'webhook');

-- CreateEnum
CREATE TYPE "AutomationExecutionStatus" AS ENUM ('pending', 'running', 'success', 'failed', 'skipped');

-- CreateEnum
CREATE TYPE "PromotionType" AS ENUM ('percentage', 'fixed_amount');

-- CreateEnum
CREATE TYPE "InvoiceNumberFormat" AS ENUM ('prefix_year_seq', 'prefix_seq', 'year_seq', 'seq_only');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('draft', 'pending', 'sent', 'viewed', 'paid', 'partially_paid', 'overdue', 'cancelled', 'written_off');

-- CreateEnum
CREATE TYPE "InvoiceRecipientType" AS ENUM ('to', 'cc', 'bcc');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('bank_transfer', 'card', 'cash', 'payfast', 'eft', 'cheque', 'other');

-- CreateEnum
CREATE TYPE "PaymentTransactionStatus" AS ENUM ('pending', 'completed', 'failed', 'refunded', 'cancelled');

-- CreateEnum
CREATE TYPE "TeamChannelRole" AS ENUM ('owner', 'admin', 'member');

-- CreateEnum
CREATE TYPE "ChannelNotificationPref" AS ENUM ('all', 'mentions', 'none');

-- CreateEnum
CREATE TYPE "TeamChannelType" AS ENUM ('public', 'private', 'branch', 'dynamic');

-- CreateEnum
CREATE TYPE "DirectConversationType" AS ENUM ('direct', 'group');

-- CreateEnum
CREATE TYPE "ApiKeyEnvironment" AS ENUM ('test', 'live');

-- CreateEnum
CREATE TYPE "ApiKeyScope" AS ENUM ('contacts_read', 'contacts_write', 'deals_read', 'deals_write', 'invoices_read', 'invoices_write', 'all');

-- CreateEnum
CREATE TYPE "PlanTier" AS ENUM ('free', 'starter', 'professional', 'enterprise');

-- CreateEnum
CREATE TYPE "BillingInterval" AS ENUM ('monthly', 'yearly');

-- CreateEnum
CREATE TYPE "ExportStatus" AS ENUM ('pending', 'processing', 'completed', 'failed');

-- CreateEnum
CREATE TYPE "ExportFormat" AS ENUM ('csv', 'json');

-- CreateEnum
CREATE TYPE "VehicleStatus" AS ENUM ('IN_STOCK', 'RESERVED', 'SOLD', 'IN_TRANSIT', 'IN_WORKSHOP');

-- CreateEnum
CREATE TYPE "FuelType" AS ENUM ('PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC', 'PLUGIN_HYBRID', 'OTHER');

-- CreateEnum
CREATE TYPE "TransmissionType" AS ENUM ('MANUAL', 'AUTOMATIC', 'CVT', 'DCT', 'OTHER');

-- CreateEnum
CREATE TYPE "DrivetrainType" AS ENUM ('FWD', 'RWD', 'AWD', 'FOUR_WD');

-- CreateEnum
CREATE TYPE "VehicleMediaType" AS ENUM ('PHOTO', 'VIDEO', 'DOCUMENT', 'TOUR_360');

-- CreateEnum
CREATE TYPE "TradeInStatus" AS ENUM ('PENDING', 'APPRAISED', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ConditionRating" AS ENUM ('EXCELLENT', 'GOOD', 'FAIR', 'POOR');

-- CreateEnum
CREATE TYPE "TradeInMediaType" AS ENUM ('PHOTO', 'VIDEO', 'DOCUMENT');

-- CreateEnum
CREATE TYPE "TradeInSettlementMethod" AS ENUM ('BANK_TRANSFER', 'CHEQUE', 'CASH', 'OFFSET_AGAINST_PURCHASE');

-- CreateEnum
CREATE TYPE "TradeInClearanceStatus" AS ENUM ('NOT_REQUIRED', 'PENDING_REQUEST', 'REQUESTED', 'RECEIVED', 'CLEARED');

-- CreateEnum
CREATE TYPE "TradeInActivityType" AS ENUM ('CREATED', 'UPDATED', 'STATUS_CHANGED', 'APPRAISED', 'APPROVAL_REQUESTED', 'APPROVED', 'REJECTED', 'CONVERTED', 'COMMENT', 'DOCUMENT_UPLOADED', 'CLEARANCE_REQUESTED', 'CLEARANCE_RECEIVED', 'SETTLEMENT_UPDATED', 'FINANCE_UPDATED');

-- CreateEnum
CREATE TYPE "FinanceType" AS ENUM ('CASH', 'INSTALMENT', 'BALLOON', 'GFV', 'RENT_TO_OWN');

-- CreateEnum
CREATE TYPE "FinanceApplicationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'DECLINED', 'SELECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FinanceDocumentType" AS ENUM ('ID_DOCUMENT', 'PROOF_OF_RESIDENCE', 'BANK_STATEMENT', 'PAYSLIP', 'PROOF_OF_INCOME', 'SIGNED_APPLICATION', 'CREDIT_REPORT', 'OTHER');

-- CreateEnum
CREATE TYPE "TestDriveStatus" AS ENUM ('SCHEDULED', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'RESCHEDULED');

-- CreateEnum
CREATE TYPE "TestDriveAssignmentSource" AS ENUM ('public_auto', 'rep_link', 'inbox_sent', 'staff_manual');

-- CreateEnum
CREATE TYPE "MarketingSource" AS ENUM ('GOOGLE', 'FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'AUTOTRADER', 'CARS_COZA', 'REFERRAL', 'WALK_IN', 'REPEAT_CUSTOMER', 'RADIO', 'TV', 'PRINT', 'BILLBOARD', 'EMAIL', 'SMS', 'OTHER');

-- CreateEnum
CREATE TYPE "AutomotiveInquiryType" AS ENUM ('VEHICLE_INQUIRY', 'GENERAL_INQUIRY', 'PRICE_INQUIRY', 'AVAILABILITY_INQUIRY', 'TEST_DRIVE_REQUEST', 'TRADE_IN_INQUIRY', 'FINANCE_INQUIRY', 'SERVICE_INQUIRY', 'PARTS_INQUIRY', 'COMPLAINT', 'NEGOTIATION', 'READY_TO_BUY', 'FOLLOW_UP', 'OTHER');

-- CreateEnum
CREATE TYPE "PartClassification" AS ENUM ('GENUINE_OEM', 'AFTERMARKET_BRANDED', 'AFTERMARKET_GENERIC', 'REMANUFACTURED', 'USED');

-- CreateEnum
CREATE TYPE "PartStatus" AS ENUM ('ACTIVE', 'DISCONTINUED', 'PENDING_DISCONTINUATION', 'SUPERSEDED', 'OUT_OF_STOCK');

-- CreateEnum
CREATE TYPE "PartTransactionType" AS ENUM ('SALE', 'RO_ISSUE', 'RECEIPT', 'RETURN', 'ADJUSTMENT', 'TRANSFER_IN', 'TRANSFER_OUT', 'CORE_RETURN');

-- CreateEnum
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'CONFIRMED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PartTransferStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'PICKED', 'IN_TRANSIT', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MarketingWorkflowStatus" AS ENUM ('draft', 'scheduled', 'active', 'paused', 'completed', 'failed', 'archived');

-- CreateEnum
CREATE TYPE "MarketingWorkflowType" AS ENUM ('campaign', 'automation', 'sequence', 'nurture', 'triggered', 'insight_action');

-- CreateEnum
CREATE TYPE "WorkflowExecutionStatus" AS ENUM ('pending', 'running', 'waiting_approval', 'completed', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "FIProductType" AS ENUM ('SERVICE_CONTRACT', 'GAP', 'TYRE_WHEEL', 'PAINT_FABRIC', 'SCRATCH_DENT', 'TRACKER', 'CREDIT_LIFE', 'MECHANICAL_BREAKDOWN', 'PREPAID_MAINTENANCE', 'THEFT_PROTECTION', 'OTHER');

-- CreateEnum
CREATE TYPE "FIPricingType" AS ENUM ('FIXED', 'RANGE', 'RATE_TABLE', 'MANUAL');

-- CreateEnum
CREATE TYPE "FIProductStatus" AS ENUM ('QUOTED', 'SOLD', 'FUNDED', 'ACTIVE', 'CANCELLED', 'CHARGEBACK', 'EXPIRED', 'CLAIMED');

-- CreateEnum
CREATE TYPE "FICommissionStatus" AS ENUM ('PENDING', 'PAYABLE', 'PAID', 'CLAWED_BACK');

-- CreateEnum
CREATE TYPE "FIClaimStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'DENIED', 'PAID', 'DRAFT', 'CLOSED');

-- CreateEnum
CREATE TYPE "FIClaimType" AS ENUM ('ACCIDENT', 'THEFT', 'PROPERTY_DAMAGE', 'FIRE', 'WARRANTY', 'MECHANICAL', 'OTHER');

-- CreateEnum
CREATE TYPE "FIClaimDocumentCategory" AS ENUM ('DRIVER_LICENSE', 'THIRD_PARTY_LICENSE', 'LICENSE_DISK', 'LICENSE_DISK_THIRD_PARTY', 'CLAIM_FORM', 'POLICE_REPORT', 'ACCIDENT_PHOTOS', 'DAMAGE_PHOTOS', 'VEHICLE_DOCUMENTS', 'PURCHASE_INVOICE', 'STOCK_LIST', 'OTHER');

-- CreateEnum
CREATE TYPE "SocialPlatform" AS ENUM ('facebook', 'instagram');

-- CreateEnum
CREATE TYPE "SocialPostType" AS ENUM ('text', 'image', 'video', 'link');

-- CreateEnum
CREATE TYPE "SocialPostStatus" AS ENUM ('draft', 'scheduled', 'publishing', 'published', 'failed');

-- CreateEnum
CREATE TYPE "SocialCommentStatus" AS ENUM ('new', 'responded', 'ignored', 'spam');

-- CreateTable
CREATE TABLE "tenants" (
    "id" TEXT NOT NULL,
    "parent_tenant_id" TEXT,
    "type" "TenantType" NOT NULL DEFAULT 'client',
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "custom_domain" TEXT,
    "is_reseller" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "branding" JSONB NOT NULL DEFAULT '{}',
    "feature_flags" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "company_name" TEXT,
    "data_retention_days" INTEGER NOT NULL DEFAULT 365,
    "physical_address" TEXT,
    "privacy_policy_url" TEXT,
    "require_double_opt_in" BOOLEAN NOT NULL DEFAULT false,
    "tracking_disclosure" TEXT,
    "unsubscribe_url" TEXT,
    "company_size" TEXT,
    "industry" TEXT,
    "website" TEXT,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "avatar" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "reset_token" TEXT,
    "reset_token_expiry" TIMESTAMP(3),
    "preferences" JSONB NOT NULL DEFAULT '{}',
    "deletion_scheduled_at" TIMESTAMP(3),
    "deletion_requested_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_users" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "is_owner" BOOLEAN NOT NULL DEFAULT false,
    "is_corporate" BOOLEAN NOT NULL DEFAULT false,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "invited_by" TEXT,

    CONSTRAINT "tenant_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "permissions" JSONB NOT NULL DEFAULT '{}',
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contacts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "mobile" TEXT,
    "email_normalized" TEXT,
    "phone_normalized" TEXT,
    "mobile_normalized" TEXT,
    "job_title" TEXT,
    "department" TEXT,
    "address_line_1" TEXT,
    "address_line_2" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postal_code" TEXT,
    "country" TEXT,
    "linkedin_url" TEXT,
    "twitter_handle" TEXT,
    "lifecycle_stage" "LifecycleStage" NOT NULL DEFAULT 'lead',
    "lead_score" INTEGER NOT NULL DEFAULT 0,
    "lead_score_breakdown" JSONB,
    "lead_score_updated_at" TIMESTAMP(3),
    "source" TEXT,
    "owner_id" TEXT NOT NULL,
    "company_id" TEXT,
    "custom_fields" JSONB NOT NULL DEFAULT '{}',
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "last_activity_at" TIMESTAMP(3),
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "bounce_count" INTEGER NOT NULL DEFAULT 0,
    "do_not_call" BOOLEAN NOT NULL DEFAULT false,
    "do_not_email" BOOLEAN NOT NULL DEFAULT false,
    "email_consent" BOOLEAN NOT NULL DEFAULT false,
    "email_consent_date" TIMESTAMP(3),
    "email_consent_ip" TEXT,
    "email_consent_source" TEXT,
    "last_bounced_at" TIMESTAMP(3),
    "unsubscribe_reason" TEXT,
    "unsubscribed_at" TIMESTAMP(3),
    "total_revenue" DECIMAL(15,2) DEFAULT 0,
    "outstanding_balance" DECIMAL(15,2) DEFAULT 0,
    "quote_value_pending" DECIMAL(15,2) DEFAULT 0,
    "paid_bookings_total" DECIMAL(15,2) DEFAULT 0,
    "deal_pipeline_value" DECIMAL(15,2) DEFAULT 0,
    "active_sequences_count" INTEGER NOT NULL DEFAULT 0,
    "financial_metrics_updated_at" TIMESTAMP(3),
    "primary_branch_id" TEXT,
    "customer_since" TIMESTAMP(3),
    "current_vehicle_id" TEXT,

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_groups" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT NOT NULL DEFAULT '#6b7280',
    "order" INTEGER NOT NULL DEFAULT 0,
    "type" "ContactGroupType" NOT NULL DEFAULT 'static',
    "filter_criteria" JSONB,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "contact_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_group_members" (
    "id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "added_by" TEXT,

    CONSTRAINT "contact_group_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT,
    "industry" TEXT,
    "size" TEXT,
    "revenue" TEXT,
    "description" TEXT,
    "address_line_1" TEXT,
    "address_line_2" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postal_code" TEXT,
    "country" TEXT,
    "phone" TEXT,
    "website" TEXT,
    "linkedin_url" TEXT,
    "owner_id" TEXT NOT NULL,
    "custom_fields" JSONB NOT NULL DEFAULT '{}',
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "twitter_handle" TEXT,
    "type" TEXT,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pipelines" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "pipelines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pipeline_field_definitions" (
    "id" TEXT NOT NULL,
    "pipeline_id" TEXT NOT NULL,
    "field_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "field_type" "CrmCustomFieldType" NOT NULL,
    "options" JSONB,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "min_value" DOUBLE PRECISION,
    "max_value" DOUBLE PRECISION,
    "max_length" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pipeline_field_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pipeline_stages" (
    "id" TEXT NOT NULL,
    "pipeline_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "probability" INTEGER NOT NULL DEFAULT 0,
    "color" TEXT NOT NULL DEFAULT '#6b7280',
    "is_won" BOOLEAN NOT NULL DEFAULT false,
    "is_lost" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pipeline_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deals" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact_id" TEXT,
    "company_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "actual_close_date" TIMESTAMP(3),
    "created_by" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'ZAR',
    "custom_fields" JSONB NOT NULL DEFAULT '{}',
    "pipeline_fields" JSONB NOT NULL DEFAULT '{}',
    "deleted_at" TIMESTAMP(3),
    "description" TEXT,
    "expected_close_date" TIMESTAMP(3),
    "is_lost" BOOLEAN,
    "is_won" BOOLEAN,
    "lost_reason" TEXT,
    "owner_id" TEXT NOT NULL,
    "pipeline_id" TEXT NOT NULL,
    "probability" INTEGER,
    "stage_entered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stage_id" TEXT NOT NULL,
    "stage_order" INTEGER NOT NULL DEFAULT 0,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "value" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "product_id" TEXT,
    "product_quantity" DECIMAL(15,2),
    "product_variable_values" JSONB,
    "product_calculation" JSONB,
    "vehicle_id" TEXT,
    "branch_id" TEXT,

    CONSTRAINT "deals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_contacts" (
    "id" TEXT NOT NULL,
    "deal_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "role" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_assignees" (
    "id" TEXT NOT NULL,
    "deal_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_assignees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_stage_history" (
    "id" TEXT NOT NULL,
    "deal_id" TEXT NOT NULL,
    "from_stage_id" TEXT,
    "to_stage_id" TEXT NOT NULL,
    "moved_by" TEXT NOT NULL,
    "moved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "duration" INTEGER,

    CONSTRAINT "deal_stage_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activities" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "contact_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deal_id" TEXT,
    "assigned_to_id" TEXT,
    "call_direction" "CallDirection",
    "call_duration" INTEGER,
    "call_outcome" TEXT,
    "company_id" TEXT,
    "completed_at" TIMESTAMP(3),
    "created_by" TEXT NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "description" TEXT,
    "due_date" TIMESTAMP(3),
    "meeting_end_time" TIMESTAMP(3),
    "meeting_link" TEXT,
    "meeting_location" TEXT,
    "meeting_start_time" TIMESTAMP(3),
    "meeting_status" "MeetingStatus",
    "owner_id" TEXT NOT NULL,
    "phone_number" TEXT,
    "priority" "Priority",
    "type" "ActivityType" NOT NULL,
    "quote_id" TEXT,
    "quote_event_type" "QuoteEventType",
    "invoice_id" TEXT,
    "invoice_event_type" "InvoiceEventType",
    "deal_event_type" "DealEventType",
    "booking_event_type" "BookingEventType",
    "conversation_id" TEXT,
    "completion_type" "CompletionType" NOT NULL DEFAULT 'manual',
    "required_document_label" TEXT,
    "completion_email_to" TEXT,
    "attachments" JSONB NOT NULL DEFAULT '[]',
    "recurrence_frequency" "RecurrenceFrequency" NOT NULL DEFAULT 'none',
    "recurrence_day_of_week" INTEGER,
    "recurrence_day_of_month" INTEGER,
    "recurrence_interval" INTEGER,
    "recurrence_unit" TEXT,
    "recurrence_end_date" TIMESTAMP(3),
    "recurrence_parent_id" TEXT,
    "recurrence_index" INTEGER,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "description" TEXT,
    "category" "ProductCategory" NOT NULL DEFAULT 'other',
    "billing_type" "ProductBillingType" NOT NULL DEFAULT 'one_time',
    "base_price" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "cost" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "currency" TEXT NOT NULL DEFAULT 'ZAR',
    "primary_unit" TEXT NOT NULL DEFAULT 'unit',
    "per_unit" TEXT,
    "minimum_quantity" DECIMAL(15,2) NOT NULL DEFAULT 1,
    "maximum_quantity" DECIMAL(15,2),
    "quantity_step" DECIMAL(15,2) NOT NULL DEFAULT 1,
    "minimum_total" DECIMAL(15,2),
    "maximum_total" DECIMAL(15,2),
    "quantity_tiers" JSONB,
    "quantity_tier_mode" VARCHAR(20) DEFAULT 'per_unit',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "custom_fields" JSONB NOT NULL DEFAULT '{}',
    "image_url" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variables" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "variable_type" "ProductVariableType" NOT NULL,
    "impact_type" "ProductImpactType" NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT true,
    "default_value" JSONB,
    "options" JSONB,
    "validation_rules" JSONB,
    "impact_value" DECIMAL(15,4),
    "cost" DECIMAL(15,4),
    "is_quantity_multiplier" BOOLEAN NOT NULL DEFAULT false,
    "applies_to" VARCHAR(20) DEFAULT 'subtotal',
    "conditions" JSONB,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "help_text" TEXT,
    "placeholder" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_variables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "quote_number" TEXT NOT NULL,
    "deal_id" TEXT,
    "company_id" TEXT,
    "contact_id" TEXT,
    "type" "InvoiceType",
    "vehicle_id" TEXT,
    "branch_id" TEXT,
    "status" "QuoteStatus" NOT NULL DEFAULT 'draft',
    "valid_until" TIMESTAMP(3),
    "subtotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'ZAR',
    "terms" TEXT,
    "notes" TEXT,
    "sent_at" TIMESTAMP(3),
    "viewed_at" TIMESTAMP(3),
    "responded_at" TIMESTAMP(3),
    "owner_id" TEXT NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "pdf_generated_at" TIMESTAMP(3),
    "pdf_key" TEXT,
    "pdf_version" INTEGER NOT NULL DEFAULT 0,
    "public_token" TEXT,
    "public_token_expires_at" TIMESTAMP(3),
    "template_id" TEXT,
    "price_locked" BOOLEAN NOT NULL DEFAULT false,
    "price_locked_at" TIMESTAMP(3),
    "price_locked_by" TEXT,
    "last_price_change" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "rejection_category" TEXT,
    "responded_by_email" TEXT,
    "responded_by_name" TEXT,
    "conversation_id" TEXT,
    "invoice_id" TEXT,

    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_recipients" (
    "id" TEXT NOT NULL,
    "quote_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "type" "QuoteRecipientType" NOT NULL,
    "token" TEXT NOT NULL,
    "token_expires_at" TIMESTAMP(3),
    "viewed_at" TIMESTAMP(3),
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "last_viewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quote_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_line_items" (
    "id" TEXT NOT NULL,
    "quote_id" TEXT NOT NULL,
    "product_id" TEXT,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(15,2) NOT NULL DEFAULT 1,
    "unit_price" DECIMAL(15,2) NOT NULL,
    "discount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "total" DECIMAL(15,2) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "item_type" "LineItemType" NOT NULL DEFAULT 'addon',
    "part_id" TEXT,
    "source_branch_id" TEXT,
    "fulfillment_status" "FulfillmentStatus",
    "labor_hours" DECIMAL(10,2),
    "labor_rate" DECIMAL(15,2),
    "original_quantity" DECIMAL(15,2),
    "primary_unit" TEXT,
    "variable_values" JSONB,
    "calculation_breakdown" JSONB,

    CONSTRAINT "quote_line_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_comments" (
    "id" TEXT NOT NULL,
    "quote_id" TEXT NOT NULL,
    "author_email" TEXT NOT NULL,
    "author_name" TEXT,
    "content" TEXT NOT NULL,
    "is_internal" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quote_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_templates" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "pdf_layout" "PDFLayout" NOT NULL DEFAULT 'standard',
    "branding" JSONB NOT NULL DEFAULT '{}',
    "default_terms" TEXT,
    "default_notes" TEXT,
    "default_validity_days" INTEGER NOT NULL DEFAULT 30,
    "default_currency" TEXT NOT NULL DEFAULT 'ZAR',
    "default_tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "default_discount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "default_line_items" JSONB NOT NULL DEFAULT '[]',
    "payment_instructions" TEXT,
    "usage_count" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quote_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_types" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "duration" INTEGER NOT NULL DEFAULT 30,
    "color" TEXT NOT NULL DEFAULT '#3b82f6',
    "buffer_before" INTEGER NOT NULL DEFAULT 0,
    "buffer_after" INTEGER NOT NULL DEFAULT 0,
    "max_bookings_per_day" INTEGER,
    "min_notice" INTEGER NOT NULL DEFAULT 60,
    "max_advance" INTEGER NOT NULL DEFAULT 60,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "location_type" TEXT NOT NULL DEFAULT 'video',
    "location_details" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "slot_interval" INTEGER NOT NULL DEFAULT 15,
    "availability_override" JSONB,
    "booking_mode" "BookingMode" NOT NULL DEFAULT 'meeting',
    "product_id" TEXT,
    "payment_required" BOOLEAN NOT NULL DEFAULT false,
    "deposit_type" "DepositType" NOT NULL DEFAULT 'none',
    "deposit_amount" DECIMAL(15,2),
    "allow_pay_later" BOOLEAN NOT NULL DEFAULT false,
    "min_attendees" INTEGER NOT NULL DEFAULT 1,
    "max_attendees" INTEGER NOT NULL DEFAULT 1,
    "per_attendee_variable" TEXT,
    "allow_custom_duration" BOOLEAN NOT NULL DEFAULT false,
    "duration_options" JSONB,

    CONSTRAINT "meeting_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_availability" (
    "id" TEXT NOT NULL DEFAULT (gen_random_uuid())::text,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
    "schedule" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "default_buffer_before" INTEGER NOT NULL DEFAULT 0,
    "default_buffer_after" INTEGER NOT NULL DEFAULT 0,
    "default_min_notice" INTEGER NOT NULL DEFAULT 60,
    "default_max_advance" INTEGER NOT NULL DEFAULT 60,
    "brand_color" TEXT NOT NULL DEFAULT '#3da44a',
    "background_theme" TEXT NOT NULL DEFAULT 'light',

    CONSTRAINT "user_availability_new_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "meeting_type_id" TEXT NOT NULL,
    "host_user_id" TEXT NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'pending',
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
    "guest_name" TEXT NOT NULL,
    "guest_email" TEXT NOT NULL,
    "guest_phone" TEXT,
    "guest_notes" TEXT,
    "meeting_link" TEXT,
    "location" TEXT,
    "contact_id" TEXT,
    "company_id" TEXT,
    "deal_id" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "cancelled_by" TEXT,
    "cancellation_reason" TEXT,
    "reminder_sent" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "cancel_token" TEXT,
    "reminder_1h_sent_at" TIMESTAMP(3),
    "reminder_24h_sent_at" TIMESTAMP(3),
    "reschedule_token" TEXT,
    "google_event_id" TEXT,
    "zoom_meeting_id" TEXT,
    "booking_mode" "BookingMode" NOT NULL DEFAULT 'meeting',
    "calculated_price" DECIMAL(15,2),
    "deposit_amount" DECIMAL(15,2),
    "paid_amount" DECIMAL(15,2) DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'ZAR',
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'not_required',
    "number_of_attendees" INTEGER NOT NULL DEFAULT 1,
    "attendee_details" JSONB,
    "actual_duration" INTEGER,
    "product_variable_values" JSONB,
    "quote_id" TEXT,
    "invoice_id" TEXT,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_connections" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "provider" "CalendarProvider" NOT NULL DEFAULT 'google',
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT NOT NULL,
    "token_expires_at" TIMESTAMP(3) NOT NULL,
    "calendar_id" TEXT,
    "sync_enabled" BOOLEAN NOT NULL DEFAULT true,
    "check_conflicts" BOOLEAN NOT NULL DEFAULT true,
    "create_events" BOOLEAN NOT NULL DEFAULT true,
    "email" TEXT,
    "last_synced_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "calendar_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zoom_connections" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT NOT NULL,
    "token_expires_at" TIMESTAMP(3) NOT NULL,
    "zoom_user_id" TEXT,
    "email" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zoom_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "channel" "ConversationChannel" NOT NULL,
    "status" "ConversationStatus" NOT NULL DEFAULT 'open',
    "subject" TEXT,
    "contact_id" TEXT,
    "assigned_to" TEXT,
    "last_message_at" TIMESTAMP(3),
    "unread_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "sender_email" TEXT,
    "sender_phone" TEXT,
    "sender_name" TEXT,
    "email_connection_id" TEXT,
    "email_thread_id" TEXT,
    "last_email_id" TEXT,
    "chatwoot_connection_id" TEXT,
    "external_conversation_id" TEXT,
    "external_inbox_id" TEXT,
    "external_provider" "ExternalProvider",
    "deleted_at" TIMESTAMP(3),
    "deleted_by" TEXT,
    "branch_id" TEXT,
    "department_id" TEXT,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inbox_folders" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6b7280',
    "order" INTEGER NOT NULL DEFAULT 0,
    "type" "InboxFolderType" NOT NULL DEFAULT 'manual',
    "filter_criteria" JSONB,
    "contact_group_id" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "inbox_folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_folders" (
    "id" TEXT NOT NULL,
    "folder_id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "added_by" TEXT,

    CONSTRAINT "conversation_folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inbox_tags" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6b7280',
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "inbox_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_tags" (
    "id" TEXT NOT NULL,
    "tag_id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "added_by" TEXT,

    CONSTRAINT "conversation_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "direction" "MessageDirection" NOT NULL,
    "channel" "ConversationChannel" NOT NULL,
    "content" TEXT NOT NULL,
    "sent_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attachments" JSONB,
    "email_headers" JSONB,
    "email_message_id" TEXT,
    "external_message_id" TEXT,
    "is_private" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMP(3),
    "deleted_by" TEXT,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scheduled_messages" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "channel" "ConversationChannel" NOT NULL,
    "content" TEXT NOT NULL,
    "html_content" TEXT,
    "attachments" JSONB,
    "scheduled_for" TIMESTAMP(3) NOT NULL,
    "status" "ScheduledMessageStatus" NOT NULL DEFAULT 'pending',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sent_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "failed_at" TIMESTAMP(3),
    "failure_reason" TEXT,
    "message_id" TEXT,
    "email_connection_id" TEXT,

    CONSTRAINT "scheduled_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sequences" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "SequenceStatus" NOT NULL DEFAULT 'draft',
    "settings" JSONB NOT NULL DEFAULT '{}',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sequences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_tables" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "icon" TEXT NOT NULL DEFAULT 'table',
    "color" TEXT NOT NULL DEFAULT '#6b7280',
    "default_view" TEXT NOT NULL DEFAULT 'table',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "custom_tables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_fields" (
    "id" TEXT NOT NULL,
    "table_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "type" "CustomFieldType" NOT NULL,
    "config" JSONB NOT NULL DEFAULT '{}',
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "is_unique" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "width" INTEGER NOT NULL DEFAULT 200,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "default_value" JSONB,

    CONSTRAINT "custom_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_records" (
    "id" TEXT NOT NULL,
    "table_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "custom_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_views" (
    "id" TEXT NOT NULL,
    "table_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "config" JSONB NOT NULL DEFAULT '{}',
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "custom_views_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sequence_steps" (
    "id" TEXT NOT NULL,
    "sequence_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "subject" TEXT,
    "content" TEXT,
    "wait_days" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "wait_hours" INTEGER,
    "working_hours_only" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "sequence_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sequence_enrollments" (
    "id" TEXT NOT NULL,
    "sequence_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "current_step" INTEGER NOT NULL DEFAULT 0,
    "enrolled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "next_step_at" TIMESTAMP(3),
    "pause_reason" TEXT,
    "paused_at" TIMESTAMP(3),

    CONSTRAINT "sequence_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sequence_emails" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "sequence_id" TEXT NOT NULL,
    "step_id" TEXT NOT NULL,
    "enrollment_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "message_id" TEXT,
    "thread_id" TEXT,
    "subject" TEXT NOT NULL,
    "to_email" TEXT NOT NULL,
    "from_email" TEXT NOT NULL,
    "scheduled_at" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "opened_at" TIMESTAMP(3),
    "clicked_at" TIMESTAMP(3),
    "replied_at" TIMESTAMP(3),
    "bounced_at" TIMESTAMP(3),
    "failed_at" TIMESTAMP(3),
    "open_count" INTEGER NOT NULL DEFAULT 0,
    "click_count" INTEGER NOT NULL DEFAULT 0,
    "status" "SequenceEmailStatus" NOT NULL DEFAULT 'pending',
    "error_message" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sequence_emails_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_connections" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT,
    "name" TEXT NOT NULL,
    "email_address" TEXT NOT NULL,
    "provider" "EmailProvider" NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "token_expires_at" TIMESTAMP(3),
    "imap_host" TEXT,
    "imap_port" INTEGER,
    "smtp_host" TEXT,
    "smtp_port" INTEGER,
    "username" TEXT,
    "password" TEXT,
    "use_tls" BOOLEAN NOT NULL DEFAULT true,
    "status" "EmailConnectionStatus" NOT NULL DEFAULT 'pending',
    "last_sync_at" TIMESTAMP(3),
    "last_error" TEXT,
    "error_count" INTEGER NOT NULL DEFAULT 0,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "sync_enabled" BOOLEAN NOT NULL DEFAULT true,
    "sync_from_date" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "scope" "ChannelScope" NOT NULL DEFAULT 'workspace',
    "branch_id" TEXT,
    "department_id" TEXT,

    CONSTRAINT "email_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "connection_id" TEXT,
    "direction" "EmailLogDirection" NOT NULL,
    "message_id" TEXT,
    "thread_id" TEXT,
    "from_address" TEXT NOT NULL,
    "to_addresses" TEXT[],
    "cc_addresses" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bcc_addresses" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "subject" TEXT,
    "status" "EmailLogStatus" NOT NULL,
    "error_message" TEXT,
    "error_code" TEXT,
    "provider" "EmailProvider",
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_attempt_at" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "opened_at" TIMESTAMP(3),
    "clicked_at" TIMESTAMP(3),
    "bounced_at" TIMESTAMP(3),
    "conversation_id" TEXT,
    "contact_id" TEXT,
    "request_meta" JSONB,
    "response_meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "oauth_states" (
    "id" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "name" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "oauth_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chatwoot_connections" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "base_url" TEXT NOT NULL,
    "account_id" INTEGER NOT NULL,
    "api_access_token" TEXT NOT NULL,
    "webhook_secret" TEXT,
    "webhook_url" TEXT,
    "status" "ChatwootConnectionStatus" NOT NULL DEFAULT 'pending',
    "last_sync_at" TIMESTAMP(3),
    "last_error" TEXT,
    "error_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "webhook_configured" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "chatwoot_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chatwoot_inboxes" (
    "id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "external_inbox_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "channel_type" "ChatwootInboxType" NOT NULL,
    "channel_identifier" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "auto_assign" BOOLEAN NOT NULL DEFAULT false,
    "default_assignee_id" TEXT,
    "last_message_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "config" JSONB,
    "status" TEXT NOT NULL DEFAULT 'active',
    "scope" "ChannelScope" NOT NULL DEFAULT 'workspace',
    "branch_id" TEXT,
    "department_id" TEXT,

    CONSTRAINT "chatwoot_inboxes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT,
    "link" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pending_messages" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "message_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "event_name" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "delivered_at" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "pending_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppression_list" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "reason" "SuppressionReason" NOT NULL,
    "source" TEXT,
    "contact_id" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3),

    CONSTRAINT "suppression_list_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "consentType" TEXT NOT NULL,
    "previousValue" BOOLEAN,
    "newValue" BOOLEAN NOT NULL,
    "source" TEXT NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by_id" TEXT,

    CONSTRAINT "consent_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_subject_requests" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "request_type" "DataSubjectRequestType" NOT NULL,
    "status" "DataSubjectRequestStatus" NOT NULL DEFAULT 'pending',
    "priority" "DataSubjectRequestPriority" NOT NULL DEFAULT 'normal',
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "request_source" TEXT NOT NULL,
    "request_method" TEXT,
    "requester_name" TEXT,
    "requester_email" TEXT,
    "requester_phone" TEXT,
    "identity_verified" BOOLEAN NOT NULL DEFAULT false,
    "identity_verified_at" TIMESTAMP(3),
    "identity_verified_by" TEXT,
    "verification_method" TEXT,
    "assigned_to" TEXT,
    "due_at" TIMESTAMP(3) NOT NULL,
    "responded_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "rejected_at" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "deletion_scope" JSONB,
    "deletion_details" TEXT,
    "export_format" TEXT,
    "export_url" TEXT,
    "export_expires_at" TIMESTAMP(3),
    "rectification_details" JSONB,
    "internal_notes" TEXT,
    "response_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,

    CONSTRAINT "data_subject_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_subject_request_logs" (
    "id" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "details" TEXT,
    "metadata" JSONB,
    "performed_by" TEXT,
    "performed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_subject_request_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_action_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "action_type" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "details" JSONB,
    "affected_count" INTEGER,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "performed_by" TEXT,
    "performed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compliance_action_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_custom_field_definitions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "entity_type" "CrmEntityType" NOT NULL,
    "field_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "field_type" "CrmCustomFieldType" NOT NULL,
    "options" JSONB,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "min_value" DOUBLE PRECISION,
    "max_value" DOUBLE PRECISION,
    "max_length" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crm_custom_field_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group_automations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "trigger_type" "AutomationTrigger" NOT NULL,
    "action_type" "AutomationAction" NOT NULL,
    "action_config" JSONB NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "group_automations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automation_executions" (
    "id" TEXT NOT NULL,
    "automation_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "status" "AutomationExecutionStatus" NOT NULL DEFAULT 'pending',
    "error_message" TEXT,
    "executed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "metadata" JSONB,

    CONSTRAINT "automation_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "smart_group_membership_cache" (
    "id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "cached_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "smart_group_membership_cache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "PromotionType" NOT NULL,
    "value" DECIMAL(15,2) NOT NULL,
    "min_purchase" DECIMAL(15,2),
    "max_discount" DECIMAL(15,2),
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3),
    "usage_limit" INTEGER,
    "usage_count" INTEGER NOT NULL DEFAULT 0,
    "per_customer_limit" INTEGER,
    "product_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion_usages" (
    "id" TEXT NOT NULL,
    "promotion_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "contact_id" TEXT,
    "quote_id" TEXT,
    "invoice_id" TEXT,
    "booking_id" TEXT,
    "discount_amount" DECIMAL(15,2) NOT NULL,
    "used_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotion_usages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_billing_settings" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "vat_number" VARCHAR(50),
    "company_registration" VARCHAR(100),
    "tax_exempt" BOOLEAN NOT NULL DEFAULT false,
    "default_tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "bank_name" VARCHAR(100),
    "bank_account_name" VARCHAR(200),
    "bank_account_number" VARCHAR(50),
    "bank_branch_code" VARCHAR(20),
    "bank_swift_code" VARCHAR(20),
    "default_payment_terms_days" INTEGER NOT NULL DEFAULT 30,
    "default_invoice_notes" TEXT,
    "default_payment_instructions" TEXT,
    "invoice_number_prefix" VARCHAR(20) NOT NULL DEFAULT 'INV',
    "invoice_number_format" "InvoiceNumberFormat" NOT NULL DEFAULT 'prefix_year_seq',
    "invoice_number_padding" INTEGER NOT NULL DEFAULT 4,
    "next_invoice_sequence" INTEGER NOT NULL DEFAULT 1,
    "overdue_reminder_enabled" BOOLEAN NOT NULL DEFAULT false,
    "overdue_reminder_days" INTEGER[] DEFAULT ARRAY[7, 14, 30]::INTEGER[],
    "payfast_enabled" BOOLEAN NOT NULL DEFAULT false,
    "payfast_merchant_id" VARCHAR(100),
    "payfast_merchant_key" VARCHAR(100),
    "payfast_passphrase" VARCHAR(100),
    "payfast_sandbox" BOOLEAN NOT NULL DEFAULT true,
    "payfast_webhook_secret" VARCHAR(100),
    "native_payment_enabled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_billing_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "invoice_number" VARCHAR(50) NOT NULL,
    "quote_id" TEXT,
    "booking_id" TEXT,
    "deal_id" TEXT,
    "company_id" TEXT,
    "contact_id" TEXT,
    "invoice_type" "InvoiceType",
    "vehicle_id" TEXT,
    "branch_id" TEXT,
    "repair_order_id" TEXT,
    "mileage_in" INTEGER,
    "mileage_out" INTEGER,
    "technician_id" TEXT,
    "billing_name" VARCHAR(500) NOT NULL,
    "billing_email" VARCHAR(255) NOT NULL,
    "billing_address" TEXT,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'draft',
    "issue_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_date" TIMESTAMP(3) NOT NULL,
    "paid_at" TIMESTAMP(3),
    "subtotal" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'ZAR',
    "amount_paid" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "amount_due" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "promotion_id" TEXT,
    "promotion_code" VARCHAR(50),
    "promotion_discount" DECIMAL(15,2),
    "notes" TEXT,
    "internal_notes" TEXT,
    "terms" TEXT,
    "payment_instructions" TEXT,
    "public_token" TEXT,
    "public_token_expires_at" TIMESTAMP(3),
    "pdf_key" TEXT,
    "pdf_generated_at" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "viewed_at" TIMESTAMP(3),
    "conversation_id" TEXT,
    "last_reminder_sent_at" TIMESTAMP(3),
    "reminder_count" INTEGER NOT NULL DEFAULT 0,
    "template_id" TEXT,
    "finalized_at" TIMESTAMP(3),
    "finalized_by" TEXT,
    "owner_id" TEXT NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_line_items" (
    "id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "product_id" TEXT,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(15,2) NOT NULL DEFAULT 1,
    "unit_price" DECIMAL(15,2) NOT NULL,
    "discount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "total" DECIMAL(15,2) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "item_type" "LineItemType" NOT NULL DEFAULT 'addon',
    "original_quantity" DECIMAL(15,2),
    "primary_unit" VARCHAR(50),
    "variable_values" JSONB,
    "calculation_breakdown" JSONB,
    "part_id" TEXT,
    "source_branch_id" TEXT,
    "fulfillment_status" "FulfillmentStatus",
    "labor_hours" DECIMAL(10,2),
    "labor_rate" DECIMAL(15,2),

    CONSTRAINT "invoice_line_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_recipients" (
    "id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "type" "InvoiceRecipientType" NOT NULL,
    "token" TEXT NOT NULL,
    "token_expires_at" TIMESTAMP(3),
    "viewed_at" TIMESTAMP(3),
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "last_viewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoice_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_transactions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "invoice_id" TEXT,
    "booking_id" TEXT,
    "amount" DECIMAL(15,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'ZAR',
    "payment_method" "PaymentMethod" NOT NULL,
    "reference" VARCHAR(255),
    "status" "PaymentTransactionStatus" NOT NULL DEFAULT 'completed',
    "paid_at" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "external_id" VARCHAR(255),
    "provider_id" TEXT,
    "webhook_payload" JSONB,
    "recorded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_channels" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(500),
    "is_private" BOOLEAN NOT NULL DEFAULT false,
    "channel_type" "TeamChannelType" NOT NULL DEFAULT 'public',
    "branch_id" TEXT,
    "filter_rules" JSONB,
    "owner_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "team_channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_channel_members" (
    "id" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "TeamChannelRole" NOT NULL DEFAULT 'member',
    "notification_pref" "ChannelNotificationPref" NOT NULL DEFAULT 'all',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_read_at" TIMESTAMP(3),

    CONSTRAINT "team_channel_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_channel_messages" (
    "id" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "attachments" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "edited_at" TIMESTAMP(3),

    CONSTRAINT "team_channel_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "direct_conversations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "type" "DirectConversationType" NOT NULL DEFAULT 'direct',
    "name" VARCHAR(100),
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "direct_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "direct_conversation_participants" (
    "id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_read_at" TIMESTAMP(3),
    "left_at" TIMESTAMP(3),

    CONSTRAINT "direct_conversation_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "direct_messages" (
    "id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "attachments" JSONB,
    "read_by" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "edited_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "direct_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dynamic_groups" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "filter_rules" JSONB NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dynamic_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dynamic_group_members" (
    "id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_read_at" TIMESTAMP(3),

    CONSTRAINT "dynamic_group_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dynamic_group_messages" (
    "id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "attachments" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "edited_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "dynamic_group_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_notification_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "email_enabled" BOOLEAN NOT NULL DEFAULT true,
    "in_app_enabled" BOOLEAN NOT NULL DEFAULT true,
    "deal_created" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "deal_stage_changed" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "deal_won" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "deal_lost" JSONB NOT NULL DEFAULT '{"email": false, "inApp": true}',
    "task_assigned" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "task_due_soon" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "task_overdue" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "task_completed" JSONB NOT NULL DEFAULT '{"email": false, "inApp": true}',
    "contact_created" JSONB NOT NULL DEFAULT '{"email": false, "inApp": true}',
    "contact_updated" JSONB NOT NULL DEFAULT '{"email": false, "inApp": false}',
    "team_member_joined" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "team_member_left" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "sequence_completed" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "sequence_error" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "sequence_reply" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "invoice_paid" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "invoice_overdue" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "quote_viewed" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "quote_accepted" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "quote_rejected" JSONB NOT NULL DEFAULT '{"email": false, "inApp": true}',
    "quote_expired" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "meeting_booked" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "meeting_cancelled" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "meeting_rescheduled" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "meeting_reminder" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "email_received" JSONB NOT NULL DEFAULT '{"email": false, "inApp": true}',
    "conversation_assigned" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "mention" JSONB NOT NULL DEFAULT '{"email": true, "inApp": true}',
    "daily_digest" BOOLEAN NOT NULL DEFAULT false,
    "weekly_digest" BOOLEAN NOT NULL DEFAULT true,
    "digest_time" TEXT NOT NULL DEFAULT '09:00',
    "digest_timezone" TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_keys" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "key_prefix" VARCHAR(20) NOT NULL,
    "key_hash" VARCHAR(64) NOT NULL,
    "key_suffix" VARCHAR(6) NOT NULL,
    "environment" "ApiKeyEnvironment" NOT NULL,
    "scopes" "ApiKeyScope"[] DEFAULT ARRAY['all']::"ApiKeyScope"[],
    "last_used_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "two_factor_auth" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "secret" VARCHAR(255) NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "enabled_at" TIMESTAMP(3),
    "backup_codes" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "two_factor_auth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token" VARCHAR(64) NOT NULL,
    "device_type" VARCHAR(20) NOT NULL,
    "browser" VARCHAR(100) NOT NULL,
    "os" VARCHAR(100) NOT NULL,
    "ip_address" VARCHAR(45) NOT NULL,
    "location" VARCHAR(200),
    "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_history" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "method" VARCHAR(20) NOT NULL,
    "device_type" VARCHAR(20) NOT NULL,
    "browser" VARCHAR(100) NOT NULL,
    "os" VARCHAR(100) NOT NULL,
    "ip_address" VARCHAR(45) NOT NULL,
    "location" VARCHAR(200),
    "fail_reason" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'Africa/Johannesburg',
    "language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "date_format" VARCHAR(20) NOT NULL DEFAULT 'DD/MM/YYYY',
    "time_format" VARCHAR(5) NOT NULL DEFAULT '24h',
    "theme" VARCHAR(10) NOT NULL DEFAULT 'system',
    "font_size" VARCHAR(10) NOT NULL DEFAULT 'medium',
    "density" VARCHAR(15) NOT NULL DEFAULT 'comfortable',
    "reduced_motion" BOOLEAN NOT NULL DEFAULT false,
    "high_contrast" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "export_jobs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "status" "ExportStatus" NOT NULL DEFAULT 'pending',
    "format" "ExportFormat" NOT NULL,
    "entities" TEXT[],
    "filters" JSONB,
    "total_records" INTEGER,
    "processed_records" INTEGER NOT NULL DEFAULT 0,
    "file_url" TEXT,
    "file_size" INTEGER,
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),

    CONSTRAINT "export_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branches" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "address" TEXT,
    "city" TEXT,
    "province" TEXT,
    "postal_code" TEXT,
    "country" TEXT DEFAULT 'ZA',
    "latitude" DECIMAL(10,8),
    "longitude" DECIMAL(11,8),
    "phone" TEXT,
    "email" TEXT,
    "brands" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "business_hours" JSONB NOT NULL DEFAULT '{}',
    "timezone" TEXT DEFAULT 'Africa/Johannesburg',
    "manager_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_headquarters" BOOLEAN NOT NULL DEFAULT false,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automotive_departments" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "automotive_departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automotive_positions" (
    "id" TEXT NOT NULL,
    "department_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "level" INTEGER NOT NULL DEFAULT 0,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "automotive_positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branch_staff" (
    "id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "position_id" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "end_date" TIMESTAMP(3),
    "assigned_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "branch_staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "vin" TEXT,
    "stock_number" TEXT NOT NULL,
    "registration_no" TEXT,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "variant" TEXT,
    "year" INTEGER NOT NULL,
    "body_type" TEXT,
    "engine_size" TEXT,
    "engine_code" TEXT,
    "fuel_type" "FuelType",
    "transmission" "TransmissionType",
    "drivetrain" "DrivetrainType",
    "seats" INTEGER,
    "doors" INTEGER,
    "mileage" INTEGER NOT NULL DEFAULT 0,
    "mileage_unit" TEXT NOT NULL DEFAULT 'km',
    "exterior_color" TEXT,
    "interior_color" TEXT,
    "cost_price" DECIMAL(12,2),
    "list_price" DECIMAL(12,2),
    "sale_price" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'ZAR',
    "status" "VehicleStatus" NOT NULL DEFAULT 'IN_STOCK',
    "condition" TEXT,
    "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "accessories" JSONB NOT NULL DEFAULT '{}',
    "description" TEXT,
    "notes" TEXT,
    "has_service_history" BOOLEAN NOT NULL DEFAULT false,
    "purchase_date" TIMESTAMP(3),
    "sold_date" TIMESTAMP(3),
    "arrival_date" TIMESTAMP(3),
    "source" TEXT,
    "source_id" TEXT,
    "sold_to_contact_id" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_media_items" (
    "id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "type" "VehicleMediaType" NOT NULL DEFAULT 'PHOTO',
    "filename" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "thumbnail_url" TEXT,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "caption" TEXT,
    "alt_text" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "duration" INTEGER,
    "uploaded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "vehicle_media_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trade_ins" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "vin" VARCHAR(17),
    "make" VARCHAR(50) NOT NULL,
    "model" VARCHAR(50) NOT NULL,
    "variant" VARCHAR(100),
    "year" INTEGER NOT NULL,
    "body_type" VARCHAR(50),
    "engine_size" VARCHAR(20),
    "fuel_type" "FuelType",
    "transmission" "TransmissionType",
    "drivetrain" "DrivetrainType",
    "mileage" INTEGER NOT NULL DEFAULT 0,
    "mileage_unit" VARCHAR(5) NOT NULL DEFAULT 'km',
    "exterior_color" VARCHAR(50),
    "interior_color" VARCHAR(50),
    "registration_no" VARCHAR(20),
    "exterior_condition" "ConditionRating",
    "interior_condition" "ConditionRating",
    "mechanical_condition" "ConditionRating",
    "overall_condition" "ConditionRating",
    "has_service_history" BOOLEAN NOT NULL DEFAULT false,
    "has_damage" BOOLEAN NOT NULL DEFAULT false,
    "damage_description" TEXT,
    "market_value" DECIMAL(12,2),
    "offered_value" DECIMAL(12,2),
    "accepted_value" DECIMAL(12,2),
    "currency" VARCHAR(3) NOT NULL DEFAULT 'ZAR',
    "status" "TradeInStatus" NOT NULL DEFAULT 'PENDING',
    "appraised_at" TIMESTAMP(3),
    "appraised_by" TEXT,
    "customer_notes" TEXT,
    "appraisal_notes" TEXT,
    "internal_notes" TEXT,
    "has_outstanding_finance" BOOLEAN NOT NULL DEFAULT false,
    "outstanding_finance_amount" DECIMAL(12,2),
    "lien_holder_name" VARCHAR(100),
    "lien_holder_phone" VARCHAR(20),
    "lien_holder_account_no" VARCHAR(50),
    "lien_holder_email" VARCHAR(255),
    "settlement_amount" DECIMAL(12,2),
    "settlement_date" TIMESTAMP(3),
    "settlement_method" "TradeInSettlementMethod",
    "settlement_reference" VARCHAR(100),
    "settlement_notes" TEXT,
    "clearance_status" "TradeInClearanceStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
    "clearance_requested_at" TIMESTAMP(3),
    "clearance_received_at" TIMESTAMP(3),
    "clearance_document_url" TEXT,
    "converted_vehicle_id" TEXT,
    "converted_at" TIMESTAMP(3),
    "converted_by" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "trade_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trade_in_contacts" (
    "id" TEXT NOT NULL,
    "trade_in_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "role" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trade_in_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trade_in_media_items" (
    "id" TEXT NOT NULL,
    "trade_in_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "type" "TradeInMediaType" NOT NULL DEFAULT 'PHOTO',
    "filename" VARCHAR(255) NOT NULL,
    "url" TEXT NOT NULL,
    "thumbnail_url" TEXT,
    "mime_type" VARCHAR(100) NOT NULL,
    "size" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "caption" VARCHAR(500),
    "alt_text" VARCHAR(200),
    "category" VARCHAR(50),
    "width" INTEGER,
    "height" INTEGER,
    "uploaded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "trade_in_media_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_trade_ins" (
    "id" TEXT NOT NULL,
    "deal_id" TEXT NOT NULL,
    "trade_in_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_trade_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trade_in_activities" (
    "id" TEXT NOT NULL,
    "trade_in_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "type" "TradeInActivityType" NOT NULL,
    "description" TEXT NOT NULL,
    "metadata" JSONB,
    "user_id" TEXT,
    "user_name" VARCHAR(100),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trade_in_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_applications" (
    "id" TEXT NOT NULL,
    "deal_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "finance_type" "FinanceType" NOT NULL,
    "provider" TEXT NOT NULL,
    "application_ref" TEXT,
    "status" "FinanceApplicationStatus" NOT NULL DEFAULT 'DRAFT',
    "submitted_at" TIMESTAMP(3),
    "responded_at" TIMESTAMP(3),
    "vehicle_price" DECIMAL(12,2) NOT NULL,
    "deposit_amount" DECIMAL(12,2),
    "deposit_percent" DECIMAL(5,2),
    "loan_term_months" INTEGER,
    "interest_rate" DECIMAL(5,2),
    "balloon_percent" DECIMAL(5,2),
    "balloon_amount" DECIMAL(12,2),
    "monthly_payment" DECIMAL(12,2),
    "total_repayment" DECIMAL(12,2),
    "gfv_mileage_limit" INTEGER,
    "rto_includes_insurance" BOOLEAN,
    "rto_includes_tracker" BOOLEAN,
    "rto_buyout_amount" DECIMAL(12,2),
    "notes" TEXT,
    "decline_reason" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "finance_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_application_documents" (
    "id" TEXT NOT NULL,
    "finance_application_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "document_type" "FinanceDocumentType" NOT NULL,
    "filename" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "uploaded_by" TEXT NOT NULL,
    "verified_at" TIMESTAMP(3),
    "verified_by" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "finance_application_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_approvals" (
    "id" TEXT NOT NULL,
    "finance_application_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "requested_by" TEXT NOT NULL,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "threshold" DECIMAL(12,2) NOT NULL,
    "reason" TEXT,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "approved_by" TEXT,
    "approved_at" TIMESTAMP(3),
    "rejected_by" TEXT,
    "rejected_at" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "finance_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_house_configs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "api_endpoint" TEXT,
    "api_key" TEXT,
    "api_secret" TEXT,
    "webhook_secret" TEXT,
    "default_terms" INTEGER[] DEFAULT ARRAY[36, 48, 60, 72]::INTEGER[],
    "max_loan_amount" DECIMAL(12,2),
    "min_deposit" DECIMAL(5,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "finance_house_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_rate_tables" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "vehicle_type" TEXT NOT NULL,
    "term_months" INTEGER NOT NULL,
    "min_rate" DECIMAL(5,2) NOT NULL,
    "max_rate" DECIMAL(5,2) NOT NULL,
    "balloon_max" DECIMAL(5,2),
    "effective_from" TIMESTAMP(3) NOT NULL,
    "effective_to" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "finance_rate_tables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_drives" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "status" "TestDriveStatus" NOT NULL DEFAULT 'SCHEDULED',
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "duration" INTEGER NOT NULL DEFAULT 60,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
    "contact_id" TEXT,
    "guest_name" TEXT NOT NULL,
    "guest_email" TEXT NOT NULL,
    "guest_phone" TEXT,
    "guest_notes" TEXT,
    "sales_rep_id" TEXT,
    "deal_id" TEXT,
    "internal_notes" TEXT,
    "outcome" TEXT,
    "cancel_token" TEXT,
    "reschedule_token" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "cancelled_by" TEXT,
    "cancellation_reason" TEXT,
    "reminder_24h_sent_at" TIMESTAMP(3),
    "reminder_1h_sent_at" TIMESTAMP(3),
    "booked_via_public_link" BOOLEAN NOT NULL DEFAULT false,
    "assignment_source" "TestDriveAssignmentSource",
    "license_number" TEXT,
    "license_code" TEXT,
    "license_expiry" TIMESTAMP(3),
    "license_doc_url" TEXT,
    "is_learner_license" BOOLEAN NOT NULL DEFAULT false,
    "indemnity_accepted" BOOLEAN NOT NULL DEFAULT false,
    "indemnity_accepted_at" TIMESTAMP(3),
    "indemnity_version" TEXT,
    "survey_responses" JSONB,
    "marketing_source" "MarketingSource",
    "marketing_source_other" TEXT,
    "google_calendar_event_id" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_drives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_quotes" (
    "id" TEXT NOT NULL,
    "quote_id" TEXT NOT NULL,
    "vehicle_id" TEXT,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "variant" TEXT,
    "year" INTEGER NOT NULL,
    "color" TEXT,
    "vin" TEXT,
    "stock_number" TEXT,
    "vehicle_price" DECIMAL(12,2) NOT NULL,
    "accessories_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "trade_in_allowance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "discount_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "discount_reason" TEXT,
    "trade_in_id" TEXT,
    "trade_in_make" TEXT,
    "trade_in_model" TEXT,
    "trade_in_year" INTEGER,
    "trade_in_mileage" INTEGER,
    "trade_in_settlement" DECIMAL(12,2),
    "finance_options" JSONB,
    "selected_finance_option" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_quote_accessories" (
    "id" TEXT NOT NULL,
    "vehicle_quote_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "price" DECIMAL(12,2) NOT NULL,
    "is_included" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "vehicle_quote_accessories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accessory_catalog" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL,
    "default_price" DECIMAL(12,2) NOT NULL,
    "makes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accessory_catalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_automotive_contexts" (
    "id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "inquiry_type" "AutomotiveInquiryType",
    "confidence" DOUBLE PRECISION,
    "interested_vehicle_id" TEXT,
    "interested_make" TEXT,
    "interested_model" TEXT,
    "budget_min" DECIMAL(12,2),
    "budget_max" DECIMAL(12,2),
    "has_trade_in" BOOLEAN NOT NULL DEFAULT false,
    "trade_in_make" TEXT,
    "trade_in_model" TEXT,
    "trade_in_year" INTEGER,
    "wants_test_drive" BOOLEAN NOT NULL DEFAULT false,
    "preferred_date" TIMESTAMP(3),
    "preferred_branch" TEXT,
    "routed_to_branch_id" TEXT,
    "routed_to_user_id" TEXT,
    "routed_at" TIMESTAMP(3),
    "converted_to_deal_id" TEXT,
    "converted_to_test_drive_id" TEXT,
    "converted_to_trade_in_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversation_automotive_contexts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "contact_person" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "website" TEXT,
    "address" TEXT,
    "city" TEXT,
    "province" TEXT,
    "postal_code" TEXT,
    "country" TEXT DEFAULT 'ZA',
    "account_number" TEXT,
    "payment_terms" TEXT,
    "credit_limit" DECIMAL(12,2),
    "tax_number" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "compatible_models" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "part_name" TEXT NOT NULL,
    "part_number" TEXT NOT NULL,
    "oem_part_number" TEXT,
    "barcode" TEXT,
    "part_type" TEXT NOT NULL,
    "part_classification" "PartClassification" NOT NULL DEFAULT 'GENUINE_OEM',
    "description" TEXT,
    "year_from" INTEGER,
    "year_to" INTEGER,
    "engine_type" TEXT,
    "variants" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "fitment_notes" TEXT,
    "cost_price" DECIMAL(12,2),
    "retail_price" DECIMAL(12,2) NOT NULL,
    "trade_price" DECIMAL(12,2),
    "wholesale_price" DECIMAL(12,2),
    "core_charge" DECIMAL(12,2),
    "is_core_part" BOOLEAN NOT NULL DEFAULT false,
    "quantity_on_hand" INTEGER NOT NULL DEFAULT 0,
    "quantity_reserved" INTEGER NOT NULL DEFAULT 0,
    "quantity_on_order" INTEGER NOT NULL DEFAULT 0,
    "min_stock_level" INTEGER NOT NULL DEFAULT 0,
    "max_stock_level" INTEGER,
    "reorder_quantity" INTEGER,
    "auto_reorder" BOOLEAN NOT NULL DEFAULT false,
    "bin_location" TEXT,
    "weight" DECIMAL(8,3),
    "length" DECIMAL(8,2),
    "width" DECIMAL(8,2),
    "height" DECIMAL(8,2),
    "unit_of_measure" TEXT NOT NULL DEFAULT 'Each',
    "primary_supplier_id" TEXT,
    "supplier_part_number" TEXT,
    "lead_time_days" INTEGER,
    "min_order_quantity" INTEGER,
    "last_cost_update" TIMESTAMP(3),
    "supersedes_part_id" TEXT,
    "superseded_by_part_id" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "PartStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "parts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "part_transactions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "transaction_type" "PartTransactionType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_cost" DECIMAL(12,2),
    "total_cost" DECIMAL(12,2),
    "reference_type" TEXT,
    "reference_id" TEXT,
    "balance_after" INTEGER NOT NULL,
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "part_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "po_number" TEXT NOT NULL,
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "total_amount" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "ordered_at" TIMESTAMP(3),
    "expected_at" TIMESTAMP(3),
    "received_at" TIMESTAMP(3),
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order_items" (
    "id" TEXT NOT NULL,
    "purchase_order_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "quantity_ordered" INTEGER NOT NULL,
    "quantity_received" INTEGER NOT NULL DEFAULT 0,
    "unit_cost" DECIMAL(12,2) NOT NULL,
    "total_cost" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,

    CONSTRAINT "purchase_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "part_transfers" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "from_branch_id" TEXT NOT NULL,
    "to_branch_id" TEXT NOT NULL,
    "transfer_number" TEXT NOT NULL,
    "status" "PartTransferStatus" NOT NULL DEFAULT 'REQUESTED',
    "reason" TEXT,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMP(3),
    "shipped_at" TIMESTAMP(3),
    "received_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "received_by" TEXT,
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "part_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "part_transfer_items" (
    "id" TEXT NOT NULL,
    "part_transfer_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "quantity_requested" INTEGER NOT NULL,
    "quantity_shipped" INTEGER NOT NULL DEFAULT 0,
    "quantity_received" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,

    CONSTRAINT "part_transfer_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "part_invoices" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "customer_id" TEXT,
    "customer_name" TEXT,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "tax_amount" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "payment_method" TEXT,
    "paid_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "part_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "part_invoice_items" (
    "id" TEXT NOT NULL,
    "part_invoice_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "total_price" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "part_invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_counts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "count_number" TEXT NOT NULL,
    "count_type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "part_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bin_locations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "items_counted" INTEGER NOT NULL DEFAULT 0,
    "variances_found" INTEGER NOT NULL DEFAULT 0,
    "variance_value" DECIMAL(12,2),
    "completed_at" TIMESTAMP(3),
    "completed_by" TEXT,
    "approved_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_counts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_count_items" (
    "id" TEXT NOT NULL,
    "stock_count_id" TEXT NOT NULL,
    "part_id" TEXT NOT NULL,
    "system_quantity" INTEGER NOT NULL,
    "counted_quantity" INTEGER,
    "variance" INTEGER,
    "reason" TEXT,
    "counted_by" TEXT,
    "counted_at" TIMESTAMP(3),

    CONSTRAINT "stock_count_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_templates" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "department_id" TEXT,
    "name" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "description" TEXT,
    "html" TEXT NOT NULL,
    "text" TEXT,
    "json" JSONB DEFAULT '{}',
    "branding" JSONB DEFAULT '{}',
    "type" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "brand_id" TEXT,

    CONSTRAINT "email_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaigns" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "department_id" TEXT,
    "template_id" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "channels" TEXT[] DEFAULT ARRAY['email']::TEXT[],
    "social_content" JSONB,
    "segmentation" JSONB DEFAULT '{}',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "scheduled_for" TIMESTAMP(3),
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "total_recipients" INTEGER NOT NULL DEFAULT 0,
    "sent_count" INTEGER NOT NULL DEFAULT 0,
    "delivered_count" INTEGER NOT NULL DEFAULT 0,
    "opened_count" INTEGER NOT NULL DEFAULT 0,
    "clicked_count" INTEGER NOT NULL DEFAULT 0,
    "bounced_count" INTEGER NOT NULL DEFAULT 0,
    "complained_count" INTEGER NOT NULL DEFAULT 0,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "brand_id" TEXT,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_sends" (
    "id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "to_email" TEXT NOT NULL,
    "from_email" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "ses_message_id" TEXT,
    "ses_tenant_name" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "sent_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "first_opened_at" TIMESTAMP(3),
    "last_opened_at" TIMESTAMP(3),
    "open_count" INTEGER NOT NULL DEFAULT 0,
    "first_clicked_at" TIMESTAMP(3),
    "last_clicked_at" TIMESTAMP(3),
    "click_count" INTEGER NOT NULL DEFAULT 0,
    "bounced_at" TIMESTAMP(3),
    "bounce_type" TEXT,
    "bounce_subtype" TEXT,
    "complained_at" TIMESTAMP(3),
    "complaint_type" TEXT,
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "variant_id" TEXT,

    CONSTRAINT "campaign_sends_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_opens" (
    "id" TEXT NOT NULL,
    "campaign_send_id" TEXT NOT NULL,
    "opened_at" TIMESTAMP(3) NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,

    CONSTRAINT "campaign_opens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_clicks" (
    "id" TEXT NOT NULL,
    "campaign_send_id" TEXT NOT NULL,
    "clicked_at" TIMESTAMP(3) NOT NULL,
    "url" TEXT NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,

    CONSTRAINT "campaign_clicks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_suppressions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "bounce_type" TEXT,
    "bounce_subtype" TEXT,
    "source" TEXT NOT NULL,
    "source_id" TEXT,
    "metadata" JSONB DEFAULT '{}',
    "suppressed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_suppressions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brand_identities" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "logos" JSONB NOT NULL DEFAULT '{}',
    "colors" JSONB NOT NULL DEFAULT '{}',
    "typography" JSONB NOT NULL DEFAULT '{}',
    "voice" JSONB NOT NULL DEFAULT '{}',
    "email_signature" TEXT,
    "social_handles" JSONB,
    "legal_disclaimer" TEXT,
    "privacy_notice" TEXT,
    "branch_id" TEXT,
    "logo_analysis" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "brand_identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brand_assets" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "brand_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "thumbnail_url" TEXT,
    "file_size" INTEGER,
    "mime_type" TEXT,
    "metadata" JSONB,
    "tags" TEXT[],
    "dominant_colors" JSONB,
    "analysis" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "brand_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_generations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "parameters" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "result" JSONB,
    "error" TEXT,
    "cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "tokens" INTEGER,
    "brand_id" TEXT,
    "brand_score" INTEGER,
    "campaign_id" TEXT,
    "vehicle_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "ai_generations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generated_assets" (
    "id" TEXT NOT NULL,
    "generation_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "variant" INTEGER NOT NULL DEFAULT 0,
    "file_url" TEXT,
    "content" TEXT,
    "metadata" JSONB,
    "rating" INTEGER,
    "feedback" TEXT,
    "saved_to_library" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generated_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_spotlights" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "brand_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "requested_outputs" TEXT[],
    "background_style" TEXT,
    "tone_style" TEXT,
    "generated_assets" JSONB NOT NULL DEFAULT '[]',
    "total_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "brand_score" INTEGER,
    "download_url" TEXT,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "created_by" TEXT NOT NULL,

    CONSTRAINT "vehicle_spotlights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ab_tests" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hypothesis" TEXT,
    "primary_metric" TEXT NOT NULL,
    "secondary_metrics" TEXT[],
    "confidence_level" DECIMAL(3,2) NOT NULL DEFAULT 0.95,
    "duration_type" TEXT NOT NULL DEFAULT 'until_significance',
    "duration_value" INTEGER,
    "min_sample_size" INTEGER,
    "auto_select_winner" BOOLEAN NOT NULL DEFAULT false,
    "send_winner_to_remaining" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "winner_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "ab_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ab_test_variants" (
    "id" TEXT NOT NULL,
    "test_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_control" BOOLEAN NOT NULL DEFAULT false,
    "percentage" INTEGER NOT NULL,
    "subject" TEXT,
    "preview_text" TEXT,
    "content" TEXT,
    "sent" INTEGER NOT NULL DEFAULT 0,
    "delivered" INTEGER NOT NULL DEFAULT 0,
    "opened" INTEGER NOT NULL DEFAULT 0,
    "clicked" INTEGER NOT NULL DEFAULT 0,
    "converted" INTEGER NOT NULL DEFAULT 0,
    "bounced" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ab_test_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_conversations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "context_type" TEXT NOT NULL,
    "context_id" TEXT,
    "messages" JSONB NOT NULL DEFAULT '[]',
    "total_tokens" INTEGER NOT NULL DEFAULT 0,
    "total_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agent_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "image_generations" INTEGER NOT NULL DEFAULT 0,
    "copy_generations" INTEGER NOT NULL DEFAULT 0,
    "agent_messages" INTEGER NOT NULL DEFAULT 0,
    "image_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "copy_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "agent_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "total_cost" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_insights" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "type" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "status" TEXT NOT NULL DEFAULT 'new',
    "target_type" TEXT NOT NULL,
    "target_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reasoning" TEXT,
    "confidence" DOUBLE PRECISION NOT NULL,
    "suggested_action" JSONB,
    "source_agent_id" TEXT NOT NULL,
    "source_run_id" TEXT,
    "data_points" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by" TEXT,
    "actioned_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "marketing_hub_insights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_promotional_offers" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "target_audience" JSONB NOT NULL DEFAULT '{}',
    "target_vehicles" JSONB,
    "target_contacts" JSONB,
    "discount_type" TEXT,
    "discount_value" DECIMAL(10,2),
    "discount_percent" DECIMAL(5,2),
    "min_purchase" DECIMAL(10,2),
    "max_discount" DECIMAL(10,2),
    "valid_from" TIMESTAMP(3) NOT NULL,
    "valid_until" TIMESTAMP(3) NOT NULL,
    "terms_conditions" TEXT,
    "redemption_limit" INTEGER,
    "redemption_count" INTEGER NOT NULL DEFAULT 0,
    "source_insight_id" TEXT,
    "source_type" TEXT NOT NULL DEFAULT 'manual',
    "requires_approval" BOOLEAN NOT NULL DEFAULT false,
    "approved_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "marketing_hub_promotional_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_creatives" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "promotional_offer_id" TEXT,
    "name" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "content" JSONB NOT NULL,
    "variants" JSONB NOT NULL DEFAULT '[]',
    "winning_variant_id" TEXT,
    "ai_model" TEXT,
    "ai_prompt_used" TEXT,
    "generation_params" JSONB,
    "brand_compliance_score" DOUBLE PRECISION,
    "brand_compliance_issues" JSONB,
    "compliance_checked_at" TIMESTAMP(3),
    "requires_approval" BOOLEAN NOT NULL DEFAULT true,
    "approved_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "rejection_reason" TEXT,
    "total_sends" INTEGER NOT NULL DEFAULT 0,
    "total_opens" INTEGER NOT NULL DEFAULT 0,
    "total_clicks" INTEGER NOT NULL DEFAULT 0,
    "total_conversions" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "marketing_hub_creatives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_campaigns" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "promotional_offer_id" TEXT,
    "creative_id" TEXT,
    "target_audience" JSONB NOT NULL,
    "estimated_reach" INTEGER,
    "scheduled_at" TIMESTAMP(3),
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "settings" JSONB NOT NULL DEFAULT '{}',
    "budget_limit" DECIMAL(10,2),
    "budget_spent" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "total_recipients" INTEGER NOT NULL DEFAULT 0,
    "total_sent" INTEGER NOT NULL DEFAULT 0,
    "total_delivered" INTEGER NOT NULL DEFAULT 0,
    "total_bounced" INTEGER NOT NULL DEFAULT 0,
    "total_opened" INTEGER NOT NULL DEFAULT 0,
    "total_clicked" INTEGER NOT NULL DEFAULT 0,
    "total_converted" INTEGER NOT NULL DEFAULT 0,
    "total_unsubscribed" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "marketing_hub_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_campaign_recipients" (
    "id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "variant_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "sent_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "bounced_at" TIMESTAMP(3),
    "bounce_reason" TEXT,
    "opened_at" TIMESTAMP(3),
    "open_count" INTEGER NOT NULL DEFAULT 0,
    "clicked_at" TIMESTAMP(3),
    "click_count" INTEGER NOT NULL DEFAULT 0,
    "clicks" JSONB NOT NULL DEFAULT '[]',
    "converted_at" TIMESTAMP(3),
    "conversion_value" DECIMAL(10,2),
    "unsubscribed_at" TIMESTAMP(3),
    "unsubscribe_reason" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_hub_campaign_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_inquiries" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "source" TEXT NOT NULL,
    "source_id" TEXT,
    "channel" TEXT NOT NULL,
    "contact_id" TEXT,
    "contact_email" TEXT,
    "contact_phone" TEXT,
    "contact_name" TEXT,
    "vehicle_id" TEXT,
    "vehicle_interest" JSONB,
    "subject" TEXT,
    "message" TEXT NOT NULL,
    "raw_data" JSONB,
    "intent" TEXT,
    "intent_confidence" DOUBLE PRECISION,
    "sentiment" TEXT,
    "urgency" TEXT,
    "classification_model" TEXT,
    "classification_reasoning" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "auto_responded" BOOLEAN NOT NULL DEFAULT false,
    "auto_response_id" TEXT,
    "assigned_to" TEXT,
    "assigned_at" TIMESTAMP(3),
    "resolved_at" TIMESTAMP(3),
    "resolved_by" TEXT,
    "resolution_notes" TEXT,
    "resolution_outcome" TEXT,
    "deal_id" TEXT,
    "converted_at" TIMESTAMP(3),
    "campaign_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_hub_inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_email_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "campaign_id" TEXT,
    "recipient_id" TEXT,
    "message_id" TEXT NOT NULL,
    "recipients" TEXT[],
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL,
    "delivered_at" TIMESTAMP(3),
    "bounced_at" TIMESTAMP(3),
    "bounce_type" TEXT,
    "bounce_sub_type" TEXT,
    "complained_at" TIMESTAMP(3),
    "opened_at" TIMESTAMP(3),
    "open_count" INTEGER NOT NULL DEFAULT 0,
    "clicked_at" TIMESTAMP(3),
    "click_count" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_hub_email_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_ai_usage_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "component" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "input_tokens" INTEGER NOT NULL,
    "output_tokens" INTEGER NOT NULL,
    "estimated_cost" DECIMAL(10,6) NOT NULL,
    "latency_ms" INTEGER NOT NULL,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "error_message" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_hub_ai_usage_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_audit_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "user_id" TEXT,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "ip_address" TEXT,
    "user_agent" TEXT,
    "trace_id" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_hub_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_agent_runs" (
    "id" TEXT NOT NULL,
    "run_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "user_id" TEXT,
    "agent_id" TEXT NOT NULL,
    "agent_name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "insights_generated" INTEGER NOT NULL DEFAULT 0,
    "items_analyzed" INTEGER NOT NULL DEFAULT 0,
    "duration" INTEGER,
    "error" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "marketing_hub_agent_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_consents" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "consent_type" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "granted_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "source" TEXT NOT NULL,
    "source_details" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_hub_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_configs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "config" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_hub_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_feedback_events" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "type" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "metrics" JSONB NOT NULL DEFAULT '{}',
    "context" JSONB NOT NULL DEFAULT '{}',
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_hub_feedback_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_reports" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "template_id" TEXT NOT NULL,
    "template_name" TEXT NOT NULL,
    "date_range" JSONB NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "generation_time_ms" INTEGER NOT NULL,

    CONSTRAINT "marketing_hub_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_hub_report_schedules" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "template_id" TEXT NOT NULL,
    "template_name" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "day_of_week" INTEGER,
    "day_of_month" INTEGER,
    "hour" INTEGER NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
    "recipients" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_run_at" TIMESTAMP(3),
    "next_run_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_hub_report_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_workflows" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "MarketingWorkflowStatus" NOT NULL DEFAULT 'draft',
    "workflowType" "MarketingWorkflowType" NOT NULL DEFAULT 'campaign',
    "version" INTEGER NOT NULL DEFAULT 2,
    "nodes" JSONB NOT NULL DEFAULT '[]',
    "edges" JSONB NOT NULL DEFAULT '[]',
    "trigger_type" TEXT NOT NULL,
    "trigger_config" JSONB,
    "cron_expression" TEXT,
    "timezone" TEXT DEFAULT 'Africa/Johannesburg',
    "next_run_at" TIMESTAMP(3),
    "source_insight_id" TEXT,
    "source_promotion_id" TEXT,
    "audience_type" TEXT,
    "audience_config" JSONB,
    "estimated_reach" INTEGER,
    "primary_entity" TEXT,
    "entity_id" TEXT,
    "context_variables" JSONB,
    "primary_goal" TEXT,
    "target_value" DECIMAL(10,2),
    "run_count" INTEGER NOT NULL DEFAULT 0,
    "last_run_at" TIMESTAMP(3),
    "last_run_status" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_workflows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_workflow_executions" (
    "id" TEXT NOT NULL,
    "workflow_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "status" "WorkflowExecutionStatus" NOT NULL DEFAULT 'pending',
    "execution_path" TEXT[],
    "current_node_id" TEXT,
    "node_results" JSONB NOT NULL DEFAULT '[]',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "duration_ms" INTEGER,
    "recipient_count" INTEGER,
    "success_count" INTEGER,
    "failure_count" INTEGER,
    "final_output" JSONB,
    "error" TEXT,
    "trigger_data" JSONB,
    "triggered_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_workflow_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_listings" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "variant" TEXT,
    "year" INTEGER NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "mileage" INTEGER,
    "transmission" TEXT,
    "fuel_type" TEXT,
    "body_type" TEXT,
    "color" TEXT,
    "condition" TEXT,
    "seller_type" TEXT NOT NULL,
    "seller_name" TEXT,
    "location" TEXT,
    "listing_date" TIMESTAMP(3),
    "image_url" TEXT,
    "description" TEXT,
    "scraped_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "market_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_market_comparisons" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "vehicle_price" DECIMAL(12,2) NOT NULL,
    "market_average" DECIMAL(12,2) NOT NULL,
    "market_median" DECIMAL(12,2) NOT NULL,
    "market_low" DECIMAL(12,2) NOT NULL,
    "market_high" DECIMAL(12,2) NOT NULL,
    "listings_count" INTEGER NOT NULL,
    "price_deviation" DECIMAL(5,2) NOT NULL,
    "price_position" TEXT NOT NULL,
    "matched_listings" JSONB NOT NULL DEFAULT '[]',
    "ai_analysis" TEXT,
    "ai_recommendation" TEXT,
    "suggested_price" DECIMAL(12,2),
    "ai_confidence" DOUBLE PRECISION,
    "compared_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_until" TIMESTAMP(3) NOT NULL,
    "source_run_id" TEXT,

    CONSTRAINT "vehicle_market_comparisons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fi_providers" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "contact_name" TEXT,
    "contact_email" TEXT,
    "contact_phone" TEXT,
    "website" TEXT,
    "api_endpoint" TEXT,
    "api_config" JSONB NOT NULL DEFAULT '{}',
    "chargeback_window_days" INTEGER NOT NULL DEFAULT 90,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "fi_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fi_product_categories" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "type" "FIProductType" NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "icon" TEXT,
    "color" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "fi_product_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fi_products" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "provider_id" TEXT,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "type" "FIProductType" NOT NULL,
    "pricing_type" "FIPricingType" NOT NULL DEFAULT 'MANUAL',
    "retail_price" DECIMAL(12,2),
    "min_price" DECIMAL(12,2),
    "max_price" DECIMAL(12,2),
    "cost_price" DECIMAL(12,2),
    "rate_table" JSONB NOT NULL DEFAULT '[]',
    "taxable" BOOLEAN NOT NULL DEFAULT true,
    "vat_inclusive" BOOLEAN NOT NULL DEFAULT true,
    "term_months_options" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "coverage_km_options" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "max_vehicle_age" INTEGER,
    "max_vehicle_mileage" INTEGER,
    "new_vehicles_only" BOOLEAN NOT NULL DEFAULT false,
    "used_vehicles_only" BOOLEAN NOT NULL DEFAULT false,
    "eligible_makes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "excluded_makes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "eligibility_rules" JSONB NOT NULL DEFAULT '{}',
    "commissionable" BOOLEAN NOT NULL DEFAULT true,
    "commission_type" TEXT,
    "commission_value" DECIMAL(12,2),
    "commission_rules" JSONB NOT NULL DEFAULT '{}',
    "gl_revenue_account" TEXT,
    "gl_cost_account" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "fi_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fi_product_branch_overrides" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "fi_product_id" TEXT NOT NULL,
    "isActive" BOOLEAN,
    "retail_price" DECIMAL(12,2),
    "min_price" DECIMAL(12,2),
    "max_price" DECIMAL(12,2),
    "cost_price" DECIMAL(12,2),
    "commission_value" DECIMAL(12,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fi_product_branch_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_fi_products" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "deal_id" TEXT NOT NULL,
    "fi_product_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "product_name" TEXT NOT NULL,
    "product_code" TEXT,
    "product_type" "FIProductType" NOT NULL,
    "category_name" TEXT,
    "provider_name" TEXT,
    "sell_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "cost_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gross_profit" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "vat_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "term_months" INTEGER,
    "coverage_km" INTEGER,
    "contract_number" TEXT,
    "policy_number" TEXT,
    "contract_start_date" TIMESTAMP(3),
    "contract_end_date" TIMESTAMP(3),
    "status" "FIProductStatus" NOT NULL DEFAULT 'QUOTED',
    "quoted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sold_at" TIMESTAMP(3),
    "funded_at" TIMESTAMP(3),
    "activated_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "cancel_reason" TEXT,
    "cancelled_by" TEXT,
    "refund_amount" DECIMAL(12,2),
    "refund_date" TIMESTAMP(3),
    "chargeback_at" TIMESTAMP(3),
    "chargeback_amount" DECIMAL(12,2),
    "chargeback_reason" TEXT,
    "claim_count" INTEGER NOT NULL DEFAULT 0,
    "total_claim_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "last_claim_date" TIMESTAMP(3),
    "sold_by_user_id" TEXT NOT NULL,
    "commission_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "commission_status" "FICommissionStatus" NOT NULL DEFAULT 'PENDING',
    "commission_paid_at" TIMESTAMP(3),
    "commission_clawed_at" TIMESTAMP(3),
    "commission_clawed_amount" DECIMAL(12,2),
    "notes" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "deal_fi_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_fi_product_claims" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "deal_fi_product_id" TEXT NOT NULL,
    "claim_number" TEXT,
    "claim_date" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "FIClaimStatus" NOT NULL DEFAULT 'SUBMITTED',
    "resolved_at" TIMESTAMP(3),
    "resolved_by" TEXT,
    "resolution_notes" TEXT,
    "paid_amount" DECIMAL(12,2),
    "paid_at" TIMESTAMP(3),
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "deal_fi_product_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fi_claims" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "deal_fi_product_id" TEXT,
    "contact_id" TEXT,
    "claim_number" TEXT,
    "claim_type" "FIClaimType" NOT NULL,
    "claim_date" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "estimated_amount" DECIMAL(12,2),
    "approved_amount" DECIMAL(12,2),
    "status" "FIClaimStatus" NOT NULL DEFAULT 'DRAFT',
    "currency" TEXT NOT NULL DEFAULT 'ZAR',
    "customer_first_name" TEXT,
    "customer_last_name" TEXT,
    "customer_email" TEXT,
    "customer_phone" TEXT,
    "claim_token" TEXT,
    "submitted_via_public" BOOLEAN NOT NULL DEFAULT false,
    "resolved_at" TIMESTAMP(3),
    "resolved_by" TEXT,
    "resolution_notes" TEXT,
    "paid_amount" DECIMAL(12,2),
    "paid_at" TIMESTAMP(3),
    "paid_by" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "fi_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fi_claim_documents" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "claim_id" TEXT NOT NULL,
    "category" "FIClaimDocumentCategory" NOT NULL,
    "filename" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "thumbnail_key" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "uploaded_by" TEXT,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "fi_claim_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_media_accounts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "platform" "SocialPlatform" NOT NULL,
    "platform_id" TEXT NOT NULL,
    "platform_name" TEXT NOT NULL,
    "access_token" TEXT NOT NULL,
    "token_expiry" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_sync_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_media_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_posts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "platform" "SocialPlatform" NOT NULL,
    "post_type" "SocialPostType" NOT NULL DEFAULT 'text',
    "status" "SocialPostStatus" NOT NULL DEFAULT 'draft',
    "content" TEXT NOT NULL,
    "image_url" TEXT,
    "link_url" TEXT,
    "platform_post_id" TEXT,
    "platform_permalink" TEXT,
    "scheduled_at" TIMESTAMP(3),
    "published_at" TIMESTAMP(3),
    "likes_count" INTEGER NOT NULL DEFAULT 0,
    "comments_count" INTEGER NOT NULL DEFAULT 0,
    "shares_count" INTEGER NOT NULL DEFAULT 0,
    "campaign_id" TEXT,
    "main_campaign_id" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_comments" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "post_id" TEXT,
    "platform" "SocialPlatform" NOT NULL,
    "platform_comment_id" TEXT NOT NULL,
    "platform_post_id" TEXT NOT NULL,
    "parent_comment_id" TEXT,
    "author_id" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sentiment" TEXT,
    "status" "SocialCommentStatus" NOT NULL DEFAULT 'new',
    "responded_at" TIMESTAMP(3),
    "responded_by" TEXT,
    "response_content" TEXT,
    "response_platform_id" TEXT,
    "platform_created_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_comments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "tenants_custom_domain_key" ON "tenants"("custom_domain");

-- CreateIndex
CREATE INDEX "tenants_parent_tenant_id_idx" ON "tenants"("parent_tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_key" ON "refresh_tokens"("token");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "tenant_users_role_id_idx" ON "tenant_users"("role_id");

-- CreateIndex
CREATE INDEX "tenant_users_user_id_idx" ON "tenant_users"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_users_tenant_id_user_id_key" ON "tenant_users"("tenant_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_tenant_id_name_key" ON "roles"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_idx" ON "contacts"("tenant_id");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_owner_id_idx" ON "contacts"("tenant_id", "owner_id");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_company_id_idx" ON "contacts"("tenant_id", "company_id");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_lifecycle_stage_idx" ON "contacts"("tenant_id", "lifecycle_stage");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_created_at_idx" ON "contacts"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_email_consent_idx" ON "contacts"("tenant_id", "email_consent");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_do_not_email_idx" ON "contacts"("tenant_id", "do_not_email");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_email_normalized_idx" ON "contacts"("tenant_id", "email_normalized");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_phone_normalized_idx" ON "contacts"("tenant_id", "phone_normalized");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_mobile_normalized_idx" ON "contacts"("tenant_id", "mobile_normalized");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_total_revenue_idx" ON "contacts"("tenant_id", "total_revenue");

-- CreateIndex
CREATE INDEX "contacts_tenant_id_outstanding_balance_idx" ON "contacts"("tenant_id", "outstanding_balance");

-- CreateIndex
CREATE INDEX "contacts_created_by_idx" ON "contacts"("created_by");

-- CreateIndex
CREATE INDEX "contacts_primary_branch_id_idx" ON "contacts"("primary_branch_id");

-- CreateIndex
CREATE INDEX "contacts_current_vehicle_id_idx" ON "contacts"("current_vehicle_id");

-- CreateIndex
CREATE UNIQUE INDEX "contacts_tenant_id_email_key" ON "contacts"("tenant_id", "email");

-- CreateIndex
CREATE INDEX "contact_groups_tenant_id_idx" ON "contact_groups"("tenant_id");

-- CreateIndex
CREATE INDEX "contact_groups_tenant_id_order_idx" ON "contact_groups"("tenant_id", "order");

-- CreateIndex
CREATE INDEX "contact_groups_tenant_id_type_idx" ON "contact_groups"("tenant_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "contact_groups_tenant_id_name_deleted_at_key" ON "contact_groups"("tenant_id", "name", "deleted_at");

-- CreateIndex
CREATE INDEX "contact_group_members_group_id_idx" ON "contact_group_members"("group_id");

-- CreateIndex
CREATE INDEX "contact_group_members_contact_id_idx" ON "contact_group_members"("contact_id");

-- CreateIndex
CREATE UNIQUE INDEX "contact_group_members_group_id_contact_id_key" ON "contact_group_members"("group_id", "contact_id");

-- CreateIndex
CREATE INDEX "companies_tenant_id_idx" ON "companies"("tenant_id");

-- CreateIndex
CREATE INDEX "companies_tenant_id_owner_id_idx" ON "companies"("tenant_id", "owner_id");

-- CreateIndex
CREATE INDEX "companies_tenant_id_industry_idx" ON "companies"("tenant_id", "industry");

-- CreateIndex
CREATE INDEX "companies_tenant_id_created_at_idx" ON "companies"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "companies_created_by_idx" ON "companies"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "companies_tenant_id_domain_key" ON "companies"("tenant_id", "domain");

-- CreateIndex
CREATE INDEX "pipelines_tenant_id_idx" ON "pipelines"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "pipelines_tenant_id_name_key" ON "pipelines"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "pipeline_field_definitions_pipeline_id_idx" ON "pipeline_field_definitions"("pipeline_id");

-- CreateIndex
CREATE INDEX "pipeline_field_definitions_created_by_idx" ON "pipeline_field_definitions"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "pipeline_field_definitions_pipeline_id_field_key_key" ON "pipeline_field_definitions"("pipeline_id", "field_key");

-- CreateIndex
CREATE INDEX "pipeline_stages_pipeline_id_idx" ON "pipeline_stages"("pipeline_id");

-- CreateIndex
CREATE UNIQUE INDEX "pipeline_stages_pipeline_id_name_key" ON "pipeline_stages"("pipeline_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "pipeline_stages_pipeline_id_order_key" ON "pipeline_stages"("pipeline_id", "order");

-- CreateIndex
CREATE INDEX "deals_tenant_id_idx" ON "deals"("tenant_id");

-- CreateIndex
CREATE INDEX "deals_tenant_id_pipeline_id_idx" ON "deals"("tenant_id", "pipeline_id");

-- CreateIndex
CREATE INDEX "deals_tenant_id_stage_id_idx" ON "deals"("tenant_id", "stage_id");

-- CreateIndex
CREATE INDEX "deals_tenant_id_owner_id_idx" ON "deals"("tenant_id", "owner_id");

-- CreateIndex
CREATE INDEX "deals_tenant_id_is_won_idx" ON "deals"("tenant_id", "is_won");

-- CreateIndex
CREATE INDEX "deals_tenant_id_expected_close_date_idx" ON "deals"("tenant_id", "expected_close_date");

-- CreateIndex
CREATE INDEX "deals_tenant_id_created_at_idx" ON "deals"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "deals_contact_id_idx" ON "deals"("contact_id");

-- CreateIndex
CREATE INDEX "deals_company_id_idx" ON "deals"("company_id");

-- CreateIndex
CREATE INDEX "deals_created_by_idx" ON "deals"("created_by");

-- CreateIndex
CREATE INDEX "deals_product_id_idx" ON "deals"("product_id");

-- CreateIndex
CREATE INDEX "deals_vehicle_id_idx" ON "deals"("vehicle_id");

-- CreateIndex
CREATE INDEX "deals_branch_id_idx" ON "deals"("branch_id");

-- CreateIndex
CREATE INDEX "deals_stage_id_stage_order_idx" ON "deals"("stage_id", "stage_order");

-- CreateIndex
CREATE INDEX "deal_contacts_deal_id_idx" ON "deal_contacts"("deal_id");

-- CreateIndex
CREATE INDEX "deal_contacts_contact_id_idx" ON "deal_contacts"("contact_id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_contacts_deal_id_contact_id_key" ON "deal_contacts"("deal_id", "contact_id");

-- CreateIndex
CREATE INDEX "deal_assignees_deal_id_idx" ON "deal_assignees"("deal_id");

-- CreateIndex
CREATE INDEX "deal_assignees_user_id_idx" ON "deal_assignees"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_assignees_deal_id_user_id_key" ON "deal_assignees"("deal_id", "user_id");

-- CreateIndex
CREATE INDEX "deal_stage_history_deal_id_idx" ON "deal_stage_history"("deal_id");

-- CreateIndex
CREATE INDEX "activities_tenant_id_idx" ON "activities"("tenant_id");

-- CreateIndex
CREATE INDEX "activities_tenant_id_type_idx" ON "activities"("tenant_id", "type");

-- CreateIndex
CREATE INDEX "activities_tenant_id_contact_id_idx" ON "activities"("tenant_id", "contact_id");

-- CreateIndex
CREATE INDEX "activities_tenant_id_company_id_idx" ON "activities"("tenant_id", "company_id");

-- CreateIndex
CREATE INDEX "activities_tenant_id_deal_id_idx" ON "activities"("tenant_id", "deal_id");

-- CreateIndex
CREATE INDEX "activities_tenant_id_owner_id_idx" ON "activities"("tenant_id", "owner_id");

-- CreateIndex
CREATE INDEX "activities_tenant_id_assigned_to_id_idx" ON "activities"("tenant_id", "assigned_to_id");

-- CreateIndex
CREATE INDEX "activities_tenant_id_due_date_idx" ON "activities"("tenant_id", "due_date");

-- CreateIndex
CREATE INDEX "activities_tenant_id_quote_id_idx" ON "activities"("tenant_id", "quote_id");

-- CreateIndex
CREATE INDEX "activities_tenant_id_invoice_id_idx" ON "activities"("tenant_id", "invoice_id");

-- CreateIndex
CREATE INDEX "activities_tenant_id_conversation_id_idx" ON "activities"("tenant_id", "conversation_id");

-- CreateIndex
CREATE INDEX "activities_tenant_id_recurrence_parent_id_idx" ON "activities"("tenant_id", "recurrence_parent_id");

-- CreateIndex
CREATE INDEX "products_tenant_id_idx" ON "products"("tenant_id");

-- CreateIndex
CREATE INDEX "products_tenant_id_category_idx" ON "products"("tenant_id", "category");

-- CreateIndex
CREATE INDEX "products_tenant_id_is_active_idx" ON "products"("tenant_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "products_tenant_id_sku_key" ON "products"("tenant_id", "sku");

-- CreateIndex
CREATE INDEX "product_variables_product_id_idx" ON "product_variables"("product_id");

-- CreateIndex
CREATE INDEX "product_variables_product_id_display_order_idx" ON "product_variables"("product_id", "display_order");

-- CreateIndex
CREATE UNIQUE INDEX "product_variables_product_id_name_key" ON "product_variables"("product_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_public_token_key" ON "quotes"("public_token");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_conversation_id_key" ON "quotes"("conversation_id");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_invoice_id_key" ON "quotes"("invoice_id");

-- CreateIndex
CREATE INDEX "quotes_tenant_id_idx" ON "quotes"("tenant_id");

-- CreateIndex
CREATE INDEX "quotes_tenant_id_status_idx" ON "quotes"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "quotes_tenant_id_deal_id_idx" ON "quotes"("tenant_id", "deal_id");

-- CreateIndex
CREATE INDEX "quotes_conversation_id_idx" ON "quotes"("conversation_id");

-- CreateIndex
CREATE INDEX "quotes_company_id_idx" ON "quotes"("company_id");

-- CreateIndex
CREATE INDEX "quotes_contact_id_idx" ON "quotes"("contact_id");

-- CreateIndex
CREATE INDEX "quotes_template_id_idx" ON "quotes"("template_id");

-- CreateIndex
CREATE INDEX "quotes_vehicle_id_idx" ON "quotes"("vehicle_id");

-- CreateIndex
CREATE INDEX "quotes_branch_id_idx" ON "quotes"("branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_tenant_id_quote_number_key" ON "quotes"("tenant_id", "quote_number");

-- CreateIndex
CREATE UNIQUE INDEX "quote_recipients_token_key" ON "quote_recipients"("token");

-- CreateIndex
CREATE INDEX "quote_recipients_quote_id_idx" ON "quote_recipients"("quote_id");

-- CreateIndex
CREATE INDEX "quote_recipients_token_idx" ON "quote_recipients"("token");

-- CreateIndex
CREATE INDEX "quote_recipients_quote_id_type_idx" ON "quote_recipients"("quote_id", "type");

-- CreateIndex
CREATE INDEX "quote_line_items_quote_id_idx" ON "quote_line_items"("quote_id");

-- CreateIndex
CREATE INDEX "quote_line_items_product_id_idx" ON "quote_line_items"("product_id");

-- CreateIndex
CREATE INDEX "quote_line_items_part_id_idx" ON "quote_line_items"("part_id");

-- CreateIndex
CREATE INDEX "quote_line_items_source_branch_id_idx" ON "quote_line_items"("source_branch_id");

-- CreateIndex
CREATE INDEX "quote_comments_quote_id_idx" ON "quote_comments"("quote_id");

-- CreateIndex
CREATE INDEX "quote_comments_created_at_idx" ON "quote_comments"("created_at");

-- CreateIndex
CREATE INDEX "quote_templates_tenant_id_idx" ON "quote_templates"("tenant_id");

-- CreateIndex
CREATE INDEX "quote_templates_tenant_id_is_default_idx" ON "quote_templates"("tenant_id", "is_default");

-- CreateIndex
CREATE INDEX "quote_templates_created_by_idx" ON "quote_templates"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "quote_templates_tenant_id_name_key" ON "quote_templates"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "meeting_types_tenant_id_idx" ON "meeting_types"("tenant_id");

-- CreateIndex
CREATE INDEX "meeting_types_tenant_id_user_id_idx" ON "meeting_types"("tenant_id", "user_id");

-- CreateIndex
CREATE INDEX "meeting_types_tenant_id_booking_mode_idx" ON "meeting_types"("tenant_id", "booking_mode");

-- CreateIndex
CREATE INDEX "meeting_types_product_id_idx" ON "meeting_types"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "meeting_types_tenant_id_user_id_slug_key" ON "meeting_types"("tenant_id", "user_id", "slug");

-- CreateIndex
CREATE INDEX "user_availability_tenant_id_idx" ON "user_availability"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_availability_tenant_id_user_id_key" ON "user_availability"("tenant_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_cancel_token_key" ON "bookings"("cancel_token");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_reschedule_token_key" ON "bookings"("reschedule_token");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_quote_id_key" ON "bookings"("quote_id");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_invoice_id_key" ON "bookings"("invoice_id");

-- CreateIndex
CREATE INDEX "bookings_tenant_id_idx" ON "bookings"("tenant_id");

-- CreateIndex
CREATE INDEX "bookings_contact_id_idx" ON "bookings"("contact_id");

-- CreateIndex
CREATE INDEX "bookings_company_id_idx" ON "bookings"("company_id");

-- CreateIndex
CREATE INDEX "bookings_deal_id_idx" ON "bookings"("deal_id");

-- CreateIndex
CREATE INDEX "bookings_tenant_id_host_user_id_idx" ON "bookings"("tenant_id", "host_user_id");

-- CreateIndex
CREATE INDEX "bookings_tenant_id_meeting_type_id_idx" ON "bookings"("tenant_id", "meeting_type_id");

-- CreateIndex
CREATE INDEX "bookings_tenant_id_status_idx" ON "bookings"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "bookings_tenant_id_start_time_idx" ON "bookings"("tenant_id", "start_time");

-- CreateIndex
CREATE INDEX "bookings_tenant_id_booking_mode_idx" ON "bookings"("tenant_id", "booking_mode");

-- CreateIndex
CREATE INDEX "bookings_tenant_id_payment_status_idx" ON "bookings"("tenant_id", "payment_status");

-- CreateIndex
CREATE INDEX "bookings_guest_email_idx" ON "bookings"("guest_email");

-- CreateIndex
CREATE INDEX "bookings_cancel_token_idx" ON "bookings"("cancel_token");

-- CreateIndex
CREATE INDEX "bookings_reschedule_token_idx" ON "bookings"("reschedule_token");

-- CreateIndex
CREATE INDEX "calendar_connections_tenant_id_idx" ON "calendar_connections"("tenant_id");

-- CreateIndex
CREATE INDEX "calendar_connections_user_id_idx" ON "calendar_connections"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_connections_user_id_provider_key" ON "calendar_connections"("user_id", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "zoom_connections_user_id_key" ON "zoom_connections"("user_id");

-- CreateIndex
CREATE INDEX "zoom_connections_tenant_id_idx" ON "zoom_connections"("tenant_id");

-- CreateIndex
CREATE INDEX "conversations_tenant_id_idx" ON "conversations"("tenant_id");

-- CreateIndex
CREATE INDEX "conversations_tenant_id_status_idx" ON "conversations"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "conversations_tenant_id_contact_id_idx" ON "conversations"("tenant_id", "contact_id");

-- CreateIndex
CREATE INDEX "conversations_tenant_id_assigned_to_idx" ON "conversations"("tenant_id", "assigned_to");

-- CreateIndex
CREATE INDEX "conversations_tenant_id_branch_id_idx" ON "conversations"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "conversations_tenant_id_department_id_idx" ON "conversations"("tenant_id", "department_id");

-- CreateIndex
CREATE INDEX "conversations_email_thread_id_idx" ON "conversations"("email_thread_id");

-- CreateIndex
CREATE INDEX "conversations_external_conversation_id_idx" ON "conversations"("external_conversation_id");

-- CreateIndex
CREATE INDEX "conversations_sender_email_idx" ON "conversations"("sender_email");

-- CreateIndex
CREATE INDEX "conversations_sender_phone_idx" ON "conversations"("sender_phone");

-- CreateIndex
CREATE INDEX "conversations_email_connection_id_idx" ON "conversations"("email_connection_id");

-- CreateIndex
CREATE INDEX "conversations_chatwoot_connection_id_idx" ON "conversations"("chatwoot_connection_id");

-- CreateIndex
CREATE UNIQUE INDEX "conversations_tenant_id_external_provider_external_conversa_key" ON "conversations"("tenant_id", "external_provider", "external_conversation_id");

-- CreateIndex
CREATE INDEX "inbox_folders_tenant_id_idx" ON "inbox_folders"("tenant_id");

-- CreateIndex
CREATE INDEX "inbox_folders_tenant_id_order_idx" ON "inbox_folders"("tenant_id", "order");

-- CreateIndex
CREATE INDEX "inbox_folders_contact_group_id_idx" ON "inbox_folders"("contact_group_id");

-- CreateIndex
CREATE UNIQUE INDEX "inbox_folders_tenant_id_name_deleted_at_key" ON "inbox_folders"("tenant_id", "name", "deleted_at");

-- CreateIndex
CREATE INDEX "conversation_folders_folder_id_idx" ON "conversation_folders"("folder_id");

-- CreateIndex
CREATE INDEX "conversation_folders_conversation_id_idx" ON "conversation_folders"("conversation_id");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_folders_folder_id_conversation_id_key" ON "conversation_folders"("folder_id", "conversation_id");

-- CreateIndex
CREATE INDEX "inbox_tags_tenant_id_idx" ON "inbox_tags"("tenant_id");

-- CreateIndex
CREATE INDEX "inbox_tags_tenant_id_order_idx" ON "inbox_tags"("tenant_id", "order");

-- CreateIndex
CREATE UNIQUE INDEX "inbox_tags_tenant_id_name_deleted_at_key" ON "inbox_tags"("tenant_id", "name", "deleted_at");

-- CreateIndex
CREATE INDEX "conversation_tags_tag_id_idx" ON "conversation_tags"("tag_id");

-- CreateIndex
CREATE INDEX "conversation_tags_conversation_id_idx" ON "conversation_tags"("conversation_id");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_tags_tag_id_conversation_id_key" ON "conversation_tags"("tag_id", "conversation_id");

-- CreateIndex
CREATE INDEX "messages_conversation_id_idx" ON "messages"("conversation_id");

-- CreateIndex
CREATE INDEX "messages_email_message_id_idx" ON "messages"("email_message_id");

-- CreateIndex
CREATE INDEX "messages_external_message_id_idx" ON "messages"("external_message_id");

-- CreateIndex
CREATE INDEX "messages_sent_by_idx" ON "messages"("sent_by");

-- CreateIndex
CREATE INDEX "messages_conversation_id_created_at_idx" ON "messages"("conversation_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "scheduled_messages_message_id_key" ON "scheduled_messages"("message_id");

-- CreateIndex
CREATE INDEX "scheduled_messages_tenant_id_idx" ON "scheduled_messages"("tenant_id");

-- CreateIndex
CREATE INDEX "scheduled_messages_conversation_id_idx" ON "scheduled_messages"("conversation_id");

-- CreateIndex
CREATE INDEX "scheduled_messages_status_scheduled_for_idx" ON "scheduled_messages"("status", "scheduled_for");

-- CreateIndex
CREATE INDEX "scheduled_messages_created_by_idx" ON "scheduled_messages"("created_by");

-- CreateIndex
CREATE INDEX "sequences_tenant_id_idx" ON "sequences"("tenant_id");

-- CreateIndex
CREATE INDEX "sequences_tenant_id_status_idx" ON "sequences"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "custom_tables_tenant_id_idx" ON "custom_tables"("tenant_id");

-- CreateIndex
CREATE INDEX "custom_tables_tenant_id_deleted_at_idx" ON "custom_tables"("tenant_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "custom_tables_tenant_id_slug_key" ON "custom_tables"("tenant_id", "slug");

-- CreateIndex
CREATE INDEX "custom_fields_table_id_idx" ON "custom_fields"("table_id");

-- CreateIndex
CREATE UNIQUE INDEX "custom_fields_table_id_slug_key" ON "custom_fields"("table_id", "slug");

-- CreateIndex
CREATE INDEX "custom_records_table_id_idx" ON "custom_records"("table_id");

-- CreateIndex
CREATE INDEX "custom_records_tenant_id_idx" ON "custom_records"("tenant_id");

-- CreateIndex
CREATE INDEX "custom_records_table_id_created_at_idx" ON "custom_records"("table_id", "created_at");

-- CreateIndex
CREATE INDEX "custom_records_table_id_deleted_at_idx" ON "custom_records"("table_id", "deleted_at");

-- CreateIndex
CREATE INDEX "custom_records_tenant_id_deleted_at_idx" ON "custom_records"("tenant_id", "deleted_at");

-- CreateIndex
CREATE INDEX "custom_views_table_id_idx" ON "custom_views"("table_id");

-- CreateIndex
CREATE INDEX "sequence_steps_sequence_id_idx" ON "sequence_steps"("sequence_id");

-- CreateIndex
CREATE INDEX "sequence_enrollments_sequence_id_idx" ON "sequence_enrollments"("sequence_id");

-- CreateIndex
CREATE INDEX "sequence_enrollments_contact_id_idx" ON "sequence_enrollments"("contact_id");

-- CreateIndex
CREATE UNIQUE INDEX "sequence_enrollments_sequence_id_contact_id_key" ON "sequence_enrollments"("sequence_id", "contact_id");

-- CreateIndex
CREATE INDEX "sequence_emails_sequence_id_idx" ON "sequence_emails"("sequence_id");

-- CreateIndex
CREATE INDEX "sequence_emails_enrollment_id_idx" ON "sequence_emails"("enrollment_id");

-- CreateIndex
CREATE INDEX "sequence_emails_contact_id_idx" ON "sequence_emails"("contact_id");

-- CreateIndex
CREATE INDEX "sequence_emails_message_id_idx" ON "sequence_emails"("message_id");

-- CreateIndex
CREATE INDEX "sequence_emails_thread_id_idx" ON "sequence_emails"("thread_id");

-- CreateIndex
CREATE INDEX "sequence_emails_tenant_id_status_idx" ON "sequence_emails"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "sequence_emails_tenant_id_sent_at_idx" ON "sequence_emails"("tenant_id", "sent_at");

-- CreateIndex
CREATE INDEX "sequence_emails_step_id_idx" ON "sequence_emails"("step_id");

-- CreateIndex
CREATE INDEX "email_connections_tenant_id_status_idx" ON "email_connections"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "email_connections_tenant_id_is_default_idx" ON "email_connections"("tenant_id", "is_default");

-- CreateIndex
CREATE INDEX "email_connections_tenant_id_scope_idx" ON "email_connections"("tenant_id", "scope");

-- CreateIndex
CREATE INDEX "email_connections_tenant_id_branch_id_idx" ON "email_connections"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "email_connections_tenant_id_department_id_idx" ON "email_connections"("tenant_id", "department_id");

-- CreateIndex
CREATE INDEX "email_connections_user_id_idx" ON "email_connections"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "email_connections_tenant_id_email_address_key" ON "email_connections"("tenant_id", "email_address");

-- CreateIndex
CREATE INDEX "email_logs_tenant_id_created_at_idx" ON "email_logs"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "email_logs_tenant_id_status_idx" ON "email_logs"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "email_logs_connection_id_idx" ON "email_logs"("connection_id");

-- CreateIndex
CREATE INDEX "email_logs_message_id_idx" ON "email_logs"("message_id");

-- CreateIndex
CREATE INDEX "email_logs_conversation_id_idx" ON "email_logs"("conversation_id");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_states_state_key" ON "oauth_states"("state");

-- CreateIndex
CREATE INDEX "oauth_states_state_idx" ON "oauth_states"("state");

-- CreateIndex
CREATE INDEX "oauth_states_expires_at_idx" ON "oauth_states"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "chatwoot_connections_tenant_id_key" ON "chatwoot_connections"("tenant_id");

-- CreateIndex
CREATE INDEX "chatwoot_connections_tenant_id_status_idx" ON "chatwoot_connections"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "chatwoot_connections_tenant_id_account_id_key" ON "chatwoot_connections"("tenant_id", "account_id");

-- CreateIndex
CREATE INDEX "chatwoot_inboxes_connection_id_idx" ON "chatwoot_inboxes"("connection_id");

-- CreateIndex
CREATE INDEX "chatwoot_inboxes_connection_id_scope_idx" ON "chatwoot_inboxes"("connection_id", "scope");

-- CreateIndex
CREATE INDEX "chatwoot_inboxes_branch_id_idx" ON "chatwoot_inboxes"("branch_id");

-- CreateIndex
CREATE INDEX "chatwoot_inboxes_department_id_idx" ON "chatwoot_inboxes"("department_id");

-- CreateIndex
CREATE UNIQUE INDEX "chatwoot_inboxes_connection_id_external_inbox_id_key" ON "chatwoot_inboxes"("connection_id", "external_inbox_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_idx" ON "notifications"("user_id", "is_read");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "notifications_tenant_id_user_id_idx" ON "notifications"("tenant_id", "user_id");

-- CreateIndex
CREATE INDEX "pending_messages_user_id_delivered_at_idx" ON "pending_messages"("user_id", "delivered_at");

-- CreateIndex
CREATE INDEX "pending_messages_user_id_created_at_idx" ON "pending_messages"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "pending_messages_expires_at_idx" ON "pending_messages"("expires_at");

-- CreateIndex
CREATE INDEX "pending_messages_tenant_id_idx" ON "pending_messages"("tenant_id");

-- CreateIndex
CREATE INDEX "suppression_list_tenant_id_idx" ON "suppression_list"("tenant_id");

-- CreateIndex
CREATE INDEX "suppression_list_email_idx" ON "suppression_list"("email");

-- CreateIndex
CREATE UNIQUE INDEX "suppression_list_tenant_id_email_key" ON "suppression_list"("tenant_id", "email");

-- CreateIndex
CREATE INDEX "consent_logs_tenant_id_contact_id_idx" ON "consent_logs"("tenant_id", "contact_id");

-- CreateIndex
CREATE INDEX "consent_logs_contact_id_idx" ON "consent_logs"("contact_id");

-- CreateIndex
CREATE INDEX "data_subject_requests_tenant_id_idx" ON "data_subject_requests"("tenant_id");

-- CreateIndex
CREATE INDEX "data_subject_requests_tenant_id_status_idx" ON "data_subject_requests"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "data_subject_requests_tenant_id_request_type_idx" ON "data_subject_requests"("tenant_id", "request_type");

-- CreateIndex
CREATE INDEX "data_subject_requests_tenant_id_due_at_idx" ON "data_subject_requests"("tenant_id", "due_at");

-- CreateIndex
CREATE INDEX "data_subject_requests_contact_id_idx" ON "data_subject_requests"("contact_id");

-- CreateIndex
CREATE INDEX "data_subject_requests_assigned_to_idx" ON "data_subject_requests"("assigned_to");

-- CreateIndex
CREATE INDEX "data_subject_request_logs_request_id_idx" ON "data_subject_request_logs"("request_id");

-- CreateIndex
CREATE INDEX "data_subject_request_logs_performed_by_idx" ON "data_subject_request_logs"("performed_by");

-- CreateIndex
CREATE INDEX "compliance_action_logs_tenant_id_idx" ON "compliance_action_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "compliance_action_logs_tenant_id_action_type_idx" ON "compliance_action_logs"("tenant_id", "action_type");

-- CreateIndex
CREATE INDEX "compliance_action_logs_tenant_id_entity_type_entity_id_idx" ON "compliance_action_logs"("tenant_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "compliance_action_logs_performed_by_idx" ON "compliance_action_logs"("performed_by");

-- CreateIndex
CREATE INDEX "compliance_action_logs_performed_at_idx" ON "compliance_action_logs"("performed_at");

-- CreateIndex
CREATE INDEX "crm_custom_field_definitions_tenant_id_entity_type_idx" ON "crm_custom_field_definitions"("tenant_id", "entity_type");

-- CreateIndex
CREATE INDEX "crm_custom_field_definitions_created_by_idx" ON "crm_custom_field_definitions"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "crm_custom_field_definitions_tenant_id_entity_type_field_ke_key" ON "crm_custom_field_definitions"("tenant_id", "entity_type", "field_key");

-- CreateIndex
CREATE INDEX "group_automations_tenant_id_group_id_idx" ON "group_automations"("tenant_id", "group_id");

-- CreateIndex
CREATE INDEX "group_automations_tenant_id_is_active_idx" ON "group_automations"("tenant_id", "is_active");

-- CreateIndex
CREATE INDEX "automation_executions_automation_id_idx" ON "automation_executions"("automation_id");

-- CreateIndex
CREATE INDEX "automation_executions_automation_id_status_idx" ON "automation_executions"("automation_id", "status");

-- CreateIndex
CREATE INDEX "automation_executions_contact_id_idx" ON "automation_executions"("contact_id");

-- CreateIndex
CREATE INDEX "automation_executions_executed_at_idx" ON "automation_executions"("executed_at");

-- CreateIndex
CREATE INDEX "smart_group_membership_cache_group_id_idx" ON "smart_group_membership_cache"("group_id");

-- CreateIndex
CREATE INDEX "smart_group_membership_cache_contact_id_idx" ON "smart_group_membership_cache"("contact_id");

-- CreateIndex
CREATE UNIQUE INDEX "smart_group_membership_cache_group_id_contact_id_key" ON "smart_group_membership_cache"("group_id", "contact_id");

-- CreateIndex
CREATE INDEX "promotions_tenant_id_idx" ON "promotions"("tenant_id");

-- CreateIndex
CREATE INDEX "promotions_tenant_id_is_active_idx" ON "promotions"("tenant_id", "is_active");

-- CreateIndex
CREATE INDEX "promotions_code_idx" ON "promotions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "promotions_tenant_id_code_key" ON "promotions"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "promotion_usages_promotion_id_idx" ON "promotion_usages"("promotion_id");

-- CreateIndex
CREATE INDEX "promotion_usages_tenant_id_contact_id_idx" ON "promotion_usages"("tenant_id", "contact_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_billing_settings_tenant_id_key" ON "tenant_billing_settings"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_quote_id_key" ON "invoices"("quote_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_booking_id_key" ON "invoices"("booking_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_public_token_key" ON "invoices"("public_token");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_conversation_id_key" ON "invoices"("conversation_id");

-- CreateIndex
CREATE INDEX "invoices_tenant_id_idx" ON "invoices"("tenant_id");

-- CreateIndex
CREATE INDEX "invoices_tenant_id_status_idx" ON "invoices"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "invoices_tenant_id_due_date_idx" ON "invoices"("tenant_id", "due_date");

-- CreateIndex
CREATE INDEX "invoices_tenant_id_contact_id_idx" ON "invoices"("tenant_id", "contact_id");

-- CreateIndex
CREATE INDEX "invoices_tenant_id_company_id_idx" ON "invoices"("tenant_id", "company_id");

-- CreateIndex
CREATE INDEX "invoices_deal_id_idx" ON "invoices"("deal_id");

-- CreateIndex
CREATE INDEX "invoices_promotion_id_idx" ON "invoices"("promotion_id");

-- CreateIndex
CREATE INDEX "invoices_template_id_idx" ON "invoices"("template_id");

-- CreateIndex
CREATE INDEX "invoices_vehicle_id_idx" ON "invoices"("vehicle_id");

-- CreateIndex
CREATE INDEX "invoices_branch_id_idx" ON "invoices"("branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_tenant_id_invoice_number_key" ON "invoices"("tenant_id", "invoice_number");

-- CreateIndex
CREATE INDEX "invoice_line_items_invoice_id_idx" ON "invoice_line_items"("invoice_id");

-- CreateIndex
CREATE INDEX "invoice_line_items_product_id_idx" ON "invoice_line_items"("product_id");

-- CreateIndex
CREATE INDEX "invoice_line_items_source_branch_id_idx" ON "invoice_line_items"("source_branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_recipients_token_key" ON "invoice_recipients"("token");

-- CreateIndex
CREATE INDEX "invoice_recipients_invoice_id_idx" ON "invoice_recipients"("invoice_id");

-- CreateIndex
CREATE INDEX "invoice_recipients_token_idx" ON "invoice_recipients"("token");

-- CreateIndex
CREATE INDEX "payment_transactions_tenant_id_idx" ON "payment_transactions"("tenant_id");

-- CreateIndex
CREATE INDEX "payment_transactions_invoice_id_idx" ON "payment_transactions"("invoice_id");

-- CreateIndex
CREATE INDEX "payment_transactions_booking_id_idx" ON "payment_transactions"("booking_id");

-- CreateIndex
CREATE INDEX "payment_transactions_external_id_idx" ON "payment_transactions"("external_id");

-- CreateIndex
CREATE INDEX "team_channels_tenant_id_idx" ON "team_channels"("tenant_id");

-- CreateIndex
CREATE INDEX "team_channels_tenant_id_channel_type_idx" ON "team_channels"("tenant_id", "channel_type");

-- CreateIndex
CREATE INDEX "team_channels_owner_id_idx" ON "team_channels"("owner_id");

-- CreateIndex
CREATE INDEX "team_channels_branch_id_idx" ON "team_channels"("branch_id");

-- CreateIndex
CREATE INDEX "team_channels_branch_id_channel_type_idx" ON "team_channels"("branch_id", "channel_type");

-- CreateIndex
CREATE UNIQUE INDEX "team_channels_tenant_id_name_key" ON "team_channels"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "team_channel_members_channel_id_idx" ON "team_channel_members"("channel_id");

-- CreateIndex
CREATE INDEX "team_channel_members_user_id_idx" ON "team_channel_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "team_channel_members_channel_id_user_id_key" ON "team_channel_members"("channel_id", "user_id");

-- CreateIndex
CREATE INDEX "team_channel_messages_channel_id_created_at_idx" ON "team_channel_messages"("channel_id", "created_at");

-- CreateIndex
CREATE INDEX "team_channel_messages_sender_id_idx" ON "team_channel_messages"("sender_id");

-- CreateIndex
CREATE INDEX "direct_conversations_tenant_id_idx" ON "direct_conversations"("tenant_id");

-- CreateIndex
CREATE INDEX "direct_conversations_created_by_idx" ON "direct_conversations"("created_by");

-- CreateIndex
CREATE INDEX "direct_conversation_participants_conversation_id_idx" ON "direct_conversation_participants"("conversation_id");

-- CreateIndex
CREATE INDEX "direct_conversation_participants_user_id_idx" ON "direct_conversation_participants"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "direct_conversation_participants_conversation_id_user_id_key" ON "direct_conversation_participants"("conversation_id", "user_id");

-- CreateIndex
CREATE INDEX "direct_messages_conversation_id_created_at_idx" ON "direct_messages"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "direct_messages_sender_id_idx" ON "direct_messages"("sender_id");

-- CreateIndex
CREATE INDEX "dynamic_groups_tenant_id_idx" ON "dynamic_groups"("tenant_id");

-- CreateIndex
CREATE INDEX "dynamic_groups_created_by_idx" ON "dynamic_groups"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "dynamic_groups_tenant_id_name_key" ON "dynamic_groups"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "dynamic_group_members_group_id_idx" ON "dynamic_group_members"("group_id");

-- CreateIndex
CREATE INDEX "dynamic_group_members_user_id_idx" ON "dynamic_group_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "dynamic_group_members_group_id_user_id_key" ON "dynamic_group_members"("group_id", "user_id");

-- CreateIndex
CREATE INDEX "dynamic_group_messages_group_id_created_at_idx" ON "dynamic_group_messages"("group_id", "created_at");

-- CreateIndex
CREATE INDEX "dynamic_group_messages_sender_id_idx" ON "dynamic_group_messages"("sender_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_notification_preferences_user_id_key" ON "user_notification_preferences"("user_id");

-- CreateIndex
CREATE INDEX "user_notification_preferences_tenant_id_idx" ON "user_notification_preferences"("tenant_id");

-- CreateIndex
CREATE INDEX "api_keys_tenant_id_idx" ON "api_keys"("tenant_id");

-- CreateIndex
CREATE INDEX "api_keys_key_hash_idx" ON "api_keys"("key_hash");

-- CreateIndex
CREATE UNIQUE INDEX "two_factor_auth_user_id_key" ON "two_factor_auth"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_token_idx" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "login_history_user_id_idx" ON "login_history"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_preferences_user_id_key" ON "user_preferences"("user_id");

-- CreateIndex
CREATE INDEX "export_jobs_tenant_id_idx" ON "export_jobs"("tenant_id");

-- CreateIndex
CREATE INDEX "export_jobs_user_id_idx" ON "export_jobs"("user_id");

-- CreateIndex
CREATE INDEX "export_jobs_status_idx" ON "export_jobs"("status");

-- CreateIndex
CREATE INDEX "branches_tenant_id_idx" ON "branches"("tenant_id");

-- CreateIndex
CREATE INDEX "branches_tenant_id_is_active_idx" ON "branches"("tenant_id", "is_active");

-- CreateIndex
CREATE INDEX "branches_manager_id_idx" ON "branches"("manager_id");

-- CreateIndex
CREATE INDEX "branches_created_by_idx" ON "branches"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "branches_tenant_id_code_key" ON "branches"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "automotive_departments_code_key" ON "automotive_departments"("code");

-- CreateIndex
CREATE UNIQUE INDEX "automotive_positions_code_key" ON "automotive_positions"("code");

-- CreateIndex
CREATE INDEX "automotive_positions_department_id_idx" ON "automotive_positions"("department_id");

-- CreateIndex
CREATE INDEX "automotive_positions_level_idx" ON "automotive_positions"("level");

-- CreateIndex
CREATE INDEX "branch_staff_branch_id_idx" ON "branch_staff"("branch_id");

-- CreateIndex
CREATE INDEX "branch_staff_user_id_idx" ON "branch_staff"("user_id");

-- CreateIndex
CREATE INDEX "branch_staff_user_id_is_primary_idx" ON "branch_staff"("user_id", "is_primary");

-- CreateIndex
CREATE INDEX "branch_staff_user_id_end_date_idx" ON "branch_staff"("user_id", "end_date");

-- CreateIndex
CREATE INDEX "branch_staff_branch_id_end_date_idx" ON "branch_staff"("branch_id", "end_date");

-- CreateIndex
CREATE INDEX "branch_staff_position_id_idx" ON "branch_staff"("position_id");

-- CreateIndex
CREATE INDEX "branch_staff_assigned_by_idx" ON "branch_staff"("assigned_by");

-- CreateIndex
CREATE UNIQUE INDEX "branch_staff_branch_id_user_id_key" ON "branch_staff"("branch_id", "user_id");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_idx" ON "vehicles"("tenant_id");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_branch_id_idx" ON "vehicles"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_status_idx" ON "vehicles"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_make_model_year_idx" ON "vehicles"("tenant_id", "make", "model", "year");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_branch_id_status_idx" ON "vehicles"("tenant_id", "branch_id", "status");

-- CreateIndex
CREATE INDEX "vehicles_branch_id_idx" ON "vehicles"("branch_id");

-- CreateIndex
CREATE INDEX "vehicles_sold_to_contact_id_idx" ON "vehicles"("sold_to_contact_id");

-- CreateIndex
CREATE INDEX "vehicles_created_by_idx" ON "vehicles"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_tenant_id_stock_number_key" ON "vehicles"("tenant_id", "stock_number");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_tenant_id_vin_key" ON "vehicles"("tenant_id", "vin");

-- CreateIndex
CREATE INDEX "vehicle_media_items_vehicle_id_idx" ON "vehicle_media_items"("vehicle_id");

-- CreateIndex
CREATE INDEX "vehicle_media_items_vehicle_id_is_primary_idx" ON "vehicle_media_items"("vehicle_id", "is_primary");

-- CreateIndex
CREATE INDEX "vehicle_media_items_vehicle_id_sort_order_idx" ON "vehicle_media_items"("vehicle_id", "sort_order");

-- CreateIndex
CREATE INDEX "vehicle_media_items_tenant_id_idx" ON "vehicle_media_items"("tenant_id");

-- CreateIndex
CREATE INDEX "vehicle_media_items_uploaded_by_idx" ON "vehicle_media_items"("uploaded_by");

-- CreateIndex
CREATE UNIQUE INDEX "trade_ins_converted_vehicle_id_key" ON "trade_ins"("converted_vehicle_id");

-- CreateIndex
CREATE INDEX "trade_ins_tenant_id_idx" ON "trade_ins"("tenant_id");

-- CreateIndex
CREATE INDEX "trade_ins_tenant_id_branch_id_idx" ON "trade_ins"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "trade_ins_tenant_id_status_idx" ON "trade_ins"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "trade_ins_tenant_id_make_model_year_idx" ON "trade_ins"("tenant_id", "make", "model", "year");

-- CreateIndex
CREATE INDEX "trade_ins_converted_vehicle_id_idx" ON "trade_ins"("converted_vehicle_id");

-- CreateIndex
CREATE UNIQUE INDEX "trade_ins_tenant_id_vin_key" ON "trade_ins"("tenant_id", "vin");

-- CreateIndex
CREATE INDEX "trade_in_contacts_trade_in_id_idx" ON "trade_in_contacts"("trade_in_id");

-- CreateIndex
CREATE INDEX "trade_in_contacts_contact_id_idx" ON "trade_in_contacts"("contact_id");

-- CreateIndex
CREATE UNIQUE INDEX "trade_in_contacts_trade_in_id_contact_id_key" ON "trade_in_contacts"("trade_in_id", "contact_id");

-- CreateIndex
CREATE INDEX "trade_in_media_items_trade_in_id_idx" ON "trade_in_media_items"("trade_in_id");

-- CreateIndex
CREATE INDEX "trade_in_media_items_tenant_id_idx" ON "trade_in_media_items"("tenant_id");

-- CreateIndex
CREATE INDEX "deal_trade_ins_deal_id_idx" ON "deal_trade_ins"("deal_id");

-- CreateIndex
CREATE INDEX "deal_trade_ins_trade_in_id_idx" ON "deal_trade_ins"("trade_in_id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_trade_ins_deal_id_trade_in_id_key" ON "deal_trade_ins"("deal_id", "trade_in_id");

-- CreateIndex
CREATE INDEX "trade_in_activities_trade_in_id_idx" ON "trade_in_activities"("trade_in_id");

-- CreateIndex
CREATE INDEX "trade_in_activities_tenant_id_created_at_idx" ON "trade_in_activities"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "finance_applications_deal_id_idx" ON "finance_applications"("deal_id");

-- CreateIndex
CREATE INDEX "finance_applications_tenant_id_idx" ON "finance_applications"("tenant_id");

-- CreateIndex
CREATE INDEX "finance_applications_tenant_id_status_idx" ON "finance_applications"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "finance_applications_tenant_id_deal_id_idx" ON "finance_applications"("tenant_id", "deal_id");

-- CreateIndex
CREATE INDEX "finance_application_documents_finance_application_id_idx" ON "finance_application_documents"("finance_application_id");

-- CreateIndex
CREATE INDEX "finance_application_documents_tenant_id_idx" ON "finance_application_documents"("tenant_id");

-- CreateIndex
CREATE INDEX "finance_approvals_finance_application_id_idx" ON "finance_approvals"("finance_application_id");

-- CreateIndex
CREATE INDEX "finance_approvals_tenant_id_status_idx" ON "finance_approvals"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "finance_house_configs_tenant_id_provider_key" ON "finance_house_configs"("tenant_id", "provider");

-- CreateIndex
CREATE INDEX "finance_rate_tables_tenant_id_provider_vehicle_type_idx" ON "finance_rate_tables"("tenant_id", "provider", "vehicle_type");

-- CreateIndex
CREATE UNIQUE INDEX "test_drives_cancel_token_key" ON "test_drives"("cancel_token");

-- CreateIndex
CREATE UNIQUE INDEX "test_drives_reschedule_token_key" ON "test_drives"("reschedule_token");

-- CreateIndex
CREATE INDEX "test_drives_tenant_id_idx" ON "test_drives"("tenant_id");

-- CreateIndex
CREATE INDEX "test_drives_branch_id_idx" ON "test_drives"("branch_id");

-- CreateIndex
CREATE INDEX "test_drives_vehicle_id_idx" ON "test_drives"("vehicle_id");

-- CreateIndex
CREATE INDEX "test_drives_contact_id_idx" ON "test_drives"("contact_id");

-- CreateIndex
CREATE INDEX "test_drives_sales_rep_id_idx" ON "test_drives"("sales_rep_id");

-- CreateIndex
CREATE INDEX "test_drives_tenant_id_branch_id_status_idx" ON "test_drives"("tenant_id", "branch_id", "status");

-- CreateIndex
CREATE INDEX "test_drives_tenant_id_start_time_idx" ON "test_drives"("tenant_id", "start_time");

-- CreateIndex
CREATE INDEX "test_drives_license_expiry_idx" ON "test_drives"("license_expiry");

-- CreateIndex
CREATE INDEX "test_drives_tenant_id_marketing_source_idx" ON "test_drives"("tenant_id", "marketing_source");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_quotes_quote_id_key" ON "vehicle_quotes"("quote_id");

-- CreateIndex
CREATE INDEX "vehicle_quotes_quote_id_idx" ON "vehicle_quotes"("quote_id");

-- CreateIndex
CREATE INDEX "vehicle_quotes_tenant_id_idx" ON "vehicle_quotes"("tenant_id");

-- CreateIndex
CREATE INDEX "vehicle_quote_accessories_vehicle_quote_id_idx" ON "vehicle_quote_accessories"("vehicle_quote_id");

-- CreateIndex
CREATE INDEX "accessory_catalog_tenant_id_category_idx" ON "accessory_catalog"("tenant_id", "category");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_automotive_contexts_conversation_id_key" ON "conversation_automotive_contexts"("conversation_id");

-- CreateIndex
CREATE INDEX "conversation_automotive_contexts_tenant_id_inquiry_type_idx" ON "conversation_automotive_contexts"("tenant_id", "inquiry_type");

-- CreateIndex
CREATE INDEX "suppliers_tenant_id_idx" ON "suppliers"("tenant_id");

-- CreateIndex
CREATE INDEX "suppliers_tenant_id_name_idx" ON "suppliers"("tenant_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_tenant_id_code_key" ON "suppliers"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "parts_tenant_id_branch_id_idx" ON "parts"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "parts_brand_idx" ON "parts"("brand");

-- CreateIndex
CREATE INDEX "parts_part_type_idx" ON "parts"("part_type");

-- CreateIndex
CREATE INDEX "parts_bin_location_idx" ON "parts"("bin_location");

-- CreateIndex
CREATE INDEX "parts_status_idx" ON "parts"("status");

-- CreateIndex
CREATE UNIQUE INDEX "parts_tenant_id_part_number_key" ON "parts"("tenant_id", "part_number");

-- CreateIndex
CREATE INDEX "part_transactions_tenant_id_part_id_idx" ON "part_transactions"("tenant_id", "part_id");

-- CreateIndex
CREATE INDEX "part_transactions_transaction_type_idx" ON "part_transactions"("transaction_type");

-- CreateIndex
CREATE INDEX "part_transactions_created_at_idx" ON "part_transactions"("created_at");

-- CreateIndex
CREATE INDEX "purchase_orders_tenant_id_branch_id_idx" ON "purchase_orders"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "purchase_orders_status_idx" ON "purchase_orders"("status");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_tenant_id_po_number_key" ON "purchase_orders"("tenant_id", "po_number");

-- CreateIndex
CREATE INDEX "purchase_order_items_purchase_order_id_idx" ON "purchase_order_items"("purchase_order_id");

-- CreateIndex
CREATE INDEX "purchase_order_items_part_id_idx" ON "purchase_order_items"("part_id");

-- CreateIndex
CREATE INDEX "part_transfers_tenant_id_idx" ON "part_transfers"("tenant_id");

-- CreateIndex
CREATE INDEX "part_transfers_status_idx" ON "part_transfers"("status");

-- CreateIndex
CREATE UNIQUE INDEX "part_transfers_tenant_id_transfer_number_key" ON "part_transfers"("tenant_id", "transfer_number");

-- CreateIndex
CREATE INDEX "part_transfer_items_part_transfer_id_idx" ON "part_transfer_items"("part_transfer_id");

-- CreateIndex
CREATE INDEX "part_transfer_items_part_id_idx" ON "part_transfer_items"("part_id");

-- CreateIndex
CREATE INDEX "part_invoices_tenant_id_branch_id_idx" ON "part_invoices"("tenant_id", "branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "part_invoices_tenant_id_invoice_number_key" ON "part_invoices"("tenant_id", "invoice_number");

-- CreateIndex
CREATE INDEX "part_invoice_items_part_invoice_id_idx" ON "part_invoice_items"("part_invoice_id");

-- CreateIndex
CREATE INDEX "part_invoice_items_part_id_idx" ON "part_invoice_items"("part_id");

-- CreateIndex
CREATE INDEX "stock_counts_tenant_id_branch_id_idx" ON "stock_counts"("tenant_id", "branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_counts_tenant_id_count_number_key" ON "stock_counts"("tenant_id", "count_number");

-- CreateIndex
CREATE INDEX "stock_count_items_stock_count_id_idx" ON "stock_count_items"("stock_count_id");

-- CreateIndex
CREATE INDEX "stock_count_items_part_id_idx" ON "stock_count_items"("part_id");

-- CreateIndex
CREATE INDEX "email_templates_tenant_id_idx" ON "email_templates"("tenant_id");

-- CreateIndex
CREATE INDEX "email_templates_branch_id_idx" ON "email_templates"("branch_id");

-- CreateIndex
CREATE INDEX "email_templates_department_id_idx" ON "email_templates"("department_id");

-- CreateIndex
CREATE INDEX "email_templates_brand_id_idx" ON "email_templates"("brand_id");

-- CreateIndex
CREATE INDEX "campaigns_tenant_id_idx" ON "campaigns"("tenant_id");

-- CreateIndex
CREATE INDEX "campaigns_branch_id_idx" ON "campaigns"("branch_id");

-- CreateIndex
CREATE INDEX "campaigns_department_id_idx" ON "campaigns"("department_id");

-- CreateIndex
CREATE INDEX "campaigns_status_idx" ON "campaigns"("status");

-- CreateIndex
CREATE INDEX "campaigns_scheduled_for_idx" ON "campaigns"("scheduled_for");

-- CreateIndex
CREATE INDEX "campaigns_brand_id_idx" ON "campaigns"("brand_id");

-- CreateIndex
CREATE INDEX "campaign_sends_campaign_id_idx" ON "campaign_sends"("campaign_id");

-- CreateIndex
CREATE INDEX "campaign_sends_contact_id_idx" ON "campaign_sends"("contact_id");

-- CreateIndex
CREATE INDEX "campaign_sends_ses_message_id_idx" ON "campaign_sends"("ses_message_id");

-- CreateIndex
CREATE INDEX "campaign_sends_status_idx" ON "campaign_sends"("status");

-- CreateIndex
CREATE INDEX "campaign_sends_variant_id_idx" ON "campaign_sends"("variant_id");

-- CreateIndex
CREATE INDEX "campaign_opens_campaign_send_id_idx" ON "campaign_opens"("campaign_send_id");

-- CreateIndex
CREATE INDEX "campaign_opens_opened_at_idx" ON "campaign_opens"("opened_at");

-- CreateIndex
CREATE INDEX "campaign_clicks_campaign_send_id_idx" ON "campaign_clicks"("campaign_send_id");

-- CreateIndex
CREATE INDEX "campaign_clicks_clicked_at_idx" ON "campaign_clicks"("clicked_at");

-- CreateIndex
CREATE UNIQUE INDEX "email_suppressions_email_key" ON "email_suppressions"("email");

-- CreateIndex
CREATE INDEX "email_suppressions_tenant_id_idx" ON "email_suppressions"("tenant_id");

-- CreateIndex
CREATE INDEX "email_suppressions_email_idx" ON "email_suppressions"("email");

-- CreateIndex
CREATE INDEX "email_suppressions_reason_idx" ON "email_suppressions"("reason");

-- CreateIndex
CREATE INDEX "brand_identities_tenant_id_idx" ON "brand_identities"("tenant_id");

-- CreateIndex
CREATE INDEX "brand_identities_branch_id_idx" ON "brand_identities"("branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "brand_identities_tenant_id_name_key" ON "brand_identities"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "brand_assets_tenant_id_idx" ON "brand_assets"("tenant_id");

-- CreateIndex
CREATE INDEX "brand_assets_brand_id_idx" ON "brand_assets"("brand_id");

-- CreateIndex
CREATE INDEX "brand_assets_type_idx" ON "brand_assets"("type");

-- CreateIndex
CREATE INDEX "ai_generations_tenant_id_idx" ON "ai_generations"("tenant_id");

-- CreateIndex
CREATE INDEX "ai_generations_type_idx" ON "ai_generations"("type");

-- CreateIndex
CREATE INDEX "ai_generations_status_idx" ON "ai_generations"("status");

-- CreateIndex
CREATE INDEX "ai_generations_created_at_idx" ON "ai_generations"("created_at");

-- CreateIndex
CREATE INDEX "generated_assets_generation_id_idx" ON "generated_assets"("generation_id");

-- CreateIndex
CREATE INDEX "vehicle_spotlights_tenant_id_idx" ON "vehicle_spotlights"("tenant_id");

-- CreateIndex
CREATE INDEX "vehicle_spotlights_vehicle_id_idx" ON "vehicle_spotlights"("vehicle_id");

-- CreateIndex
CREATE INDEX "vehicle_spotlights_status_idx" ON "vehicle_spotlights"("status");

-- CreateIndex
CREATE INDEX "ab_tests_tenant_id_idx" ON "ab_tests"("tenant_id");

-- CreateIndex
CREATE INDEX "ab_tests_campaign_id_idx" ON "ab_tests"("campaign_id");

-- CreateIndex
CREATE INDEX "ab_tests_status_idx" ON "ab_tests"("status");

-- CreateIndex
CREATE INDEX "ab_test_variants_test_id_idx" ON "ab_test_variants"("test_id");

-- CreateIndex
CREATE INDEX "agent_conversations_tenant_id_idx" ON "agent_conversations"("tenant_id");

-- CreateIndex
CREATE INDEX "agent_conversations_user_id_idx" ON "agent_conversations"("user_id");

-- CreateIndex
CREATE INDEX "agent_conversations_context_type_context_id_idx" ON "agent_conversations"("context_type", "context_id");

-- CreateIndex
CREATE INDEX "ai_usage_tenant_id_idx" ON "ai_usage"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_usage_tenant_id_period_start_key" ON "ai_usage"("tenant_id", "period_start");

-- CreateIndex
CREATE INDEX "marketing_hub_insights_tenant_id_branch_id_status_idx" ON "marketing_hub_insights"("tenant_id", "branch_id", "status");

-- CreateIndex
CREATE INDEX "marketing_hub_insights_tenant_id_type_priority_idx" ON "marketing_hub_insights"("tenant_id", "type", "priority");

-- CreateIndex
CREATE INDEX "marketing_hub_insights_tenant_id_target_type_target_id_idx" ON "marketing_hub_insights"("tenant_id", "target_type", "target_id");

-- CreateIndex
CREATE INDEX "marketing_hub_promotional_offers_tenant_id_branch_id_status_idx" ON "marketing_hub_promotional_offers"("tenant_id", "branch_id", "status");

-- CreateIndex
CREATE INDEX "marketing_hub_promotional_offers_tenant_id_type_idx" ON "marketing_hub_promotional_offers"("tenant_id", "type");

-- CreateIndex
CREATE INDEX "marketing_hub_promotional_offers_valid_until_idx" ON "marketing_hub_promotional_offers"("valid_until");

-- CreateIndex
CREATE INDEX "marketing_hub_creatives_tenant_id_branch_id_status_idx" ON "marketing_hub_creatives"("tenant_id", "branch_id", "status");

-- CreateIndex
CREATE INDEX "marketing_hub_creatives_promotional_offer_id_idx" ON "marketing_hub_creatives"("promotional_offer_id");

-- CreateIndex
CREATE INDEX "marketing_hub_creatives_tenant_id_channel_status_idx" ON "marketing_hub_creatives"("tenant_id", "channel", "status");

-- CreateIndex
CREATE INDEX "marketing_hub_campaigns_tenant_id_branch_id_status_idx" ON "marketing_hub_campaigns"("tenant_id", "branch_id", "status");

-- CreateIndex
CREATE INDEX "marketing_hub_campaigns_scheduled_at_idx" ON "marketing_hub_campaigns"("scheduled_at");

-- CreateIndex
CREATE INDEX "marketing_hub_campaigns_promotional_offer_id_idx" ON "marketing_hub_campaigns"("promotional_offer_id");

-- CreateIndex
CREATE INDEX "marketing_hub_campaigns_creative_id_idx" ON "marketing_hub_campaigns"("creative_id");

-- CreateIndex
CREATE INDEX "marketing_hub_campaign_recipients_contact_id_created_at_idx" ON "marketing_hub_campaign_recipients"("contact_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "marketing_hub_campaign_recipients_campaign_id_status_idx" ON "marketing_hub_campaign_recipients"("campaign_id", "status");

-- CreateIndex
CREATE INDEX "marketing_hub_campaign_recipients_campaign_id_variant_id_st_idx" ON "marketing_hub_campaign_recipients"("campaign_id", "variant_id", "status");

-- CreateIndex
CREATE INDEX "marketing_hub_inquiries_tenant_id_branch_id_status_idx" ON "marketing_hub_inquiries"("tenant_id", "branch_id", "status");

-- CreateIndex
CREATE INDEX "marketing_hub_inquiries_tenant_id_source_created_at_idx" ON "marketing_hub_inquiries"("tenant_id", "source", "created_at" DESC);

-- CreateIndex
CREATE INDEX "marketing_hub_inquiries_contact_id_idx" ON "marketing_hub_inquiries"("contact_id");

-- CreateIndex
CREATE INDEX "marketing_hub_inquiries_vehicle_id_idx" ON "marketing_hub_inquiries"("vehicle_id");

-- CreateIndex
CREATE INDEX "marketing_hub_inquiries_tenant_id_branch_id_urgency_created_idx" ON "marketing_hub_inquiries"("tenant_id", "branch_id", "urgency", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "marketing_hub_email_logs_message_id_key" ON "marketing_hub_email_logs"("message_id");

-- CreateIndex
CREATE INDEX "marketing_hub_email_logs_tenant_id_branch_id_status_idx" ON "marketing_hub_email_logs"("tenant_id", "branch_id", "status");

-- CreateIndex
CREATE INDEX "marketing_hub_email_logs_campaign_id_idx" ON "marketing_hub_email_logs"("campaign_id");

-- CreateIndex
CREATE INDEX "marketing_hub_email_logs_message_id_idx" ON "marketing_hub_email_logs"("message_id");

-- CreateIndex
CREATE INDEX "marketing_hub_ai_usage_logs_tenant_id_branch_id_timestamp_idx" ON "marketing_hub_ai_usage_logs"("tenant_id", "branch_id", "timestamp");

-- CreateIndex
CREATE INDEX "marketing_hub_ai_usage_logs_tenant_id_component_timestamp_idx" ON "marketing_hub_ai_usage_logs"("tenant_id", "component", "timestamp");

-- CreateIndex
CREATE INDEX "marketing_hub_audit_logs_tenant_id_branch_id_timestamp_idx" ON "marketing_hub_audit_logs"("tenant_id", "branch_id", "timestamp");

-- CreateIndex
CREATE INDEX "marketing_hub_audit_logs_tenant_id_entity_type_entity_id_idx" ON "marketing_hub_audit_logs"("tenant_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "marketing_hub_audit_logs_tenant_id_action_timestamp_idx" ON "marketing_hub_audit_logs"("tenant_id", "action", "timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "marketing_hub_agent_runs_run_id_key" ON "marketing_hub_agent_runs"("run_id");

-- CreateIndex
CREATE INDEX "marketing_hub_agent_runs_tenant_id_branch_id_created_at_idx" ON "marketing_hub_agent_runs"("tenant_id", "branch_id", "created_at");

-- CreateIndex
CREATE INDEX "marketing_hub_agent_runs_tenant_id_agent_id_created_at_idx" ON "marketing_hub_agent_runs"("tenant_id", "agent_id", "created_at");

-- CreateIndex
CREATE INDEX "marketing_hub_agent_runs_tenant_id_status_idx" ON "marketing_hub_agent_runs"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "marketing_hub_consents_tenant_id_consent_type_granted_idx" ON "marketing_hub_consents"("tenant_id", "consent_type", "granted");

-- CreateIndex
CREATE UNIQUE INDEX "marketing_hub_consents_contact_id_tenant_id_consent_type_key" ON "marketing_hub_consents"("contact_id", "tenant_id", "consent_type");

-- CreateIndex
CREATE UNIQUE INDEX "marketing_hub_configs_tenant_id_branch_id_key" ON "marketing_hub_configs"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "marketing_hub_feedback_events_tenant_id_type_idx" ON "marketing_hub_feedback_events"("tenant_id", "type");

-- CreateIndex
CREATE INDEX "marketing_hub_feedback_events_tenant_id_recorded_at_idx" ON "marketing_hub_feedback_events"("tenant_id", "recorded_at");

-- CreateIndex
CREATE INDEX "marketing_hub_feedback_events_entity_type_entity_id_idx" ON "marketing_hub_feedback_events"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "marketing_hub_reports_tenant_id_template_id_idx" ON "marketing_hub_reports"("tenant_id", "template_id");

-- CreateIndex
CREATE INDEX "marketing_hub_reports_tenant_id_generated_at_idx" ON "marketing_hub_reports"("tenant_id", "generated_at");

-- CreateIndex
CREATE INDEX "marketing_hub_report_schedules_tenant_id_idx" ON "marketing_hub_report_schedules"("tenant_id");

-- CreateIndex
CREATE INDEX "marketing_hub_report_schedules_is_active_next_run_at_idx" ON "marketing_hub_report_schedules"("is_active", "next_run_at");

-- CreateIndex
CREATE INDEX "marketing_workflows_tenant_id_idx" ON "marketing_workflows"("tenant_id");

-- CreateIndex
CREATE INDEX "marketing_workflows_tenant_id_branch_id_idx" ON "marketing_workflows"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "marketing_workflows_status_idx" ON "marketing_workflows"("status");

-- CreateIndex
CREATE INDEX "marketing_workflows_trigger_type_idx" ON "marketing_workflows"("trigger_type");

-- CreateIndex
CREATE INDEX "marketing_workflows_next_run_at_idx" ON "marketing_workflows"("next_run_at");

-- CreateIndex
CREATE INDEX "marketing_workflow_executions_workflow_id_idx" ON "marketing_workflow_executions"("workflow_id");

-- CreateIndex
CREATE INDEX "marketing_workflow_executions_tenant_id_idx" ON "marketing_workflow_executions"("tenant_id");

-- CreateIndex
CREATE INDEX "marketing_workflow_executions_status_idx" ON "marketing_workflow_executions"("status");

-- CreateIndex
CREATE INDEX "marketing_workflow_executions_started_at_idx" ON "marketing_workflow_executions"("started_at");

-- CreateIndex
CREATE INDEX "market_listings_tenant_id_make_model_year_idx" ON "market_listings"("tenant_id", "make", "model", "year");

-- CreateIndex
CREATE INDEX "market_listings_make_model_year_price_idx" ON "market_listings"("make", "model", "year", "price");

-- CreateIndex
CREATE INDEX "market_listings_scraped_at_idx" ON "market_listings"("scraped_at");

-- CreateIndex
CREATE INDEX "market_listings_expires_at_is_active_idx" ON "market_listings"("expires_at", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "market_listings_source_external_id_key" ON "market_listings"("source", "external_id");

-- CreateIndex
CREATE INDEX "vehicle_market_comparisons_tenant_id_vehicle_id_idx" ON "vehicle_market_comparisons"("tenant_id", "vehicle_id");

-- CreateIndex
CREATE INDEX "vehicle_market_comparisons_vehicle_id_compared_at_idx" ON "vehicle_market_comparisons"("vehicle_id", "compared_at");

-- CreateIndex
CREATE INDEX "vehicle_market_comparisons_valid_until_idx" ON "vehicle_market_comparisons"("valid_until");

-- CreateIndex
CREATE INDEX "fi_providers_tenant_id_is_active_idx" ON "fi_providers"("tenant_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "fi_providers_tenant_id_name_key" ON "fi_providers"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "fi_product_categories_tenant_id_is_active_idx" ON "fi_product_categories"("tenant_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "fi_product_categories_tenant_id_name_key" ON "fi_product_categories"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "fi_products_tenant_id_category_id_is_active_idx" ON "fi_products"("tenant_id", "category_id", "is_active");

-- CreateIndex
CREATE INDEX "fi_products_tenant_id_type_is_active_idx" ON "fi_products"("tenant_id", "type", "is_active");

-- CreateIndex
CREATE INDEX "fi_products_tenant_id_provider_id_idx" ON "fi_products"("tenant_id", "provider_id");

-- CreateIndex
CREATE UNIQUE INDEX "fi_products_tenant_id_code_key" ON "fi_products"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "fi_product_branch_overrides_tenant_id_branch_id_fi_product__key" ON "fi_product_branch_overrides"("tenant_id", "branch_id", "fi_product_id");

-- CreateIndex
CREATE INDEX "deal_fi_products_tenant_id_deal_id_idx" ON "deal_fi_products"("tenant_id", "deal_id");

-- CreateIndex
CREATE INDEX "deal_fi_products_tenant_id_fi_product_id_idx" ON "deal_fi_products"("tenant_id", "fi_product_id");

-- CreateIndex
CREATE INDEX "deal_fi_products_tenant_id_branch_id_idx" ON "deal_fi_products"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "deal_fi_products_tenant_id_status_idx" ON "deal_fi_products"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "deal_fi_products_tenant_id_sold_at_idx" ON "deal_fi_products"("tenant_id", "sold_at");

-- CreateIndex
CREATE INDEX "deal_fi_products_tenant_id_product_type_sold_at_idx" ON "deal_fi_products"("tenant_id", "product_type", "sold_at");

-- CreateIndex
CREATE INDEX "deal_fi_products_tenant_id_sold_by_user_id_sold_at_idx" ON "deal_fi_products"("tenant_id", "sold_by_user_id", "sold_at");

-- CreateIndex
CREATE INDEX "deal_fi_products_tenant_id_branch_id_status_sold_at_idx" ON "deal_fi_products"("tenant_id", "branch_id", "status", "sold_at");

-- CreateIndex
CREATE INDEX "deal_fi_products_tenant_id_commission_status_idx" ON "deal_fi_products"("tenant_id", "commission_status");

-- CreateIndex
CREATE INDEX "deal_fi_product_claims_tenant_id_deal_fi_product_id_idx" ON "deal_fi_product_claims"("tenant_id", "deal_fi_product_id");

-- CreateIndex
CREATE INDEX "deal_fi_product_claims_tenant_id_status_idx" ON "deal_fi_product_claims"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "deal_fi_product_claims_tenant_id_claim_date_idx" ON "deal_fi_product_claims"("tenant_id", "claim_date");

-- CreateIndex
CREATE UNIQUE INDEX "fi_claims_claim_number_key" ON "fi_claims"("claim_number");

-- CreateIndex
CREATE UNIQUE INDEX "fi_claims_claim_token_key" ON "fi_claims"("claim_token");

-- CreateIndex
CREATE INDEX "fi_claims_tenant_id_branch_id_idx" ON "fi_claims"("tenant_id", "branch_id");

-- CreateIndex
CREATE INDEX "fi_claims_tenant_id_status_idx" ON "fi_claims"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "fi_claims_tenant_id_claim_type_idx" ON "fi_claims"("tenant_id", "claim_type");

-- CreateIndex
CREATE INDEX "fi_claims_tenant_id_claim_date_idx" ON "fi_claims"("tenant_id", "claim_date");

-- CreateIndex
CREATE INDEX "fi_claims_contact_id_idx" ON "fi_claims"("contact_id");

-- CreateIndex
CREATE INDEX "fi_claims_deal_fi_product_id_idx" ON "fi_claims"("deal_fi_product_id");

-- CreateIndex
CREATE INDEX "fi_claims_claim_token_idx" ON "fi_claims"("claim_token");

-- CreateIndex
CREATE INDEX "fi_claim_documents_tenant_id_claim_id_idx" ON "fi_claim_documents"("tenant_id", "claim_id");

-- CreateIndex
CREATE INDEX "fi_claim_documents_category_idx" ON "fi_claim_documents"("category");

-- CreateIndex
CREATE INDEX "social_media_accounts_tenant_id_idx" ON "social_media_accounts"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "social_media_accounts_tenant_id_platform_platform_id_key" ON "social_media_accounts"("tenant_id", "platform", "platform_id");

-- CreateIndex
CREATE INDEX "social_posts_tenant_id_idx" ON "social_posts"("tenant_id");

-- CreateIndex
CREATE INDEX "social_posts_account_id_idx" ON "social_posts"("account_id");

-- CreateIndex
CREATE INDEX "social_posts_status_idx" ON "social_posts"("status");

-- CreateIndex
CREATE INDEX "social_posts_platform_post_id_idx" ON "social_posts"("platform_post_id");

-- CreateIndex
CREATE INDEX "social_posts_main_campaign_id_idx" ON "social_posts"("main_campaign_id");

-- CreateIndex
CREATE INDEX "social_comments_tenant_id_idx" ON "social_comments"("tenant_id");

-- CreateIndex
CREATE INDEX "social_comments_post_id_idx" ON "social_comments"("post_id");

-- CreateIndex
CREATE INDEX "social_comments_status_idx" ON "social_comments"("status");

-- CreateIndex
CREATE UNIQUE INDEX "social_comments_tenant_id_platform_platform_comment_id_key" ON "social_comments"("tenant_id", "platform", "platform_comment_id");

-- AddForeignKey
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_parent_tenant_id_fkey" FOREIGN KEY ("parent_tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_users" ADD CONSTRAINT "tenant_users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_users" ADD CONSTRAINT "tenant_users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_users" ADD CONSTRAINT "tenant_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_primary_branch_id_fkey" FOREIGN KEY ("primary_branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_current_vehicle_id_fkey" FOREIGN KEY ("current_vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_groups" ADD CONSTRAINT "contact_groups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_group_members" ADD CONSTRAINT "contact_group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "contact_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_group_members" ADD CONSTRAINT "contact_group_members_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipelines" ADD CONSTRAINT "pipelines_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_field_definitions" ADD CONSTRAINT "pipeline_field_definitions_pipeline_id_fkey" FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_field_definitions" ADD CONSTRAINT "pipeline_field_definitions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pipeline_stages" ADD CONSTRAINT "pipeline_stages_pipeline_id_fkey" FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_pipeline_id_fkey" FOREIGN KEY ("pipeline_id") REFERENCES "pipelines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "pipeline_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_contacts" ADD CONSTRAINT "deal_contacts_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_contacts" ADD CONSTRAINT "deal_contacts_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_assignees" ADD CONSTRAINT "deal_assignees_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_assignees" ADD CONSTRAINT "deal_assignees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_stage_history" ADD CONSTRAINT "deal_stage_history_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_recurrence_parent_id_fkey" FOREIGN KEY ("recurrence_parent_id") REFERENCES "activities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variables" ADD CONSTRAINT "product_variables_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "quote_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_recipients" ADD CONSTRAINT "quote_recipients_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_line_items" ADD CONSTRAINT "quote_line_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_line_items" ADD CONSTRAINT "quote_line_items_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_line_items" ADD CONSTRAINT "quote_line_items_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_line_items" ADD CONSTRAINT "quote_line_items_source_branch_id_fkey" FOREIGN KEY ("source_branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_comments" ADD CONSTRAINT "quote_comments_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_templates" ADD CONSTRAINT "quote_templates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_templates" ADD CONSTRAINT "quote_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_types" ADD CONSTRAINT "meeting_types_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_meeting_type_id_fkey" FOREIGN KEY ("meeting_type_id") REFERENCES "meeting_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_connections" ADD CONSTRAINT "calendar_connections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_connections" ADD CONSTRAINT "calendar_connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zoom_connections" ADD CONSTRAINT "zoom_connections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zoom_connections" ADD CONSTRAINT "zoom_connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_chatwoot_connection_id_fkey" FOREIGN KEY ("chatwoot_connection_id") REFERENCES "chatwoot_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_email_connection_id_fkey" FOREIGN KEY ("email_connection_id") REFERENCES "email_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_folders" ADD CONSTRAINT "inbox_folders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_folders" ADD CONSTRAINT "inbox_folders_contact_group_id_fkey" FOREIGN KEY ("contact_group_id") REFERENCES "contact_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_folders" ADD CONSTRAINT "conversation_folders_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "inbox_folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_folders" ADD CONSTRAINT "conversation_folders_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_tags" ADD CONSTRAINT "inbox_tags_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_tags" ADD CONSTRAINT "conversation_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "inbox_tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_tags" ADD CONSTRAINT "conversation_tags_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_sent_by_fkey" FOREIGN KEY ("sent_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_messages" ADD CONSTRAINT "scheduled_messages_email_connection_id_fkey" FOREIGN KEY ("email_connection_id") REFERENCES "email_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sequences" ADD CONSTRAINT "sequences_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_tables" ADD CONSTRAINT "custom_tables_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_fields" ADD CONSTRAINT "custom_fields_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "custom_tables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_records" ADD CONSTRAINT "custom_records_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "custom_tables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_records" ADD CONSTRAINT "custom_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_views" ADD CONSTRAINT "custom_views_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "custom_tables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sequence_steps" ADD CONSTRAINT "sequence_steps_sequence_id_fkey" FOREIGN KEY ("sequence_id") REFERENCES "sequences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sequence_enrollments" ADD CONSTRAINT "sequence_enrollments_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sequence_enrollments" ADD CONSTRAINT "sequence_enrollments_sequence_id_fkey" FOREIGN KEY ("sequence_id") REFERENCES "sequences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sequence_emails" ADD CONSTRAINT "sequence_emails_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sequence_emails" ADD CONSTRAINT "sequence_emails_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "sequence_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sequence_emails" ADD CONSTRAINT "sequence_emails_sequence_id_fkey" FOREIGN KEY ("sequence_id") REFERENCES "sequences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sequence_emails" ADD CONSTRAINT "sequence_emails_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "sequence_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sequence_emails" ADD CONSTRAINT "sequence_emails_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_connections" ADD CONSTRAINT "email_connections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_connections" ADD CONSTRAINT "email_connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_connections" ADD CONSTRAINT "email_connections_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_connections" ADD CONSTRAINT "email_connections_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_logs" ADD CONSTRAINT "email_logs_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "email_connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chatwoot_connections" ADD CONSTRAINT "chatwoot_connections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chatwoot_inboxes" ADD CONSTRAINT "chatwoot_inboxes_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "chatwoot_connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chatwoot_inboxes" ADD CONSTRAINT "chatwoot_inboxes_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chatwoot_inboxes" ADD CONSTRAINT "chatwoot_inboxes_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppression_list" ADD CONSTRAINT "suppression_list_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_logs" ADD CONSTRAINT "consent_logs_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_logs" ADD CONSTRAINT "consent_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_identity_verified_by_fkey" FOREIGN KEY ("identity_verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_subject_request_logs" ADD CONSTRAINT "data_subject_request_logs_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "data_subject_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_subject_request_logs" ADD CONSTRAINT "data_subject_request_logs_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_action_logs" ADD CONSTRAINT "compliance_action_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_action_logs" ADD CONSTRAINT "compliance_action_logs_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_custom_field_definitions" ADD CONSTRAINT "crm_custom_field_definitions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_custom_field_definitions" ADD CONSTRAINT "crm_custom_field_definitions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_automations" ADD CONSTRAINT "group_automations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_automations" ADD CONSTRAINT "group_automations_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "contact_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "automation_executions" ADD CONSTRAINT "automation_executions_automation_id_fkey" FOREIGN KEY ("automation_id") REFERENCES "group_automations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_usages" ADD CONSTRAINT "promotion_usages_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_billing_settings" ADD CONSTRAINT "tenant_billing_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "quote_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_line_items" ADD CONSTRAINT "invoice_line_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_line_items" ADD CONSTRAINT "invoice_line_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_line_items" ADD CONSTRAINT "invoice_line_items_source_branch_id_fkey" FOREIGN KEY ("source_branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_recipients" ADD CONSTRAINT "invoice_recipients_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_channels" ADD CONSTRAINT "team_channels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_channels" ADD CONSTRAINT "team_channels_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_channels" ADD CONSTRAINT "team_channels_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_channel_members" ADD CONSTRAINT "team_channel_members_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "team_channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_channel_members" ADD CONSTRAINT "team_channel_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_channel_messages" ADD CONSTRAINT "team_channel_messages_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "team_channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_channel_messages" ADD CONSTRAINT "team_channel_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_conversations" ADD CONSTRAINT "direct_conversations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_conversations" ADD CONSTRAINT "direct_conversations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_conversation_participants" ADD CONSTRAINT "direct_conversation_participants_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "direct_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_conversation_participants" ADD CONSTRAINT "direct_conversation_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_messages" ADD CONSTRAINT "direct_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "direct_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_messages" ADD CONSTRAINT "direct_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dynamic_groups" ADD CONSTRAINT "dynamic_groups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dynamic_groups" ADD CONSTRAINT "dynamic_groups_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dynamic_group_members" ADD CONSTRAINT "dynamic_group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "dynamic_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dynamic_group_members" ADD CONSTRAINT "dynamic_group_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dynamic_group_messages" ADD CONSTRAINT "dynamic_group_messages_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "dynamic_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dynamic_group_messages" ADD CONSTRAINT "dynamic_group_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "automotive_positions" ADD CONSTRAINT "automotive_positions_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_staff" ADD CONSTRAINT "branch_staff_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_staff" ADD CONSTRAINT "branch_staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_staff" ADD CONSTRAINT "branch_staff_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "automotive_positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branch_staff" ADD CONSTRAINT "branch_staff_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_sold_to_contact_id_fkey" FOREIGN KEY ("sold_to_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_media_items" ADD CONSTRAINT "vehicle_media_items_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_media_items" ADD CONSTRAINT "vehicle_media_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_media_items" ADD CONSTRAINT "vehicle_media_items_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_ins" ADD CONSTRAINT "trade_ins_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_ins" ADD CONSTRAINT "trade_ins_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_ins" ADD CONSTRAINT "trade_ins_converted_vehicle_id_fkey" FOREIGN KEY ("converted_vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_in_contacts" ADD CONSTRAINT "trade_in_contacts_trade_in_id_fkey" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_in_contacts" ADD CONSTRAINT "trade_in_contacts_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_in_media_items" ADD CONSTRAINT "trade_in_media_items_trade_in_id_fkey" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_in_media_items" ADD CONSTRAINT "trade_in_media_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_trade_ins" ADD CONSTRAINT "deal_trade_ins_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_trade_ins" ADD CONSTRAINT "deal_trade_ins_trade_in_id_fkey" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_in_activities" ADD CONSTRAINT "trade_in_activities_trade_in_id_fkey" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_applications" ADD CONSTRAINT "finance_applications_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_applications" ADD CONSTRAINT "finance_applications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_applications" ADD CONSTRAINT "finance_applications_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_application_documents" ADD CONSTRAINT "finance_application_documents_finance_application_id_fkey" FOREIGN KEY ("finance_application_id") REFERENCES "finance_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_application_documents" ADD CONSTRAINT "finance_application_documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_application_documents" ADD CONSTRAINT "finance_application_documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_application_documents" ADD CONSTRAINT "finance_application_documents_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_approvals" ADD CONSTRAINT "finance_approvals_finance_application_id_fkey" FOREIGN KEY ("finance_application_id") REFERENCES "finance_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_approvals" ADD CONSTRAINT "finance_approvals_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_approvals" ADD CONSTRAINT "finance_approvals_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_approvals" ADD CONSTRAINT "finance_approvals_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_approvals" ADD CONSTRAINT "finance_approvals_rejected_by_fkey" FOREIGN KEY ("rejected_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_house_configs" ADD CONSTRAINT "finance_house_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_rate_tables" ADD CONSTRAINT "finance_rate_tables_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_sales_rep_id_fkey" FOREIGN KEY ("sales_rep_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_drives" ADD CONSTRAINT "test_drives_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_quotes" ADD CONSTRAINT "vehicle_quotes_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_quotes" ADD CONSTRAINT "vehicle_quotes_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_quotes" ADD CONSTRAINT "vehicle_quotes_trade_in_id_fkey" FOREIGN KEY ("trade_in_id") REFERENCES "trade_ins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_quotes" ADD CONSTRAINT "vehicle_quotes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_quotes" ADD CONSTRAINT "vehicle_quotes_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_quote_accessories" ADD CONSTRAINT "vehicle_quote_accessories_vehicle_quote_id_fkey" FOREIGN KEY ("vehicle_quote_id") REFERENCES "vehicle_quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accessory_catalog" ADD CONSTRAINT "accessory_catalog_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_automotive_contexts" ADD CONSTRAINT "conversation_automotive_contexts_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_automotive_contexts" ADD CONSTRAINT "conversation_automotive_contexts_interested_vehicle_id_fkey" FOREIGN KEY ("interested_vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_automotive_contexts" ADD CONSTRAINT "conversation_automotive_contexts_routed_to_branch_id_fkey" FOREIGN KEY ("routed_to_branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_automotive_contexts" ADD CONSTRAINT "conversation_automotive_contexts_routed_to_user_id_fkey" FOREIGN KEY ("routed_to_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parts" ADD CONSTRAINT "parts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parts" ADD CONSTRAINT "parts_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parts" ADD CONSTRAINT "parts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parts" ADD CONSTRAINT "parts_primary_supplier_id_fkey" FOREIGN KEY ("primary_supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parts" ADD CONSTRAINT "parts_supersedes_part_id_fkey" FOREIGN KEY ("supersedes_part_id") REFERENCES "parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transactions" ADD CONSTRAINT "part_transactions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transactions" ADD CONSTRAINT "part_transactions_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transactions" ADD CONSTRAINT "part_transactions_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transactions" ADD CONSTRAINT "part_transactions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_from_branch_id_fkey" FOREIGN KEY ("from_branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_to_branch_id_fkey" FOREIGN KEY ("to_branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transfers" ADD CONSTRAINT "part_transfers_received_by_fkey" FOREIGN KEY ("received_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transfer_items" ADD CONSTRAINT "part_transfer_items_part_transfer_id_fkey" FOREIGN KEY ("part_transfer_id") REFERENCES "part_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_transfer_items" ADD CONSTRAINT "part_transfer_items_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_invoices" ADD CONSTRAINT "part_invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_invoices" ADD CONSTRAINT "part_invoices_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_invoices" ADD CONSTRAINT "part_invoices_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_invoices" ADD CONSTRAINT "part_invoices_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_invoice_items" ADD CONSTRAINT "part_invoice_items_part_invoice_id_fkey" FOREIGN KEY ("part_invoice_id") REFERENCES "part_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_invoice_items" ADD CONSTRAINT "part_invoice_items_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_counts" ADD CONSTRAINT "stock_counts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_counts" ADD CONSTRAINT "stock_counts_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_counts" ADD CONSTRAINT "stock_counts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_counts" ADD CONSTRAINT "stock_counts_completed_by_fkey" FOREIGN KEY ("completed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_counts" ADD CONSTRAINT "stock_counts_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_count_items" ADD CONSTRAINT "stock_count_items_stock_count_id_fkey" FOREIGN KEY ("stock_count_id") REFERENCES "stock_counts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_count_items" ADD CONSTRAINT "stock_count_items_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_count_items" ADD CONSTRAINT "stock_count_items_counted_by_fkey" FOREIGN KEY ("counted_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand_identities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "automotive_departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "email_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand_identities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_sends" ADD CONSTRAINT "campaign_sends_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_sends" ADD CONSTRAINT "campaign_sends_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_sends" ADD CONSTRAINT "campaign_sends_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "ab_test_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_opens" ADD CONSTRAINT "campaign_opens_campaign_send_id_fkey" FOREIGN KEY ("campaign_send_id") REFERENCES "campaign_sends"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_clicks" ADD CONSTRAINT "campaign_clicks_campaign_send_id_fkey" FOREIGN KEY ("campaign_send_id") REFERENCES "campaign_sends"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_suppressions" ADD CONSTRAINT "email_suppressions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brand_identities" ADD CONSTRAINT "brand_identities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brand_identities" ADD CONSTRAINT "brand_identities_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brand_assets" ADD CONSTRAINT "brand_assets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brand_assets" ADD CONSTRAINT "brand_assets_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand_identities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand_identities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generated_assets" ADD CONSTRAINT "generated_assets_generation_id_fkey" FOREIGN KEY ("generation_id") REFERENCES "ai_generations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_spotlights" ADD CONSTRAINT "vehicle_spotlights_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_spotlights" ADD CONSTRAINT "vehicle_spotlights_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_spotlights" ADD CONSTRAINT "vehicle_spotlights_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand_identities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ab_tests" ADD CONSTRAINT "ab_tests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ab_tests" ADD CONSTRAINT "ab_tests_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ab_test_variants" ADD CONSTRAINT "ab_test_variants_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "ab_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_conversations" ADD CONSTRAINT "agent_conversations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_insights" ADD CONSTRAINT "marketing_hub_insights_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_insights" ADD CONSTRAINT "marketing_hub_insights_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_insights" ADD CONSTRAINT "marketing_hub_insights_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_source_insight_id_fkey" FOREIGN KEY ("source_insight_id") REFERENCES "marketing_hub_insights"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_promotional_offers" ADD CONSTRAINT "marketing_hub_promotional_offers_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_promotional_offer_id_fkey" FOREIGN KEY ("promotional_offer_id") REFERENCES "marketing_hub_promotional_offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_creatives" ADD CONSTRAINT "marketing_hub_creatives_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_promotional_offer_id_fkey" FOREIGN KEY ("promotional_offer_id") REFERENCES "marketing_hub_promotional_offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_creative_id_fkey" FOREIGN KEY ("creative_id") REFERENCES "marketing_hub_creatives"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_campaigns" ADD CONSTRAINT "marketing_hub_campaigns_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_campaign_recipients" ADD CONSTRAINT "marketing_hub_campaign_recipients_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "marketing_hub_campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_campaign_recipients" ADD CONSTRAINT "marketing_hub_campaign_recipients_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_inquiries" ADD CONSTRAINT "marketing_hub_inquiries_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "marketing_hub_campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_email_logs" ADD CONSTRAINT "marketing_hub_email_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_email_logs" ADD CONSTRAINT "marketing_hub_email_logs_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_ai_usage_logs" ADD CONSTRAINT "marketing_hub_ai_usage_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_ai_usage_logs" ADD CONSTRAINT "marketing_hub_ai_usage_logs_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_audit_logs" ADD CONSTRAINT "marketing_hub_audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_audit_logs" ADD CONSTRAINT "marketing_hub_audit_logs_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_audit_logs" ADD CONSTRAINT "marketing_hub_audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_agent_runs" ADD CONSTRAINT "marketing_hub_agent_runs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_agent_runs" ADD CONSTRAINT "marketing_hub_agent_runs_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_agent_runs" ADD CONSTRAINT "marketing_hub_agent_runs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_consents" ADD CONSTRAINT "marketing_hub_consents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_consents" ADD CONSTRAINT "marketing_hub_consents_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_configs" ADD CONSTRAINT "marketing_hub_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_configs" ADD CONSTRAINT "marketing_hub_configs_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_feedback_events" ADD CONSTRAINT "marketing_hub_feedback_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_feedback_events" ADD CONSTRAINT "marketing_hub_feedback_events_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_reports" ADD CONSTRAINT "marketing_hub_reports_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_reports" ADD CONSTRAINT "marketing_hub_reports_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_report_schedules" ADD CONSTRAINT "marketing_hub_report_schedules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_hub_report_schedules" ADD CONSTRAINT "marketing_hub_report_schedules_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflows" ADD CONSTRAINT "marketing_workflows_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflows" ADD CONSTRAINT "marketing_workflows_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflows" ADD CONSTRAINT "marketing_workflows_source_insight_id_fkey" FOREIGN KEY ("source_insight_id") REFERENCES "marketing_hub_insights"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflows" ADD CONSTRAINT "marketing_workflows_source_promotion_id_fkey" FOREIGN KEY ("source_promotion_id") REFERENCES "marketing_hub_promotional_offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflows" ADD CONSTRAINT "marketing_workflows_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflow_executions" ADD CONSTRAINT "marketing_workflow_executions_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "marketing_workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_workflow_executions" ADD CONSTRAINT "marketing_workflow_executions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market_listings" ADD CONSTRAINT "market_listings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_market_comparisons" ADD CONSTRAINT "vehicle_market_comparisons_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_market_comparisons" ADD CONSTRAINT "vehicle_market_comparisons_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_providers" ADD CONSTRAINT "fi_providers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_providers" ADD CONSTRAINT "fi_providers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_product_categories" ADD CONSTRAINT "fi_product_categories_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_products" ADD CONSTRAINT "fi_products_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_products" ADD CONSTRAINT "fi_products_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "fi_product_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_products" ADD CONSTRAINT "fi_products_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "fi_providers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_products" ADD CONSTRAINT "fi_products_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_product_branch_overrides" ADD CONSTRAINT "fi_product_branch_overrides_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_product_branch_overrides" ADD CONSTRAINT "fi_product_branch_overrides_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_product_branch_overrides" ADD CONSTRAINT "fi_product_branch_overrides_fi_product_id_fkey" FOREIGN KEY ("fi_product_id") REFERENCES "fi_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_fi_product_id_fkey" FOREIGN KEY ("fi_product_id") REFERENCES "fi_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_sold_by_user_id_fkey" FOREIGN KEY ("sold_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_products" ADD CONSTRAINT "deal_fi_products_cancelled_by_fkey" FOREIGN KEY ("cancelled_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_product_claims" ADD CONSTRAINT "deal_fi_product_claims_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_product_claims" ADD CONSTRAINT "deal_fi_product_claims_deal_fi_product_id_fkey" FOREIGN KEY ("deal_fi_product_id") REFERENCES "deal_fi_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_product_claims" ADD CONSTRAINT "deal_fi_product_claims_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_fi_product_claims" ADD CONSTRAINT "deal_fi_product_claims_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_deal_fi_product_id_fkey" FOREIGN KEY ("deal_fi_product_id") REFERENCES "deal_fi_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_claims" ADD CONSTRAINT "fi_claims_paid_by_fkey" FOREIGN KEY ("paid_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_claim_documents" ADD CONSTRAINT "fi_claim_documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_claim_documents" ADD CONSTRAINT "fi_claim_documents_claim_id_fkey" FOREIGN KEY ("claim_id") REFERENCES "fi_claims"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fi_claim_documents" ADD CONSTRAINT "fi_claim_documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_media_accounts" ADD CONSTRAINT "social_media_accounts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_media_accounts" ADD CONSTRAINT "social_media_accounts_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "social_media_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "marketing_hub_campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_main_campaign_id_fkey" FOREIGN KEY ("main_campaign_id") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "social_media_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "social_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_responded_by_fkey" FOREIGN KEY ("responded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_parent_comment_id_fkey" FOREIGN KEY ("parent_comment_id") REFERENCES "social_comments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

