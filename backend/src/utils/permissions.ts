type Permission = string
type Resource = string
type PermissionMap = Record<Resource, Permission[]>

/**
 * Check if a permission map grants a specific permission
 */
export function hasPermission(permissions: PermissionMap, resource: Resource, action: Permission): boolean {
  // Check for wildcard (Owner role)
  if (permissions['*']?.includes('*')) {
    return true
  }

  // Check for resource wildcard
  if (permissions[resource]?.includes('*')) {
    return true
  }

  // Check for specific permission
  if (permissions[resource]?.includes(action)) {
    return true
  }

  return false
}

/**
 * Get all permissions for a resource
 */
export function getResourcePermissions(permissions: PermissionMap, resource: Resource): Permission[] {
  if (permissions['*']?.includes('*')) {
    return ['*']
  }
  return permissions[resource] || []
}

/**
 * Check multiple permissions (AND logic)
 */
export function hasAllPermissions(
  permissions: PermissionMap,
  checks: Array<{ resource: Resource; action: Permission }>
): boolean {
  return checks.every(({ resource, action }) => hasPermission(permissions, resource, action))
}

/**
 * Check multiple permissions (OR logic)
 */
export function hasAnyPermission(
  permissions: PermissionMap,
  checks: Array<{ resource: Resource; action: Permission }>
): boolean {
  return checks.some(({ resource, action }) => hasPermission(permissions, resource, action))
}

/**
 * Check if user is Owner (has wildcard permissions)
 */
export function isOwner(permissions: PermissionMap): boolean {
  return permissions['*']?.includes('*') ?? false
}
