// Test Drive Scheduler Module
// Phase 1 - Foundation (Backend)

// Services
export { TestDriveSchedulerService } from './test-drive-scheduler.service.js'
export { SlotService } from './slot.service.js'
export { AssignmentService } from './assignment.service.js'

// Routes
export {
  default as testDriveSchedulerRoutes,
  registerPublicRoutes,
  registerInternalRoutes,
} from './test-drive-scheduler.routes.js'

// Schemas and Types
export * from './test-drive-scheduler.schema.js'

// Shared Utilities (used by both legacy and scheduler modules)
export {
  toTestDriveResponse,
  getBranchTestDriveSettings,
  TEST_DRIVE_INCLUDES,
  TEST_DRIVE_INCLUDES_WITH_BRANCH_DETAILS,
  DEFAULT_BUSINESS_HOURS,
  getDayOfWeek,
  hasTimeOverlap,
  extractFirstName,
  extractLastName,
} from './test-drive.utils.js'
export type {
  TestDriveResponse,
  BranchTestDriveSettings,
  AssignmentStrategy,
  LicenseCaptureSettings,
  IndemnitySettings,
  PreDriveSurveySettings,
  BusinessHours,
} from './test-drive.utils.js'
