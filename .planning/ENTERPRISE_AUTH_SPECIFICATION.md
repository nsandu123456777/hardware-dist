# Enterprise Authentication Specification for Group1 Auto

> **CODE SAMPLES WARNING**: This document contains conceptual code samples that may NOT match
> the actual codebase patterns. DO NOT copy code from this document.
> For implementation patterns, ALWAYS reference: `.planning/CODEBASE_PATTERNS.md`

**Document Version:** 1.0
**Date:** 2026-01-21
**Status:** Proposal

---

## Executive Summary

This document proposes an enterprise hierarchical authentication model to enable Group1 Auto to manage users across multiple dealership branches. The proposed system extends Zorah CRM's existing tenant-based authentication with organizational units (branches), delegated administration, and role scoping without breaking current functionality.

**Key Features:**
- Branch-level organizational units within tenants
- Delegated user management (branch managers invite their staff)
- Scoped permissions (corporate vs branch-level access)
- Role inheritance with proper isolation
- SSO/SAML integration readiness
- Comprehensive audit trails

---

## Part 1: Current State Analysis

### 1.1 Authentication Flow

**Sign Up:**
- Self-service registration via `/auth/register`
- User provides email, password, name, and creates a new tenant
- First user becomes tenant Owner with full permissions
- JWT access token (15m expiry) + refresh token (7d expiry)
- Implementation: `backend/src/modules/auth/auth.service.ts`

**Login:**
- Email + password authentication via `/auth/login`
- Optional 2FA support (TOTP 6-digit codes)
- Returns user object + list of tenant memberships
- Session tracking for security monitoring
- Implementation: Uses Fastify JWT plugin (@fastify/jwt 7.2.4)

**Token Management:**
- Access tokens: JWT signed with `JWT_SECRET`, short-lived (15 minutes)
- Refresh tokens: Random 64-byte hex strings stored in database, long-lived (7 days)
- Token rotation: Old refresh token revoked on use (security best practice)
- Storage: HTTP-only cookies for refresh tokens
- Password hashing: bcrypt with 12 rounds

**OAuth/SSO:**
- Currently supports OAuth for integrations (Google Calendar, Microsoft, Zoom)
- OAuth tokens stored encrypted per-user, not for authentication
- No SAML/OIDC for enterprise SSO yet

### 1.2 User & Tenant Relationship

**Data Model:**

```prisma
model User {
  id              String    @id @default(uuid())
  email           String    @unique
  passwordHash    String
  firstName       String
  lastName        String
  avatar          String?
  isActive        Boolean   @default(true)
  lastLoginAt     DateTime?
  preferences     Json      @default("{}")
  // Relations
  tenantUsers     TenantUser[]
  refreshTokens   RefreshToken[]
}

model Tenant {
  id              String    @id @default(uuid())
  parentTenantId  String?   // Unused currently
  type            TenantType @default(client)
  name            String
  slug            String    @unique
  customDomain    String?   @unique
  isReseller      Boolean   @default(false)
  isActive        Boolean   @default(true)
  settings        Json      @default("{}")
  branding        Json      @default("{}")
  featureFlags    Json      @default("{}")
  companyName     String?
  // Relations
  tenantUsers     TenantUser[]
  roles           Role[]
}

model TenantUser {
  id        String   @id @default(uuid())
  tenantId  String
  userId    String
  roleId    String
  isOwner   Boolean  @default(false)
  settings  Json     @default("{}")
  createdAt DateTime @default(now())
  invitedBy String?  // User ID who invited them
  // Relations
  tenant    Tenant   @relation(fields: [tenantId], references: [id])
  user      User     @relation(fields: [userId], references: [id])
  role      Role     @relation(fields: [roleId], references: [id])

  @@unique([tenantId, userId])
}
```

**User Invitation Flow:**
1. Admin/Owner calls `POST /api/tenants/members/invite` with email, name, roleId
2. System checks if email exists:
   - **Existing user:** Creates TenantUser link, adds to tenant
   - **New user:** Creates User with temporary password, creates TenantUser link
3. Records `invitedBy` field in TenantUser
4. TODO: Send invitation email (currently not implemented)
5. Implementation: `backend/src/modules/tenants/tenant.service.ts`

**Current Limitations:**
- No invitation email system
- No invitation token/acceptance flow
- No branch/location concept
- No hierarchical delegation (all admins have full tenant access)
- Single-level tenant structure (parentTenantId exists but unused)

### 1.3 Role & Permission System

**Role Structure:**

```prisma
model Role {
  id          String    @id @default(uuid())
  tenantId    String?
  name        String
  description String?
  permissions Json      @default("{}")
  isSystem    Boolean   @default(false)
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  // Relations
  tenant      Tenant?   @relation(fields: [tenantId], references: [id])
  tenantUsers TenantUser[]

  @@unique([tenantId, name])
}
```

**System Roles (created on tenant registration):**

| Role | Permissions | Typical Use |
|------|-------------|-------------|
| Owner | `{ "*": ["*"] }` | Full access to everything, cannot be modified |
| Admin | All resources with all actions | Administrative access, can manage users |
| Manager | Read/write on CRM resources, read-only on settings | Team management, no user admin |
| User | Basic CRM operations | Standard salesperson |

**Permission Structure:**
```json
{
  "contacts": ["read", "create", "update", "delete", "import", "export"],
  "companies": ["read", "create", "update"],
  "deals": ["read", "create", "update"],
  "users": ["read", "create", "update", "delete", "invite"],
  "settings": ["read", "update"]
}
```

**Permission Checking:**
- Middleware: `requirePermission(resource, action)`
- Implementation: `backend/src/middleware/requirePermission.ts`
- Logic: Checks if `tenantUser.role.permissions[resource]` includes `action`
- Wildcard support: `{ "*": ["*"] }` grants all permissions

**Custom Roles:**
- Tenants can create custom roles via `POST /api/roles`
- Custom roles are not `isSystem` and can be modified/deleted
- Cannot delete roles with assigned users
- Cannot modify system roles (Owner, Admin, Manager, User)

**Current Limitations:**
- No role scoping (all roles apply tenant-wide)
- No role hierarchy or inheritance
- No branch-level role restrictions
- No separation between "corporate" and "branch" permissions
- Permissions are binary (have permission or don't)

### 1.4 Tenant Context Resolution

**Context Sources (priority order):**

1. **X-Tenant-ID or X-Tenant-Slug header** (requires authentication)
   - Used for multi-tenant users switching between tenants
   - Verified against user's TenantUser records

2. **Subdomain** (e.g., `acme.zorahcrm.com`)
   - Extracted from Host header
   - Looked up via `tenant.slug`

3. **Custom Domain** (e.g., `crm.acme.com`)
   - Full hostname lookup
   - Looked up via `tenant.customDomain`

**Implementation:** `backend/src/middleware/tenantContext.ts`

**Access Verification:**
- After authentication, system verifies user has TenantUser record for requested tenant
- Loads role permissions into request context
- Middleware: `authenticate` → `tenantContext` → `requireTenant` → `requirePermission`

### 1.5 Current Multi-Tenant Capabilities

**What Works:**
- Users can belong to multiple tenants
- Users can switch between tenants via X-Tenant-ID header
- Each tenant has isolated data (contacts, deals, companies, etc.)
- Each tenant has own roles and permissions
- Tenant owners can invite users to their tenant

**What Doesn't Exist:**
- No branch/location concept within a tenant
- No hierarchical user management (corporate → branch)
- No permission scoping by organizational unit
- No delegated administration (branch managers can't invite their staff only)
- No SSO/SAML for enterprise identity providers
- No just-in-time provisioning with branch assignment

---

## Part 2: Enterprise Auth Best Practices

### 2.1 Organizational Units (OUs)

**Industry Pattern:**
Organizational Units provide hierarchical structure that mirrors real-world business organization. Used extensively in:

- **Active Directory:** OUs group users/computers by department, location, or function
- **Azure RBAC:** Management groups, subscriptions, resource groups with inherited policies
- **Salesforce:** Territory hierarchy separate from role hierarchy

**Key Principles:**

1. **Hierarchical Structure:** Parent-child relationships (Corporate → Region → Branch)
2. **Policy Inheritance:** Child OUs inherit policies from parents unless overridden
3. **Delegated Administration:** OU administrators manage only their OU and children
4. **Logical Grouping:** Mirror organizational structure, not technical architecture

**Best Practices:**
- Plan OU structure to reflect business hierarchy
- Keep OU depth manageable (3-4 levels maximum)
- Use OUs for administration, not just organization
- Separate management hierarchy (roles) from organizational hierarchy (OUs)

**Sources:**
- [What is an Organizational Unit (OU) in Active Directory?](https://www.lepide.com/blog/what-is-an-ou-in-active-directory/)
- [Organizational Structure Guide for 2026](https://www.onedirectory.com/blog/organizational-structure-guide/)

### 2.2 Delegated Administration

**Industry Pattern:**
Delegated administration allows decentralized user management while maintaining centralized governance and compliance.

**Key Features:**

1. **User Population Segmentation:**
   - Logical separation by department, region, or business unit
   - Each population has designated administrators
   - Administrators see only their population

2. **Role-Based Delegation:**
   - Different admin roles for different scopes (Regional Admin, Branch Admin, Support Admin)
   - Scoped permissions prevent cross-boundary access
   - Audit trail of who managed whom

3. **Distributed Governance:**
   - Technology leaders maintain bird's-eye view
   - Business units manage their own users within guardrails
   - Policy compliance enforced centrally, executed locally

**Benefits:**
- Reduces IT bottleneck for user onboarding
- Accelerates new user provisioning
- Scales with organizational growth
- Maintains compliance and security controls

**Use Cases:**
- **Multi-location enterprise:** Branch managers invite their staff
- **MSP/Reseller:** Partner organizations manage their clients
- **Franchise:** Each franchise location manages their team

**Sources:**
- [SaaS Delegated Administration 2026](https://www.zluri.com/blog/saas-user-management)
- [Delegated Administration Dashboard](https://auth0.com/blog/delegated-admin-v2/)
- [Delegated Administration: How to Save Time](https://www.avepoint.com/blog/manage/delegated-administration)

### 2.3 Role Hierarchies and Scoping

**Hierarchical RBAC:**
Builds on basic RBAC with role inheritance:

1. **Role Hierarchy:** Senior roles inherit permissions from junior roles
   - Example: Manager inherits User permissions + additional management permissions
   - Simplifies permission management (DRY principle)
   - Risk: Senior users may acquire more permissions than needed

2. **Types of Hierarchies:**
   - **Tree (bottom-up):** Junior roles grant to senior roles (common in corporate)
   - **Inverted tree (top-down):** Senior roles delegate to junior roles
   - **Matrix:** Users can have multiple roles in different contexts

**Scoped RBAC:**
Permissions limited to specific organizational boundaries:

1. **Scope Levels:**
   - **Organization-wide:** CEO, CFO, CTO (all branches)
   - **Region/Division:** Regional Manager (subset of branches)
   - **Branch/Location:** Branch Manager (single branch only)
   - **Resource-level:** Individual resource access (e.g., assigned deals only)

2. **Inheritance with Scoping:**
   - Parent scope permissions apply to all child scopes
   - Child scope administrators cannot grant parent scope access
   - Example: Branch Manager can assign Branch User role, not Corporate Admin role

**Best Practices:**
- Follow Principle of Least Privilege (PoLP)
- Use role hierarchy to simplify management
- Limit inheritance depth (avoid role explosion)
- Implement separation of duties (SSD/DSD)
- Audit role assignments regularly

**Avoiding Role Explosion:**
- Organizations with 2000+ roles for 500 employees create admin burden, not security
- Design roles based on business functions, not outliers
- Leverage templates and inheritance
- Full RBAC governance reduces role counts 50-70%

**Sources:**
- [Role-Based Access Control Best Practices 2026](https://www.techprescient.com/blogs/role-based-access-control-best-practices/)
- [RBAC: A Comprehensive Guide](https://www.zluri.com/blog/role-based-access-control)
- [Mastering RBAC: Key Concepts and Best Practices](https://www.timusnetworks.com/mastering-role-based-access-control-rbac-key-concepts-and-best-practices/)

### 2.4 Multi-Location Territory Management

**Salesforce Territory Model:**
Separate hierarchy from role hierarchy for matrix organization:

1. **Role Hierarchy:** Management reporting, approvals, hierarchical workflows
2. **Territory Hierarchy:** Sales organization, account/opportunity assignment, access levels

**Key Principles:**
- Territory hierarchy extends access beyond role hierarchy
- Users can belong to multiple territories (matrix reporting)
- Territory-specific access levels (read, read/write, owner)
- Automatic record assignment to territories

**Access Model:**
- Accounts/opportunities assigned to territories
- Users in territory inherit access based on territory rules
- Roll-up: Parent territory users can access child territory records
- Different access levels per territory: `{ read: true, write: false, transfer: false }`

**DMS Multi-Location Benefits:**
- Centralized data across locations
- Location-specific permissions and workflows
- Balance individual location performance with company-wide metrics
- Share learnings and best practices across branches

**Sources:**
- [Sales Territories Implementation Guide Salesforce](https://resources.docs.salesforce.com/latest/latest/en-us/sfdc/pdf/salesforce_implementing_territory_mgmt2_guide.pdf)
- [Territory Management Best Practices](https://www.salesforceben.com/territory-management-in-salesforce-10-things-you-need-to-know/)
- [Automotive DMS Multi-Location](https://www.acvmax.com/blog/what-is-a-dealer-management-system)

### 2.5 SSO and Just-in-Time Provisioning

**SAML/OIDC for Enterprise:**
Modern SaaS platforms support federated identity for enterprise clients:

1. **Single Sign-On (SSO):**
   - Users authenticate via company's Identity Provider (Azure AD, Okta, Google Workspace)
   - SAML assertion or OIDC token sent to Service Provider (Zorah CRM)
   - No password management for enterprise users
   - Centralized access control and audit

2. **Just-in-Time (JIT) Provisioning:**
   - User accounts created automatically on first SSO login
   - IdP sends attributes (name, email, department, role, branch)
   - Service Provider creates user and assigns to correct organizational unit
   - No pre-provisioning needed

**JIT Process Flow:**
1. User clicks SSO login in Zorah CRM
2. Redirected to enterprise IdP (Azure AD)
3. User authenticates with corporate credentials
4. IdP sends SAML assertion with attributes:
   ```xml
   <saml:Attribute Name="email" NameFormat="...">
     <saml:AttributeValue>john@group1auto.com</saml:AttributeValue>
   </saml:Attribute>
   <saml:Attribute Name="firstName">...</saml:Attribute>
   <saml:Attribute Name="lastName">...</saml:Attribute>
   <saml:Attribute Name="branch">
     <saml:AttributeValue>Johannesburg North</saml:AttributeValue>
   </saml:Attribute>
   <saml:Attribute Name="role">
     <saml:AttributeValue>Sales Manager</saml:AttributeValue>
   </saml:Attribute>
   ```
5. Zorah CRM receives assertion, verifies signature
6. Checks if user exists; if not, creates user automatically
7. Assigns user to correct tenant, branch, and role based on attributes
8. Grants access and creates session

**Group/Organizational Mapping:**
- SAML/OIDC supports group membership assertions
- Service Provider can map groups to roles or branches
- Example: `"CN=Branch-JHB-Sales,OU=Groups,DC=group1auto,DC=com"` → Branch: JHB, Role: Sales User
- Dynamic role updates: User moved to different branch in IdP, reflected in CRM

**Best Use Cases:**
- Large organizations with shifting workforce
- Enterprises with existing identity infrastructure
- Multi-location organizations with centralized IT
- Compliance requirements (SOC2, ISO27001)

**Sources:**
- [Just-In-Time (JIT) Provisioning Explained](https://www.openiam.com/workforce-identity-concepts/access-management/what-is-just-in-time-provisioning)
- [SAML SSO & JIT Provisioning Difference](https://jumpcloud.com/blog/difference-between-saml-sso-jit)
- [JIT Provisioning Best Practices](https://www.techprescient.com/blogs/just-in-time-provisioning/)

### 2.6 Audit & Compliance Requirements

**Enterprise Audit Needs:**

1. **User Management Audit:**
   - Who invited whom, when
   - Role changes with before/after values
   - Branch/OU transfers
   - User deactivation/removal with reason
   - Failed login attempts
   - Permission elevation events

2. **Delegated Admin Accountability:**
   - Track which branch manager invited which users
   - Ensure branch managers can't invite corporate-level users
   - Audit trail of permission grants/revocations
   - Separation of duties enforcement

3. **Compliance Requirements:**
   - SOC2 Type II: Audit trails for access control changes
   - GDPR: Track data access and user consent
   - POPIA (South Africa): Data subject access logs
   - Industry-specific: Dealership compliance, financial audits

**Implementation Best Practices:**
- Immutable audit logs (append-only)
- Structured logging with correlation IDs
- Retention policy (typically 7 years for financial)
- Regular audit reports for compliance team
- Real-time alerting for suspicious activities

---

## Part 3: Proposed Hierarchical Auth Model for Group1 Auto

### 3.1 Overview

**Organizational Structure:**

```
Group1 Auto (Tenant)
├── Corporate (Virtual OU - no branch assignment)
│   ├── CEO
│   ├── CFO
│   ├── National Sales Director
│   └── IT Administrator
│
├── Johannesburg North Branch (Branch OU)
│   ├── Branch Manager
│   ├── Sales Manager
│   ├── Sales Consultant (x5)
│   ├── F&I Manager
│   └── Service Advisor (x3)
│
├── Johannesburg South Branch (Branch OU)
│   ├── Branch Manager
│   ├── Sales Manager
│   └── Sales Consultant (x4)
│
├── Cape Town Branch (Branch OU)
│   └── ...
│
└── Durban Branch (Branch OU)
    └── ...
```

**User Types:**

1. **Corporate Users** (no branch assignment)
   - See all branches, all data
   - Can manage all users across all branches
   - Examples: CEO, CFO, National Sales Director, IT Admin

2. **Branch Users** (assigned to one branch)
   - See only their branch data
   - Can only manage users within their branch (if authorized)
   - Examples: Branch Manager, Sales Manager, Sales Consultant, Service Advisor

3. **Multi-Branch Users** (assigned to multiple branches, rare)
   - Regional Manager covering multiple branches
   - Sees data for assigned branches only
   - Can manage users in assigned branches (if authorized)

### 3.2 Schema Changes

**New Models:**

```prisma
model Branch {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")
  name            String    // "Johannesburg North", "Cape Town"
  code            String    // "JHB-N", "CPT" (short code for UI)
  address         String?
  phone           String?
  email           String?
  managerId       String?   @map("manager_id") // Primary branch manager
  isActive        Boolean   @default(true) @map("is_active")
  settings        Json      @default("{}")
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")

  // Relations
  tenant          Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  manager         User?     @relation("BranchManager", fields: [managerId], references: [id])
  branchUsers     BranchUser[]

  @@unique([tenantId, code])
  @@index([tenantId])
  @@index([managerId])
  @@map("branches")
}

model BranchUser {
  id              String    @id @default(uuid())
  branchId        String    @map("branch_id")
  userId          String    @map("user_id")
  isPrimary       Boolean   @default(true) @map("is_primary") // For multi-branch users
  createdAt       DateTime  @default(now()) @map("created_at")

  // Relations
  branch          Branch    @relation(fields: [branchId], references: [id], onDelete: Cascade)
  user            User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([branchId, userId])
  @@index([userId])
  @@map("branch_users")
}

enum RoleScope {
  CORPORATE    // No branch restriction, sees all
  BRANCH       // Restricted to assigned branch(es)
}

// Updated Role model
model Role {
  id          String       @id @default(uuid())
  tenantId    String?      @map("tenant_id")
  name        String
  description String?
  scope       RoleScope    @default(BRANCH) // NEW FIELD
  permissions Json         @default("{}")
  isSystem    Boolean      @default(false) @map("is_system")
  createdAt   DateTime     @default(now()) @map("created_at")
  updatedAt   DateTime     @updatedAt @map("updated_at")

  tenant      Tenant?      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  tenantUsers TenantUser[]

  @@unique([tenantId, name])
  @@map("roles")
}

// Updated TenantUser to track inviter's branch context
model TenantUser {
  id              String   @id @default(uuid())
  tenantId        String   @map("tenant_id")
  userId          String   @map("user_id")
  roleId          String   @map("role_id")
  isOwner         Boolean  @default(false) @map("is_owner")
  settings        Json     @default("{}")
  createdAt       DateTime @default(now()) @map("created_at")
  invitedBy       String?  @map("invited_by")
  invitedFromBranchId String? @map("invited_from_branch_id") // NEW FIELD

  role      Role     @relation(fields: [roleId], references: [id])
  tenant    Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  inviter   User?    @relation("InvitedUsers", fields: [invitedBy], references: [id])
  inviterBranch Branch? @relation("BranchInvitations", fields: [invitedFromBranchId], references: [id])

  @@unique([tenantId, userId])
  @@index([roleId])
  @@index([invitedBy])
  @@index([invitedFromBranchId])
  @@map("tenant_users")
}

// User model additions
model User {
  // ... existing fields ...

  branchUsers      BranchUser[]
  invitedTenantUsers TenantUser[] @relation("InvitedUsers")
  managedBranches  Branch[]     @relation("BranchManager")
}

// Tenant model additions
model Tenant {
  // ... existing fields ...

  branches Branch[]
}
```

**New Audit Model:**

```prisma
enum UserManagementAction {
  USER_INVITED
  USER_ROLE_CHANGED
  USER_BRANCH_ASSIGNED
  USER_BRANCH_REMOVED
  USER_DEACTIVATED
  USER_REACTIVATED
  USER_REMOVED
  ROLE_CREATED
  ROLE_UPDATED
  ROLE_DELETED
  BRANCH_CREATED
  BRANCH_UPDATED
  BRANCH_DELETED
}

model UserManagementAudit {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")
  action          UserManagementAction
  actorId         String    @map("actor_id") // Who performed the action
  targetUserId    String?   @map("target_user_id") // User affected
  branchId        String?   @map("branch_id") // Branch context
  roleId          String?   @map("role_id") // Role involved
  details         Json      @default("{}") // Before/after, reason, etc.
  ipAddress       String?   @map("ip_address")
  userAgent       String?   @map("user_agent")
  createdAt       DateTime  @default(now()) @map("created_at")

  // Relations
  tenant          Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  actor           User      @relation("AuditActor", fields: [actorId], references: [id])
  targetUser      User?     @relation("AuditTarget", fields: [targetUserId], references: [id])
  branch          Branch?   @relation(fields: [branchId], references: [id])
  role            Role?     @relation(fields: [roleId], references: [id])

  @@index([tenantId, createdAt])
  @@index([actorId])
  @@index([targetUserId])
  @@index([branchId])
  @@map("user_management_audit")
}
```

### 3.3 Updated Role Definitions

**Corporate Roles (scope: CORPORATE):**

| Role | Permissions | Branch Access |
|------|-------------|---------------|
| Corporate Admin | All resources, all branches | All branches |
| National Sales Director | Read all, manage deals/contacts | All branches (read/write) |
| IT Administrator | User management, settings | All branches (admin) |
| Finance Manager | Billing, reports, read-only CRM | All branches (read-only) |

**Branch Roles (scope: BRANCH):**

| Role | Permissions | Branch Access |
|------|-------------|---------------|
| Branch Manager | All resources in branch, invite branch users | Assigned branch only |
| Sales Manager | Manage deals/contacts, assign leads | Assigned branch only |
| F&I Manager | Deals, quotes, finance products | Assigned branch only |
| Sales Consultant | Create/update contacts/deals | Assigned branch only |
| Service Advisor | Service tickets, activities | Assigned branch only |
| Receptionist | Read contacts, create activities | Assigned branch only |

**Permission Structure with Scoping:**

```typescript
interface RolePermissions {
  scope: 'CORPORATE' | 'BRANCH';
  permissions: {
    [resource: string]: {
      actions: string[];
      branchScope?: 'OWN' | 'ALL' | 'ASSIGNED'; // NEW
    };
  };
}

// Example: Branch Manager
{
  scope: 'BRANCH',
  permissions: {
    contacts: { actions: ['read', 'create', 'update', 'delete'], branchScope: 'OWN' },
    deals: { actions: ['read', 'create', 'update', 'delete'], branchScope: 'OWN' },
    users: { actions: ['read', 'invite'], branchScope: 'OWN' },
    settings: { actions: ['read'] }
  }
}

// Example: Corporate Admin
{
  scope: 'CORPORATE',
  permissions: {
    contacts: { actions: ['read', 'create', 'update', 'delete'], branchScope: 'ALL' },
    deals: { actions: ['read', 'create', 'update', 'delete'], branchScope: 'ALL' },
    users: { actions: ['read', 'create', 'update', 'delete', 'invite'], branchScope: 'ALL' },
    branches: { actions: ['read', 'create', 'update', 'delete'] },
    settings: { actions: ['read', 'update'] }
  }
}
```

### 3.4 Delegated User Invitation Flow

**Scenario 1: Corporate Admin invites Branch Manager**

```typescript
// Request
POST /api/tenants/members/invite
{
  email: "manager@group1auto.com",
  firstName: "Sarah",
  lastName: "Johnson",
  roleId: "role-branch-manager-uuid",
  branchIds: ["branch-jhb-north-uuid"] // Assign to branch
}

// Process
1. Verify current user has CORPORATE scope or users:invite permission
2. Verify role scope matches branch assignment:
   - BRANCH role requires at least one branchId
   - CORPORATE role should not have branchIds
3. Create User (if new)
4. Create TenantUser with invitedBy = currentUserId
5. Create BranchUser record linking user to branch(es)
6. Log audit: USER_INVITED, USER_BRANCH_ASSIGNED
7. Send invitation email with branch context
```

**Scenario 2: Branch Manager invites Sales Consultant**

```typescript
// Request
POST /api/tenants/members/invite
{
  email: "consultant@group1auto.com",
  firstName: "John",
  lastName: "Smith",
  roleId: "role-sales-consultant-uuid",
  branchIds: ["branch-jhb-north-uuid"]
}

// Process
1. Verify current user is Branch Manager for branch-jhb-north
2. Verify roleId has BRANCH scope (cannot invite CORPORATE roles)
3. Verify branchIds contains ONLY branches user manages
4. Create User (if new)
5. Create TenantUser with:
   - invitedBy = currentUserId
   - invitedFromBranchId = "branch-jhb-north-uuid"
6. Create BranchUser for branch-jhb-north only
7. Log audit: USER_INVITED with branch context
8. Send invitation email
```

**Scenario 3: Branch Manager attempts to invite Corporate Admin (BLOCKED)**

```typescript
// Request
POST /api/tenants/members/invite
{
  email: "admin@group1auto.com",
  roleId: "role-corporate-admin-uuid" // CORPORATE scope
}

// Response: 403 Forbidden
{
  error: "ForbiddenError",
  message: "Branch managers can only invite users with BRANCH scope roles"
}
```

**Delegation Rules:**

| Inviter Role | Can Invite | Branch Assignment |
|--------------|-----------|-------------------|
| Corporate Admin | Any role, any branch | Can assign to any branch |
| Branch Manager | BRANCH roles only | Can assign to managed branch only |
| Sales Manager | Cannot invite | N/A |
| Standard User | Cannot invite | N/A |

### 3.5 Permission Checking with Branch Scoping

**Updated Permission Middleware:**

```typescript
// backend/src/middleware/requirePermission.ts

interface BranchContext {
  userBranches: string[]; // Branch IDs user belongs to
  isCorporate: boolean;   // True if user has CORPORATE scope role
}

export function requirePermission(
  resource: string,
  action: string,
  branchScopeRequired: 'OWN' | 'ALL' | 'ANY' = 'ANY'
) {
  return async function (request: FastifyRequest, _reply: FastifyReply) {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required');
    }

    const role = request.tenantUser.role;
    const permissions = role.permissions as Record<string, any>;

    // Check if user has the base permission
    if (!hasPermission(permissions, resource, action)) {
      throw new ForbiddenError(`No permission to ${action} ${resource}`);
    }

    // Load user's branch context
    const branchContext = await loadBranchContext(request.user.userId, request.tenant.id);

    // If role is CORPORATE scope, bypass branch checks
    if (role.scope === 'CORPORATE') {
      request.branchContext = { isCorporate: true, userBranches: [] };
      return;
    }

    // For BRANCH scope roles, verify branch access
    const resourcePermission = permissions[resource];
    const requiredBranchScope = resourcePermission?.branchScope || 'OWN';

    if (requiredBranchScope === 'OWN' && branchContext.userBranches.length === 0) {
      throw new ForbiddenError('User must be assigned to a branch');
    }

    // Attach branch context to request for query filtering
    request.branchContext = {
      isCorporate: false,
      userBranches: branchContext.userBranches
    };
  };
}

// Helper function
async function loadBranchContext(userId: string, tenantId: string): Promise<BranchContext> {
  const branchUsers = await prisma.branchUser.findMany({
    where: { userId },
    include: { branch: { where: { tenantId } } }
  });

  return {
    isCorporate: false,
    userBranches: branchUsers.map(bu => bu.branchId)
  };
}
```

**Data Query Filtering:**

```typescript
// Example: Fetching deals with branch filtering
export async function listDeals(tenantId: string, branchContext: BranchContext) {
  const whereClause: any = { tenantId };

  // If not corporate user, filter by branch
  if (!branchContext.isCorporate && branchContext.userBranches.length > 0) {
    whereClause.branchId = { in: branchContext.userBranches };
  }

  return prisma.deal.findMany({
    where: whereClause,
    include: { contact: true, company: true }
  });
}
```

**Row-Level Security Considerations:**

All CRM resources (Contact, Company, Deal, Activity, etc.) need:

```prisma
model Contact {
  // ... existing fields ...
  branchId  String?  @map("branch_id") // NULL for corporate-created records

  // Relations
  branch    Branch?  @relation(fields: [branchId], references: [id])

  @@index([branchId])
}

model Deal {
  // ... existing fields ...
  branchId  String?  @map("branch_id")
  branch    Branch?  @relation(fields: [branchId], references: [id])
  @@index([branchId])
}

// Similar for Company, Activity, Quote, etc.
```

**Migration Strategy:**
- Existing records get `branchId = NULL` (corporate records)
- New records auto-assign to user's primary branch
- Corporate users can choose branch when creating records

### 3.6 SSO / SAML Integration Architecture

**SAML Flow for Group1 Auto:**

```mermaid
sequenceDiagram
    participant User
    participant ZorahCRM as Zorah CRM (SP)
    participant AzureAD as Azure AD (IdP)
    participant Database

    User->>ZorahCRM: Click "Sign in with SSO"
    ZorahCRM->>AzureAD: Redirect to IdP with SAML AuthnRequest
    AzureAD->>User: Show login page
    User->>AzureAD: Enter credentials
    AzureAD->>AzureAD: Authenticate user
    AzureAD->>ZorahCRM: POST SAML Response with assertion
    ZorahCRM->>ZorahCRM: Verify signature, extract attributes
    ZorahCRM->>Database: Check if user exists
    alt User doesn't exist (JIT)
        ZorahCRM->>Database: Create User from SAML attributes
        ZorahCRM->>Database: Assign to branch from assertion
        ZorahCRM->>Database: Grant role from assertion
    else User exists
        ZorahCRM->>Database: Update last login
        ZorahCRM->>Database: Sync branch/role if changed
    end
    ZorahCRM->>Database: Create session
    ZorahCRM->>User: Redirect to app with auth token
```

**SAML Attribute Mapping:**

```xml
<!-- Azure AD sends these attributes in SAML assertion -->
<saml:AttributeStatement>
  <saml:Attribute Name="http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress">
    <saml:AttributeValue>john.smith@group1auto.com</saml:AttributeValue>
  </saml:Attribute>
  <saml:Attribute Name="http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname">
    <saml:AttributeValue>John</saml:AttributeValue>
  </saml:Attribute>
  <saml:Attribute Name="http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname">
    <saml:AttributeValue>Smith</saml:AttributeValue>
  </saml:Attribute>

  <!-- Custom attributes for branch and role -->
  <saml:Attribute Name="branch">
    <saml:AttributeValue>JHB-N</saml:AttributeValue>
  </saml:Attribute>
  <saml:Attribute Name="role">
    <saml:AttributeValue>Sales Manager</saml:AttributeValue>
  </saml:Attribute>

  <!-- Optional: Group membership -->
  <saml:Attribute Name="http://schemas.microsoft.com/ws/2008/06/identity/claims/groups">
    <saml:AttributeValue>Branch-JHB-N-Managers</saml:AttributeValue>
    <saml:AttributeValue>All-Sales-Staff</saml:AttributeValue>
  </saml:Attribute>
</saml:AttributeStatement>
```

**Mapping Configuration (stored per tenant):**

```typescript
interface SamlConfiguration {
  tenantId: string;
  enabled: boolean;

  // IdP details
  idpEntityId: string;
  idpSsoUrl: string;
  idpCertificate: string; // X.509 cert for signature verification

  // SP details
  spEntityId: string; // e.g., "https://app.zorahcrm.com/saml/group1auto"
  spAssertionConsumerUrl: string;

  // Attribute mapping
  attributeMapping: {
    email: string;      // "emailaddress"
    firstName: string;  // "givenname"
    lastName: string;   // "surname"
    branch: string;     // "branch"
    role: string;       // "role"
  };

  // Branch mapping (SAML branch code → Zorah branch ID)
  branchMapping: {
    [samlBranchCode: string]: string; // { "JHB-N": "uuid-jhb-north" }
  };

  // Role mapping (SAML role name → Zorah role ID)
  roleMapping: {
    [samlRoleName: string]: string; // { "Sales Manager": "uuid-sales-manager-role" }
  };

  // JIT provisioning settings
  jitProvisioning: {
    enabled: boolean;
    autoAssignBranch: boolean; // Auto-assign based on SAML attribute
    autoAssignRole: boolean;   // Auto-assign based on SAML attribute
    defaultRoleId?: string;    // Fallback if mapping fails
  };
}
```

**Implementation Roadmap:**

Phase 1 (Foundation):
- Add SAML library: `@node-saml/node-saml` or `passport-saml`
- Create `/auth/saml/login` and `/auth/saml/callback` endpoints
- Implement signature verification and assertion parsing
- Store SAML config per tenant

Phase 2 (JIT Provisioning):
- Extract attributes from SAML assertion
- Map branch/role using tenant config
- Create/update user automatically
- Handle mapping errors gracefully

Phase 3 (Advanced):
- Support multiple IdPs per tenant (Azure AD, Okta, Google Workspace)
- Group-based role assignment
- Dynamic branch assignment based on IdP groups
- SCIM for directory sync (optional)

### 3.7 Audit Trail Implementation

**Audit Service:**

```typescript
// backend/src/services/audit.service.ts

export class AuditService {
  async logUserManagement(params: {
    tenantId: string;
    action: UserManagementAction;
    actorId: string;
    targetUserId?: string;
    branchId?: string;
    roleId?: string;
    details?: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    await prisma.userManagementAudit.create({
      data: {
        tenantId: params.tenantId,
        action: params.action,
        actorId: params.actorId,
        targetUserId: params.targetUserId,
        branchId: params.branchId,
        roleId: params.roleId,
        details: params.details || {},
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
    });
  }

  async getAuditLog(
    tenantId: string,
    filters: {
      actorId?: string;
      targetUserId?: string;
      branchId?: string;
      actions?: UserManagementAction[];
      fromDate?: Date;
      toDate?: Date;
    },
    pagination: { page: number; limit: number }
  ): Promise<{ logs: UserManagementAudit[]; total: number }> {
    const whereClause: any = { tenantId };

    if (filters.actorId) whereClause.actorId = filters.actorId;
    if (filters.targetUserId) whereClause.targetUserId = filters.targetUserId;
    if (filters.branchId) whereClause.branchId = filters.branchId;
    if (filters.actions) whereClause.action = { in: filters.actions };
    if (filters.fromDate || filters.toDate) {
      whereClause.createdAt = {};
      if (filters.fromDate) whereClause.createdAt.gte = filters.fromDate;
      if (filters.toDate) whereClause.createdAt.lte = filters.toDate;
    }

    const [logs, total] = await Promise.all([
      prisma.userManagementAudit.findMany({
        where: whereClause,
        include: {
          actor: { select: { firstName: true, lastName: true, email: true } },
          targetUser: { select: { firstName: true, lastName: true, email: true } },
          branch: { select: { name: true, code: true } },
          role: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      prisma.userManagementAudit.count({ where: whereClause }),
    ]);

    return { logs, total };
  }
}
```

**Example Audit Log Entries:**

```json
// User invited
{
  "action": "USER_INVITED",
  "actorId": "uuid-branch-manager",
  "targetUserId": "uuid-new-sales-consultant",
  "branchId": "uuid-jhb-north",
  "roleId": "uuid-sales-consultant-role",
  "details": {
    "email": "consultant@group1auto.com",
    "firstName": "John",
    "lastName": "Smith",
    "roleName": "Sales Consultant",
    "branchName": "Johannesburg North"
  },
  "ipAddress": "102.165.45.23",
  "createdAt": "2026-01-21T10:30:00Z"
}

// Role changed
{
  "action": "USER_ROLE_CHANGED",
  "actorId": "uuid-corporate-admin",
  "targetUserId": "uuid-sales-consultant",
  "branchId": "uuid-jhb-north",
  "details": {
    "previousRole": { "id": "uuid-sales-consultant", "name": "Sales Consultant" },
    "newRole": { "id": "uuid-sales-manager", "name": "Sales Manager" },
    "reason": "Promoted to Sales Manager"
  },
  "createdAt": "2026-01-21T14:15:00Z"
}

// User transferred to different branch
{
  "action": "USER_BRANCH_ASSIGNED",
  "actorId": "uuid-hr-admin",
  "targetUserId": "uuid-sales-manager",
  "branchId": "uuid-cape-town",
  "details": {
    "previousBranches": ["uuid-jhb-north"],
    "newBranches": ["uuid-cape-town"],
    "reason": "Relocated to Cape Town branch"
  },
  "createdAt": "2026-02-01T09:00:00Z"
}
```

---

## Part 4: API Endpoints

### 4.1 Branch Management

```typescript
// Branch CRUD
POST   /api/branches                    // Create branch (Corporate Admin only)
GET    /api/branches                    // List all branches (with filtering)
GET    /api/branches/:id                // Get branch details
PATCH  /api/branches/:id                // Update branch
DELETE /api/branches/:id                // Delete branch (if no users)

// Branch user assignment
POST   /api/branches/:id/users          // Assign user(s) to branch
DELETE /api/branches/:id/users/:userId  // Remove user from branch
GET    /api/branches/:id/users          // List branch members
```

**Example Requests:**

```bash
# Create branch
POST /api/branches
{
  "name": "Johannesburg North",
  "code": "JHB-N",
  "address": "123 Main Road, Johannesburg",
  "phone": "+27 11 123 4567",
  "email": "jhbnorth@group1auto.com",
  "managerId": "uuid-branch-manager"
}

# List branches (filtered by user's access)
GET /api/branches?includeInactive=false

# Response
{
  "branches": [
    {
      "id": "uuid-jhb-north",
      "name": "Johannesburg North",
      "code": "JHB-N",
      "manager": { "id": "...", "name": "Sarah Johnson" },
      "userCount": 12,
      "isActive": true
    }
  ]
}
```

### 4.2 User Management (Updated)

```typescript
// User invitation (branch-aware)
POST   /api/tenants/members/invite
{
  "email": "user@example.com",
  "firstName": "John",
  "lastName": "Smith",
  "roleId": "uuid-sales-consultant-role",
  "branchIds": ["uuid-jhb-north"]  // NEW: Required for BRANCH roles
}

// List tenant members (filtered by delegated access)
GET    /api/tenants/members
Query params:
  - branchId: Filter by branch (optional)
  - roleId: Filter by role (optional)
  - includeInactive: Include deactivated users (default: false)

// Response: Members filtered by current user's access
// - Corporate users see all members
// - Branch managers see only their branch members

// Update member role (delegated access enforced)
PATCH  /api/tenants/members/:userId/role
{
  "roleId": "uuid-new-role-id"
}

// Assign/remove user to/from branch
POST   /api/tenants/members/:userId/branches
{
  "branchIds": ["uuid-jhb-north", "uuid-jhb-south"],
  "isPrimary": "uuid-jhb-north" // Primary branch for multi-branch user
}

// Remove member (soft delete or hard delete)
DELETE /api/tenants/members/:userId
Query params:
  - force: Hard delete (default: false, soft deactivate)
```

### 4.3 Role Management (Updated)

```typescript
// Create custom role (specify scope)
POST   /api/roles
{
  "name": "Regional Sales Director",
  "description": "Oversees multiple branches",
  "scope": "CORPORATE",  // NEW: 'CORPORATE' or 'BRANCH'
  "permissions": {
    "contacts": { "actions": ["read", "create", "update"], "branchScope": "ALL" },
    "deals": { "actions": ["read", "create", "update"], "branchScope": "ALL" }
  }
}

// List roles (filtered by scope if branch manager)
GET    /api/roles
Query params:
  - scope: Filter by CORPORATE or BRANCH

// Response: Branch managers see only BRANCH-scoped roles
```

### 4.4 Audit Log

```typescript
// Get audit log (filtered by access)
GET    /api/audit/user-management
Query params:
  - actorId: Filter by who performed action
  - targetUserId: Filter by affected user
  - branchId: Filter by branch
  - actions: Comma-separated list of actions
  - fromDate: Start date (ISO 8601)
  - toDate: End date (ISO 8601)
  - page: Page number (default: 1)
  - limit: Items per page (default: 50)

// Response
{
  "logs": [
    {
      "id": "uuid",
      "action": "USER_INVITED",
      "actor": { "name": "Sarah Johnson", "email": "sarah@..." },
      "targetUser": { "name": "John Smith", "email": "john@..." },
      "branch": { "name": "Johannesburg North", "code": "JHB-N" },
      "role": { "name": "Sales Consultant" },
      "details": { ... },
      "createdAt": "2026-01-21T10:30:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 234,
    "pages": 5
  }
}

// Export audit log (Corporate Admin only)
GET    /api/audit/user-management/export
Query params: Same as above
Response: CSV file download
```

### 4.5 SSO/SAML Endpoints

```typescript
// SAML configuration (Corporate Admin only)
GET    /api/auth/saml/config           // Get current SAML config
PUT    /api/auth/saml/config           // Update SAML config
POST   /api/auth/saml/test-connection  // Test SAML connection

// SAML authentication flow
GET    /api/auth/saml/login            // Initiate SSO login
POST   /api/auth/saml/callback         // SAML assertion consumer service
GET    /api/auth/saml/metadata         // Service Provider metadata (XML)

// Example config update
PUT /api/auth/saml/config
{
  "enabled": true,
  "idpEntityId": "https://sts.windows.net/tenant-id/",
  "idpSsoUrl": "https://login.microsoftonline.com/tenant-id/saml2",
  "idpCertificate": "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----",
  "attributeMapping": {
    "email": "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress",
    "firstName": "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname",
    "lastName": "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname",
    "branch": "branch",
    "role": "role"
  },
  "branchMapping": {
    "JHB-N": "uuid-jhb-north",
    "JHB-S": "uuid-jhb-south",
    "CPT": "uuid-cape-town"
  },
  "roleMapping": {
    "Sales Manager": "uuid-sales-manager-role",
    "Sales Consultant": "uuid-sales-consultant-role"
  },
  "jitProvisioning": {
    "enabled": true,
    "autoAssignBranch": true,
    "autoAssignRole": true,
    "defaultRoleId": "uuid-user-role"
  }
}
```

---

## Part 5: UI Requirements

### 5.1 Branch Management Screen

**Location:** Settings → Organization → Branches

**Features:**

1. **Branch List View:**
   - Table: Name, Code, Manager, Users Count, Status, Actions
   - Filters: Active/Inactive, Search by name/code
   - Actions: Edit, Deactivate, Delete (if no users)
   - "Add Branch" button (Corporate Admin only)

2. **Branch Detail Page:**
   - Branch info: Name, code, address, contact details
   - Manager assignment dropdown
   - Branch settings (business hours, timezone, etc.)
   - Members list with Add/Remove buttons
   - Activity/deals stats for the branch

3. **Branch Member Management:**
   - Search and filter users
   - Bulk actions: Assign multiple users, transfer users
   - Role assignment per user
   - Multi-branch assignment UI (checkboxes with primary indicator)

**Access Control:**
- Corporate users: See and manage all branches
- Branch managers: See and manage only their assigned branch

### 5.2 User Management Screen (Updated)

**Location:** Settings → Team → Members

**Features:**

1. **Member List View (Updated):**
   - Table columns: Name, Email, Role, Branch(es), Status, Last Login, Actions
   - Branch filter dropdown (shows branches accessible to current user)
   - Role filter dropdown
   - "Invite User" button
   - Inline actions: Edit Role, Manage Branches, Deactivate, Remove

2. **Invite User Modal (Updated):**
   ```
   ┌─────────────────────────────────────┐
   │ Invite User                    [X]  │
   ├─────────────────────────────────────┤
   │ Email: [________________]           │
   │ First Name: [___________]           │
   │ Last Name: [____________]           │
   │                                     │
   │ Role: [Select Role ▼]               │
   │ (Shows only roles user can assign)  │
   │                                     │
   │ Branch Assignment:                  │
   │ [✓] Johannesburg North (Primary)    │
   │ [ ] Johannesburg South              │
   │ [ ] Cape Town                       │
   │                                     │
   │ (Branch managers see only their     │
   │  branches)                          │
   │                                     │
   │        [Cancel]  [Send Invitation]  │
   └─────────────────────────────────────┘
   ```

3. **User Detail Panel:**
   - User info and avatar
   - Branch assignments with primary indicator
   - Role history (audit log)
   - Login activity
   - Actions: Edit Role, Transfer Branch, Deactivate

**Access Control:**
- Corporate users: See all members, all branches
- Branch managers: See only their branch members, limited actions

### 5.3 Role Management Screen (Updated)

**Location:** Settings → Team → Roles

**Features:**

1. **Role List View (Updated):**
   - System roles (read-only)
   - Custom roles (editable)
   - Role scope indicator: [Corporate] or [Branch]
   - Member count per role
   - "Create Role" button (Admin only)

2. **Role Editor (Updated):**
   ```
   ┌─────────────────────────────────────┐
   │ Create Custom Role            [X]   │
   ├─────────────────────────────────────┤
   │ Role Name: [___________________]    │
   │ Description: [________________]     │
   │                                     │
   │ Scope:                              │
   │ ( ) Corporate - Access all branches │
   │ (•) Branch - Restricted to assigned │
   │              branches               │
   │                                     │
   │ Permissions:                        │
   │ Contacts                            │
   │   [✓] Read  [✓] Create  [✓] Update │
   │   [ ] Delete  [ ] Import  [ ] Export│
   │                                     │
   │ Deals                               │
   │   [✓] Read  [✓] Create  [✓] Update │
   │   [ ] Delete                        │
   │                                     │
   │ ...                                 │
   │                                     │
   │        [Cancel]  [Create Role]      │
   └─────────────────────────────────────┘
   ```

**Scope Indicator:**
- Clear visual distinction between Corporate and Branch roles
- Tooltip explaining scope implications
- Branch managers can only see and assign Branch roles

### 5.4 Audit Log Screen

**Location:** Settings → Security → Audit Log

**Features:**

1. **Audit Log List View:**
   - Table: Timestamp, Action, Actor, Target User, Branch, Details, IP
   - Filters: Date range, action type, actor, branch
   - Export button (CSV)
   - Pagination

2. **Audit Entry Detail:**
   - Expandable row showing full details JSON
   - Before/after comparison for role changes
   - Links to user/branch profiles

**Access Control:**
- Corporate admins: See all audit logs
- Branch managers: See only their branch audit logs
- Standard users: No access

### 5.5 SSO Configuration Screen

**Location:** Settings → Security → Single Sign-On

**Features:**

1. **SSO Setup Wizard:**
   - Enable/disable SSO toggle
   - IdP selection: Azure AD, Okta, Google Workspace, Custom SAML
   - Metadata upload or manual configuration
   - Attribute mapping configuration
   - Branch/role mapping tables
   - Test connection button

2. **Branch Mapping Table:**
   ```
   SAML Branch Code → Zorah Branch
   ─────────────────────────────────
   JHB-N            → Johannesburg North [✓]
   JHB-S            → Johannesburg South [✓]
   CPT              → Cape Town [✓]
   [+ Add Mapping]
   ```

3. **Role Mapping Table:**
   ```
   SAML Role        → Zorah Role
   ─────────────────────────────────
   Sales Manager    → Sales Manager [✓]
   Sales Consultant → Sales Consultant [✓]
   F&I Manager      → F&I Manager [✓]
   [+ Add Mapping]
   ```

4. **JIT Provisioning Settings:**
   - Enable JIT provisioning checkbox
   - Auto-assign branch checkbox
   - Auto-assign role checkbox
   - Default role dropdown (fallback)

**Access Control:**
- Corporate Admin only

---

## Part 6: Migration Path

### 6.1 Database Migration Strategy

**Phase 1: Add New Tables (Non-Breaking)**

```bash
# Create migration
npx prisma migrate dev --name add_branch_hierarchy

# Migration includes:
# - Create branches table
# - Create branch_users table
# - Add scope column to roles (default: BRANCH)
# - Add invitedFromBranchId to tenant_users
# - Create user_management_audit table
```

**Phase 2: Backfill Existing Data**

```typescript
// Migration script: migrate-existing-users.ts

async function backfillBranches() {
  // Create a default "Head Office" branch for each tenant
  const tenants = await prisma.tenant.findMany();

  for (const tenant of tenants) {
    const headOfficeBranch = await prisma.branch.create({
      data: {
        tenantId: tenant.id,
        name: "Head Office",
        code: "HQ",
        isActive: true,
      },
    });

    // Assign all existing users to Head Office branch
    const tenantUsers = await prisma.tenantUser.findMany({
      where: { tenantId: tenant.id },
    });

    for (const tenantUser of tenantUsers) {
      await prisma.branchUser.create({
        data: {
          branchId: headOfficeBranch.id,
          userId: tenantUser.userId,
          isPrimary: true,
        },
      });
    }

    console.log(`Migrated ${tenantUsers.length} users for tenant ${tenant.name}`);
  }
}

async function updateRoleScopes() {
  // Set Owner and Admin roles to CORPORATE scope
  await prisma.role.updateMany({
    where: { name: { in: ['Owner', 'Admin'] } },
    data: { scope: 'CORPORATE' },
  });

  // All other roles remain BRANCH scope (default)
  console.log('Updated role scopes');
}
```

**Phase 3: Enable Branch Filtering (Gradual Rollout)**

```typescript
// Feature flag in tenant.featureFlags
{
  "branchHierarchy": {
    "enabled": false,  // Disabled by default
    "enabledAt": null,
    "enabledBy": null
  }
}

// Code checks feature flag before applying branch filtering
if (tenant.featureFlags.branchHierarchy?.enabled) {
  // Apply branch filtering
} else {
  // Legacy behavior (no filtering)
}
```

**Phase 4: Tenant-by-Tenant Enablement**

1. Group1 Auto pilots the feature
2. Test thoroughly with real data
3. Document any issues
4. Gradually enable for other multi-location tenants
5. Eventually make it default for all tenants

### 6.2 Backward Compatibility

**Ensuring Existing Functionality Doesn't Break:**

1. **Default Branch Assignment:**
   - All users get assigned to "Head Office" branch during migration
   - Existing queries continue to work (no branch filtering until feature enabled)

2. **Permission Checking:**
   - Old permission middleware still works
   - New middleware is additive (doesn't remove existing checks)
   - CORPORATE scope roles bypass branch checks (preserves Owner/Admin behavior)

3. **API Backward Compatibility:**
   - Old invite endpoint works (auto-assigns to Head Office branch)
   - New `branchIds` parameter is optional
   - Response includes branch info but doesn't break existing consumers

4. **Feature Flags:**
   - Branch filtering disabled by default
   - Audit logging happens even if feature disabled (forward compatibility)
   - SSO remains optional feature

### 6.3 Rollback Plan

**If Issues Arise:**

1. **Database Rollback:**
   - Migrations are reversible
   - `prisma migrate reset` available in development
   - Production rollback via Prisma Studio or manual SQL

2. **Feature Flag Disable:**
   - Instant disable via tenant settings
   - Reverts to legacy behavior without code deployment

3. **Data Integrity:**
   - All new tables have proper foreign keys with ON DELETE CASCADE
   - Deleting a branch reassigns users to Head Office (safeguard)
   - Audit logs are append-only (never deleted)

---

## Part 7: Security Considerations

### 7.1 Privilege Escalation Prevention

**Threat:** Branch Manager attempts to invite Corporate-level admin

**Mitigation:**
- Strict role scope validation on invite endpoint
- Cannot assign role with higher scope than inviter's role
- Cannot assign user to branches not managed by inviter
- Audit log records attempted violations

**Code Example:**

```typescript
async function validateInvitePermissions(
  inviter: TenantUser,
  targetRoleId: string,
  targetBranchIds: string[]
): Promise<void> {
  const targetRole = await prisma.role.findUnique({ where: { id: targetRoleId } });

  // Check 1: Cannot invite CORPORATE role if inviter is BRANCH
  if (inviter.role.scope === 'BRANCH' && targetRole.scope === 'CORPORATE') {
    throw new ForbiddenError('Branch users cannot invite corporate-level roles');
  }

  // Check 2: Cannot assign to branches not managed
  if (inviter.role.scope === 'BRANCH') {
    const inviterBranches = await prisma.branchUser.findMany({
      where: { userId: inviter.userId },
    });
    const inviterBranchIds = inviterBranches.map(bu => bu.branchId);

    const invalidBranches = targetBranchIds.filter(bid => !inviterBranchIds.includes(bid));
    if (invalidBranches.length > 0) {
      throw new ForbiddenError('Cannot assign users to branches you do not manage');
    }
  }
}
```

### 7.2 Data Isolation

**Threat:** Branch user queries data from other branches

**Mitigation:**
- Middleware enforces branch filtering on all queries
- Database queries always include branch WHERE clause for BRANCH-scoped users
- CORPORATE-scoped users explicitly bypass filtering
- No client-side filtering (all filtering server-side)

**Code Example:**

```typescript
// Centralized query builder
export function buildBranchFilteredQuery(
  baseWhere: any,
  branchContext: BranchContext
): any {
  if (branchContext.isCorporate) {
    // Corporate users see everything
    return baseWhere;
  }

  // Branch users see only their branches
  return {
    ...baseWhere,
    branchId: { in: branchContext.userBranches },
  };
}

// Usage in service
const deals = await prisma.deal.findMany({
  where: buildBranchFilteredQuery(
    { tenantId, status: 'open' },
    request.branchContext
  ),
});
```

### 7.3 Audit Trail Immutability

**Threat:** Admin modifies audit logs to hide actions

**Mitigation:**
- Audit logs are append-only (no UPDATE or DELETE operations)
- Separate database user with INSERT-only permissions (future)
- Regular backups of audit logs
- Audit log exports for external archival

### 7.4 SSO Security

**Threat:** SAML assertion forgery or replay attacks

**Mitigation:**
- Signature verification using IdP's X.509 certificate
- Assertion expiry validation (NotOnOrAfter)
- Replay attack prevention (store assertion IDs with TTL)
- Enforce HTTPS for all SAML endpoints
- Validate Audience restriction (must match SP entity ID)

**Code Example:**

```typescript
import { SAML } from '@node-saml/node-saml';

async function validateSamlAssertion(
  samlResponse: string,
  config: SamlConfiguration
): Promise<SamlProfile> {
  const saml = new SAML({
    entryPoint: config.idpSsoUrl,
    cert: config.idpCertificate,
    issuer: config.spEntityId,
    callbackUrl: config.spAssertionConsumerUrl,
  });

  // Verify signature and extract profile
  const { profile } = await saml.validatePostResponse({ SAMLResponse: samlResponse });

  // Check assertion ID for replay attack
  const assertionId = profile.ID;
  const exists = await redis.get(`saml:assertion:${assertionId}`);
  if (exists) {
    throw new SecurityError('SAML assertion replay detected');
  }

  // Store assertion ID with 5-minute TTL
  await redis.setex(`saml:assertion:${assertionId}`, 300, '1');

  return profile;
}
```

### 7.5 Session Management

**Threat:** Stolen session tokens used from different branch

**Mitigation:**
- Session tokens include branch context
- Session validation checks if user still has access to branch
- IP address change triggers re-authentication (optional)
- Session revocation on role/branch change

**Enhanced Session Model:**

```typescript
interface EnhancedSession {
  userId: string;
  tenantId: string;
  branchIds: string[]; // Branches user can access
  roleScope: 'CORPORATE' | 'BRANCH';
  createdAt: Date;
  lastActivityAt: Date;
  ipAddress: string;
  userAgent: string;
}

// Validate session on each request
async function validateSession(sessionToken: string): Promise<EnhancedSession> {
  const session = await getSession(sessionToken);

  // Verify user still has access to branches
  const currentBranches = await prisma.branchUser.findMany({
    where: { userId: session.userId },
  });

  const currentBranchIds = currentBranches.map(bu => bu.branchId);
  const hasChanges = !arraysEqual(session.branchIds, currentBranchIds);

  if (hasChanges) {
    // Branch access changed, refresh session
    session.branchIds = currentBranchIds;
    await updateSession(sessionToken, session);
  }

  return session;
}
```

---

## Part 8: Implementation Checklist

### Phase 1: Foundation (2-3 weeks)

- [ ] Database schema changes (Branch, BranchUser, audit tables)
- [ ] Migration scripts (backfill existing data)
- [ ] Update Role model with scope field
- [ ] Branch CRUD API endpoints
- [ ] Branch management UI (Settings → Branches)
- [ ] Unit tests for branch data access

### Phase 2: Delegated Administration (2-3 weeks)

- [ ] Update permission middleware with branch filtering
- [ ] Update user invitation flow (branch assignment)
- [ ] Update role assignment flow (scope validation)
- [ ] Branch-aware data query filtering
- [ ] User management UI updates (branch filters, assignment)
- [ ] Audit logging service implementation
- [ ] Audit log UI (Settings → Security → Audit Log)

### Phase 3: Role Scoping (1-2 weeks)

- [ ] Role scope validation (CORPORATE vs BRANCH)
- [ ] Update role CRUD to support scope
- [ ] Role management UI updates (scope selector)
- [ ] Permission checks enforce scope boundaries
- [ ] Integration tests for delegated admin scenarios

### Phase 4: SSO/SAML (3-4 weeks)

- [ ] SAML library integration (@node-saml/node-saml)
- [ ] SAML configuration API (per-tenant)
- [ ] SAML authentication endpoints (login, callback)
- [ ] JIT provisioning logic (attribute mapping)
- [ ] Branch/role mapping from SAML attributes
- [ ] SSO configuration UI (Settings → Security → SSO)
- [ ] SAML security hardening (replay attack prevention)
- [ ] Test with Azure AD, Okta

### Phase 5: Polish & Production (1-2 weeks)

- [ ] Feature flag implementation (gradual rollout)
- [ ] Comprehensive documentation (admin guide, developer docs)
- [ ] Performance testing (large tenant with many branches)
- [ ] Security audit (penetration testing)
- [ ] Load testing for SSO endpoints
- [ ] Group1 Auto pilot program
- [ ] Feedback collection and iteration
- [ ] General availability rollout

**Total Estimated Timeline:** 10-15 weeks (2.5-4 months)

---

## Part 9: Success Metrics

### Quantitative Metrics

1. **User Adoption:**
   - Number of tenants using branch hierarchy
   - Number of branches created per tenant
   - Number of branch managers actively inviting users

2. **Delegation Effectiveness:**
   - Percentage of user invites performed by branch managers (vs corporate)
   - Average time from invitation to first login
   - Reduction in corporate admin workload (measured by user management actions)

3. **Performance:**
   - API response time for branch-filtered queries (< 200ms p95)
   - SSO login time (< 3 seconds end-to-end)
   - Audit log query performance (< 500ms for 100k records)

4. **Security:**
   - Zero privilege escalation incidents
   - Zero data leakage across branches
   - Audit log coverage (100% of user management actions)

### Qualitative Metrics

1. **User Feedback:**
   - Branch manager satisfaction with delegated admin capabilities
   - Ease of use for branch assignment and role management
   - SSO integration feedback from enterprise clients

2. **Compliance:**
   - Audit log sufficiency for SOC2 compliance
   - GDPR/POPIA compliance for user data access tracking

---

## Appendix: Industry Sources

### Enterprise Access Management
- [Top 11 Enterprise Access Management Solutions In 2026](https://www.zluri.com/blog/enterprise-access-management-systems)
- [What is an Organizational Unit (OU) in Active Directory?](https://www.lepide.com/blog/what-is-an-ou-in-active-directory/)
- [Organizational Structure Guide for 2026](https://www.onedirectory.com/blog/organizational-structure-guide/)

### Delegated Administration
- [SaaS User Management: A Comprehensive Guide for 2026](https://www.zluri.com/blog/saas-user-management)
- [Better User Management with Delegated Admin Dashboard](https://auth0.com/blog/delegated-admin-v2/)
- [Delegated Administration: How to Save Time Managing SaaS](https://www.avepoint.com/blog/manage/delegated-administration)

### RBAC Best Practices
- [Role-Based Access Control Best Practices for 2026](https://www.techprescient.com/blogs/role-based-access-control-best-practices/)
- [Role-Based Access Control: A Comprehensive Guide](https://www.zluri.com/blog/role-based-access-control)
- [Mastering RBAC: Key Concepts and Best Practices](https://www.timusnetworks.com/mastering-role-based-access-control-rbac-key-concepts-and-best-practices/)

### Territory Management
- [Sales Territories Implementation Guide Salesforce, Spring '26](https://resources.docs.salesforce.com/latest/latest/en-us/sfdc/pdf/salesforce_implementing_territory_mgmt2_guide.pdf)
- [Territory Management in Salesforce: 10 Things You Need to Know](https://www.salesforceben.com/territory-management-in-salesforce-10-things-you-need-to-know/)

### Automotive DMS
- [What is a Dealer Management System?](https://www.acvmax.com/blog/what-is-a-dealer-management-system)
- [Best Dealer Management Systems Reviews 2026](https://www.gartner.com/reviews/market/dealer-management-systems)

### SSO/SAML
- [What Is Just-In-Time (JIT) Provisioning?](https://www.openiam.com/workforce-identity-concepts/access-management/what-is-just-in-time-provisioning)
- [Difference Between SAML SSO & JIT Provisioning](https://jumpcloud.com/blog/difference-between-saml-sso-jit)
- [Just-in-Time Provisioning and How It Works](https://www.techprescient.com/blogs/just-in-time-provisioning/)

---

## Document End

**Next Steps:**
1. Review and refine this specification with stakeholders
2. Prioritize features for MVP (suggest: Phase 1 + Phase 2)
3. Create detailed technical design documents for each phase
4. Begin implementation with Phase 1 (Foundation)

**Questions or Feedback:**
Contact the engineering team to discuss implementation details, timeline, or scope adjustments.
