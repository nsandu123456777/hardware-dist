/**
 * Automotive Module Constants
 *
 * Centralized constants for the automotive module.
 * These are referenced across services for consistent access control.
 */

/**
 * Position levels in the automotive hierarchy.
 * Higher levels have more authority.
 *
 * Level 0: Entry-level staff (Sales Consultant, Service Advisor, Technician)
 * Level 1: Senior staff (Senior Sales Consultant, Senior Service Advisor)
 * Level 2: Managers (Sales Manager, Service Manager, Parts Manager)
 * Level 3: Directors (F&I Director, General Manager, Dealer Principal)
 */
export const POSITION_LEVELS = {
  STAFF: 0,
  SENIOR: 1,
  MANAGER: 2,
  DIRECTOR: 3,
} as const

export type PositionLevel = (typeof POSITION_LEVELS)[keyof typeof POSITION_LEVELS]

/**
 * Minimum position level required for manager-level authority.
 * Users at this level or above can approve trade-ins, manage staff, etc.
 */
export const MANAGER_POSITION_LEVEL = POSITION_LEVELS.MANAGER

/**
 * Position level that grants effective corporate access.
 * Users at director level are treated as corporate users for access control,
 * even if the explicit isCorporate flag is not set.
 */
export const DIRECTOR_POSITION_LEVEL = POSITION_LEVELS.DIRECTOR

/**
 * Position code for General Manager.
 * Used to automatically derive the branch manager from staff assignments.
 */
export const GENERAL_MANAGER_POSITION_CODE = 'GENERAL_MANAGER'
