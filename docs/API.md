# Zorah CRM API Reference

## Overview

This document provides comprehensive API documentation for the Zorah CRM platform. All endpoints follow RESTful conventions and return JSON responses.

**Version:** 1.0
**Last Updated:** January 2026

---

## Table of Contents

1. [Base URL & Authentication](#base-url--authentication)
2. [Multi-Tenancy](#multi-tenancy)
3. [Response Format](#response-format)
4. [Error Handling](#error-handling)
5. [Rate Limiting](#rate-limiting)
6. [Auth API](#auth-api)
7. [Contacts API](#contacts-api)
8. [Companies API](#companies-api)
9. [Deals API](#deals-api)
10. [Pipelines API](#pipelines-api)
11. [Products API](#products-api)
12. [Catalog API](#catalog-api)
13. [Quotes API](#quotes-api)
14. [Quote Templates API](#quote-templates-api)
15. [Activities API](#activities-api)
16. [Dashboard API](#dashboard-api)
17. [Tenants API](#tenants-api)
18. [Roles API](#roles-api)
19. [Email API](#email-api)
20. [Inbox API](#inbox-api)
21. [Sequences API](#sequences-api)
22. [Scheduler API](#scheduler-api)
23. [Notifications API](#notifications-api)
24. [Custom Fields API](#custom-fields-api)
25. [Integrations API](#integrations-api)
26. [Embed Widget](#embed-widget)

---

## Base URL & Authentication

### Base URLs

| Environment | URL |
|-------------|-----|
| Development | `http://localhost:4000` |
| Production | `https://api.zorahcrm.com` |

### Authentication

All authenticated endpoints require a JWT token in the `Authorization` header:

```
Authorization: Bearer <jwt_token>
```

Tokens are obtained via the `/auth/login` endpoint and expire after 15 minutes. Use the refresh token to obtain new access tokens.

### Permission System

Most endpoints require specific permissions. The permission format is `resource:action`:

| Action | Description |
|--------|-------------|
| `read` | View resources |
| `create` | Create new resources |
| `update` | Modify existing resources |
| `delete` | Remove resources |

Example: `contacts:read`, `deals:create`

---

## Multi-Tenancy

Zorah CRM is a multi-tenant application. Most endpoints require tenant context.

### Specifying Tenant

Include the tenant ID in the request header:

```
X-Tenant-ID: <tenant-uuid>
```

The tenant can also be determined by:
1. Subdomain extraction from the request host
2. User's default tenant (if only one)

### Tenant Switching

Users may belong to multiple tenants. Use `GET /tenants/available` to list accessible tenants, then include the desired `X-Tenant-ID` header.

---

## Response Format

### Success Response

```json
{
  "success": true,
  "data": {
    // Response payload
  }
}
```

### Paginated Response

```json
{
  "success": true,
  "data": {
    "items": [...],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 150,
      "totalPages": 8
    }
  }
}
```

---

## Error Handling

### Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [...]
  }
}
```

### Common Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `BAD_REQUEST` | 400 | Invalid request data |
| `VALIDATION_ERROR` | 400 | Request validation failed |
| `UNAUTHORIZED` | 401 | Authentication required or failed |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Resource conflict (e.g., duplicate) |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Server error |

---

## Rate Limiting

### Default Limits

| Endpoint Type | Limit | Window |
|---------------|-------|--------|
| Authenticated endpoints | 1000 requests | 1 minute |
| Public endpoints | 100 requests | 1 minute |
| PDF generation | 10 requests | 1 minute |
| Auth endpoints | Varies | See Auth API |

### Rate Limit Headers

```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1704067200
```

---

## Auth API

Authentication and user management endpoints.

### Public Endpoints

#### Register
```
POST /auth/register
```

Creates a new user account and organization.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "tenantName": "My Company",
  "tenantSlug": "my-company"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| email | string | Yes | Valid email address |
| password | string | Yes | Min 8 chars, uppercase, lowercase, number |
| firstName | string | Yes | Max 100 chars |
| lastName | string | Yes | Max 100 chars |
| tenantName | string | Yes | Organization name |
| tenantSlug | string | No | URL-friendly slug (auto-generated if omitted) |

**Rate Limit:** 5 requests/hour per IP

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe"
    },
    "tenant": {
      "id": "uuid",
      "name": "My Company",
      "slug": "my-company"
    },
    "accessToken": "eyJhbG...",
    "refreshToken": "abc123..."
  }
}
```

---

#### Login
```
POST /auth/login
```

Authenticates a user and returns tokens.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Rate Limit:**
- 20 requests/15min per IP
- 5 requests/15min per email

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "avatar": null,
      "isActive": true,
      "lastLoginAt": "2024-01-15T10:30:00.000Z",
      "preferences": { "theme": "system" }
    },
    "tenants": [
      {
        "tenant": {
          "id": "uuid",
          "name": "My Company",
          "slug": "my-company",
          "type": "client",
          "isActive": true,
          "companyName": "My Company Inc."
        },
        "role": { "id": "uuid", "name": "Owner" },
        "isOwner": true,
        "settings": { "defaultPipelineId": null }
      }
    ],
    "accessToken": "eyJhbG...",
    "refreshToken": "abc123..."
  }
}
```

---

#### Forgot Password
```
POST /auth/forgot-password
```

Sends a password reset email.

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Rate Limit:** 3 requests/hour per IP

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "message": "If an account exists, a reset email will be sent"
  }
}
```

> **Note:** Returns same response regardless of email existence to prevent enumeration.

---

#### Reset Password
```
POST /auth/reset-password
```

Resets password using token from email.

**Request Body:**
```json
{
  "token": "abc123def456...",
  "password": "NewSecurePass123!"
}
```

**Rate Limit:** 5 requests/15min per IP

---

#### Refresh Token
```
POST /auth/refresh
```

Obtains new access token using refresh token.

**Request Body:**
```json
{
  "refreshToken": "abc123..."
}
```

---

#### Logout
```
POST /auth/logout
```

Invalidates the refresh token.

---

### Protected Endpoints

#### Get Current User
```
GET /auth/me
```

Returns authenticated user's profile and tenant memberships.

**Response:**
```json
{
  "success": true,
  "data": {
    "user": { ... },
    "tenants": [ ... ]
  }
}
```

---

#### Update Profile
```
PATCH /auth/me
```

Updates user profile information.

**Request Body:**
```json
{
  "firstName": "Jane",
  "lastName": "Smith",
  "avatar": "https://storage.example.com/avatars/user.jpg"
}
```

---

#### Update Preferences
```
PATCH /auth/me/preferences
```

Updates user preferences.

**Request Body:**
```json
{
  "theme": "dark"
}
```

| Field | Type | Options |
|-------|------|---------|
| theme | string | `light`, `dark`, `system` |

---

#### Update Tenant Settings
```
PATCH /auth/me/tenant-settings
```

Updates user's tenant-specific settings. Requires `X-Tenant-ID` header.

**Request Body:**
```json
{
  "defaultPipelineId": "uuid-of-pipeline"
}
```

---

#### Change Password
```
POST /auth/change-password
```

Changes the authenticated user's password.

**Request Body:**
```json
{
  "currentPassword": "OldPassword123!",
  "newPassword": "NewSecurePass456!"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "message": "Password changed successfully"
  }
}
```

> **Note:** Changing password revokes all refresh tokens, forcing re-login on all devices.

**Error Response (400 Bad Request):**
```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Current password is incorrect"
  }
}
```

---

## Contacts API

Manage customer and prospect contacts.

**Base Path:** `/contacts`
**Permission Resource:** `contacts`

### List Contacts
```
GET /contacts
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | number | 1 | Page number |
| limit | number | 20 | Items per page (max 100) |
| search | string | - | Search in name, email |
| lifecycleStage | string | - | Filter by stage |
| ownerId | uuid | - | Filter by owner |
| companyId | uuid | - | Filter by company |
| tags | string | - | Comma-separated tag list |
| sortBy | string | createdAt | Sort field |
| sortOrder | string | desc | `asc` or `desc` |

**Lifecycle Stages:** `lead`, `mql`, `sql`, `opportunity`, `customer`, `evangelist`, `churned`

**Response:**
```json
{
  "success": true,
  "data": {
    "contacts": [
      {
        "id": "uuid",
        "firstName": "John",
        "lastName": "Doe",
        "email": "john@example.com",
        "phone": "+1234567890",
        "mobile": "+1234567891",
        "jobTitle": "CEO",
        "department": "Executive",
        "lifecycleStage": "customer",
        "leadScore": 85,
        "source": "Website",
        "companyId": "uuid",
        "company": { "id": "uuid", "name": "Acme Inc" },
        "owner": { "id": "uuid", "firstName": "Jane", "lastName": "Smith" },
        "tags": ["enterprise", "vip"],
        "customFields": {},
        "lastActivityAt": "2024-01-15T10:00:00.000Z",
        "createdAt": "2024-01-01T00:00:00.000Z",
        "updatedAt": "2024-01-15T10:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 150,
      "totalPages": 8
    }
  }
}
```

---

### Get Contact
```
GET /contacts/:id
```

Returns a single contact with all details.

---

### Create Contact
```
POST /contacts
```

**Request Body:**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "phone": "+1234567890",
  "mobile": "+1234567891",
  "jobTitle": "CEO",
  "department": "Executive",
  "addressLine1": "123 Main St",
  "addressLine2": "Suite 100",
  "city": "San Francisco",
  "state": "CA",
  "postalCode": "94102",
  "country": "USA",
  "linkedinUrl": "https://linkedin.com/in/johndoe",
  "twitterHandle": "@johndoe",
  "lifecycleStage": "lead",
  "leadScore": 50,
  "source": "Website",
  "companyId": "uuid",
  "customFields": {
    "preferred_contact_method": "email"
  },
  "tags": ["prospect", "tech"]
}
```

| Field | Type | Required | Max Length |
|-------|------|----------|------------|
| firstName | string | Yes | 100 |
| lastName | string | Yes | 100 |
| email | string | No | - |
| phone | string | No | 50 |
| mobile | string | No | 50 |
| jobTitle | string | No | 200 |
| department | string | No | 200 |
| addressLine1 | string | No | 500 |
| addressLine2 | string | No | 500 |
| city | string | No | 200 |
| state | string | No | 200 |
| postalCode | string | No | 20 |
| country | string | No | 100 |
| linkedinUrl | url | No | - |
| twitterHandle | string | No | 100 |
| lifecycleStage | enum | No | - |
| leadScore | number | No | 0-100 |
| source | string | No | 200 |
| companyId | uuid | No | - |
| customFields | object | No | - |
| tags | string[] | No | 100 per tag |

---

### Update Contact
```
PATCH /contacts/:id
```

Updates a contact. All fields are optional.

---

### Delete Contact
```
DELETE /contacts/:id
```

Soft deletes a contact.

---

### Bulk Operations

#### Bulk Create
```
POST /contacts/bulk
```

Creates multiple contacts (max 100).

**Request Body:**
```json
{
  "contacts": [
    { "firstName": "John", "lastName": "Doe", "email": "john@example.com" },
    { "firstName": "Jane", "lastName": "Smith", "email": "jane@example.com" }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "created": [...],
    "errors": [
      { "index": 2, "error": "Email already exists" }
    ]
  }
}
```

---

#### Bulk Update
```
PATCH /contacts/bulk
```

Updates multiple contacts with the same values.

**Request Body:**
```json
{
  "ids": ["uuid1", "uuid2", "uuid3"],
  "updates": {
    "lifecycleStage": "customer",
    "ownerId": "uuid"
  }
}
```

---

#### Bulk Delete
```
DELETE /contacts/bulk
```

Deletes multiple contacts.

**Request Body:**
```json
{
  "ids": ["uuid1", "uuid2", "uuid3"]
}
```

---

### Tag Operations

#### Add Tags
```
POST /contacts/:id/tags
```

**Request Body:**
```json
{
  "tags": ["vip", "enterprise"]
}
```

---

#### Remove Tags
```
DELETE /contacts/:id/tags
```

**Request Body:**
```json
{
  "tags": ["old-tag"]
}
```

---

## Companies API

Manage company/organization records.

**Base Path:** `/companies`
**Permission Resource:** `companies`

### List Companies
```
GET /companies
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | number | 1 | Page number |
| limit | number | 20 | Items per page (max 100) |
| search | string | - | Search in name, domain |
| industry | string | - | Filter by industry |
| size | enum | - | Filter by company size |
| type | enum | - | Filter by company type |
| ownerId | uuid | - | Filter by owner |
| tags | string | - | Comma-separated tags |
| sortBy | string | createdAt | Sort field |
| sortOrder | string | desc | `asc` or `desc` |

**Company Sizes:** `1-10`, `11-50`, `51-200`, `201-500`, `501-1000`, `1000+`

**Company Types:** `Prospect`, `Customer`, `Partner`, `Vendor`, `Other`

**Response:**
```json
{
  "success": true,
  "data": {
    "companies": [
      {
        "id": "uuid",
        "name": "Acme Inc",
        "domain": "acme.com",
        "description": "Leading technology company",
        "industry": "Technology",
        "size": "51-200",
        "type": "Customer",
        "revenue": "$10M-$50M",
        "phone": "+1234567890",
        "website": "https://acme.com",
        "linkedinUrl": "https://linkedin.com/company/acme",
        "addressLine1": "123 Business Ave",
        "city": "San Francisco",
        "state": "CA",
        "country": "USA",
        "tags": ["enterprise", "tech"],
        "customFields": {},
        "owner": { "id": "uuid", "firstName": "Jane", "lastName": "Smith" },
        "createdAt": "2024-01-01T00:00:00.000Z"
      }
    ],
    "pagination": { ... }
  }
}
```

---

### Get Company
```
GET /companies/:id
```

Returns company with contacts summary and deals summary.

**Response:**
```json
{
  "success": true,
  "data": {
    "company": { ... },
    "contacts": [
      { "id": "uuid", "firstName": "John", "lastName": "Doe", "email": "john@acme.com", "jobTitle": "CEO" }
    ],
    "contactsCount": 5,
    "dealsSummary": {
      "count": 3,
      "totalValue": 150000
    }
  }
}
```

---

### Get Company Contacts
```
GET /companies/:id/contacts
```

Returns paginated list of contacts for a company.

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | number | 1 | Page number |
| limit | number | 20 | Items per page |
| search | string | - | Search contacts |

---

### Create Company
```
POST /companies
```

**Request Body:**
```json
{
  "name": "Acme Inc",
  "domain": "acme.com",
  "description": "Leading technology company",
  "industry": "Technology",
  "size": "51-200",
  "type": "Customer",
  "revenue": "$10M-$50M",
  "addressLine1": "123 Business Ave",
  "city": "San Francisco",
  "state": "CA",
  "postalCode": "94102",
  "country": "USA",
  "phone": "+1234567890",
  "website": "https://acme.com",
  "linkedinUrl": "https://linkedin.com/company/acme",
  "twitterHandle": "@acmeinc",
  "customFields": {},
  "tags": ["enterprise"]
}
```

---

### Update Company
```
PATCH /companies/:id
```

---

### Delete Company
```
DELETE /companies/:id
```

---

### Bulk Operations

Same pattern as Contacts API:
- `POST /companies/bulk` - Bulk create
- `PATCH /companies/bulk` - Bulk update
- `DELETE /companies/bulk` - Bulk delete

### Tag Operations

Same pattern as Contacts API:
- `POST /companies/:id/tags` - Add tags
- `DELETE /companies/:id/tags` - Remove tags

---

## Deals API

Manage sales opportunities and pipeline.

**Base Path:** `/deals`
**Permission Resource:** `deals`

### List Deals
```
GET /deals
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | number | 1 | Page number |
| limit | number | 50 | Items per page |
| pipelineId | uuid | - | Filter by pipeline |
| stageId | uuid | - | Filter by stage |
| ownerId | uuid | - | Filter by owner |
| contactId | uuid | - | Filter by contact |
| companyId | uuid | - | Filter by company |
| isWon | boolean | - | Filter won deals |
| isLost | boolean | - | Filter lost deals |
| search | string | - | Search deal name |
| minValue | number | - | Minimum deal value |
| maxValue | number | - | Maximum deal value |
| sortBy | enum | createdAt | `name`, `value`, `createdAt`, `expectedCloseDate`, `stageEnteredAt` |
| sortOrder | enum | desc | `asc` or `desc` |

**Response:**
```json
{
  "success": true,
  "data": {
    "data": [
      {
        "id": "uuid",
        "name": "Enterprise Deal",
        "description": "Large enterprise contract",
        "value": 50000,
        "currency": "ZAR",
        "pipelineId": "uuid",
        "stageId": "uuid",
        "expectedCloseDate": "2024-03-31T00:00:00.000Z",
        "actualCloseDate": null,
        "probability": 75,
        "isWon": null,
        "isLost": null,
        "lostReason": null,
        "stageEnteredAt": "2024-01-15T10:00:00.000Z",
        "stage": {
          "id": "uuid",
          "name": "Negotiation",
          "color": "#eab308",
          "probability": 75
        },
        "pipeline": { "id": "uuid", "name": "Sales Pipeline" },
        "contact": { "id": "uuid", "firstName": "John", "lastName": "Doe" },
        "company": { "id": "uuid", "name": "Acme Inc" },
        "owner": { "id": "uuid", "firstName": "Jane", "lastName": "Smith" },
        "tags": ["enterprise"],
        "customFields": {},
        "productId": "uuid",
        "productQuantity": 2,
        "productVariableValues": { "rate": 75, "hours": 160 },
        "productCalculation": { "basePrice": 12000, "total": 24000 },
        "product": {
          "id": "uuid",
          "name": "Security Guard Service",
          "sku": "SEC-001",
          "primaryUnit": "guard"
        },
        "createdAt": "2024-01-01T00:00:00.000Z"
      }
    ],
    "pagination": { ... }
  }
}
```

---

### Get Kanban View
```
GET /deals/kanban?pipelineId=uuid
```

Returns deals grouped by stage for kanban board display.

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| pipelineId | uuid | Yes | Pipeline to display |

**Response:**
```json
{
  "success": true,
  "data": {
    "pipeline": { "id": "uuid", "name": "Sales Pipeline" },
    "stages": [
      {
        "id": "uuid",
        "name": "Lead",
        "order": 0,
        "color": "#6b7280",
        "probability": 10,
        "isWon": false,
        "isLost": false,
        "deals": [...],
        "totalValue": 25000,
        "dealsCount": 5
      }
    ],
    "summary": {
      "totalDeals": 25,
      "totalValue": 500000,
      "weightedValue": 175000
    }
  }
}
```

---

### Get Deal
```
GET /deals/:id
```

---

### Get Deal Stage History
```
GET /deals/:id/history
```

Returns the history of stage changes for a deal.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "fromStage": { "id": "uuid", "name": "Lead" },
      "toStage": { "id": "uuid", "name": "Qualified" },
      "movedBy": { "id": "uuid", "firstName": "Jane", "lastName": "Smith" },
      "movedAt": "2024-01-15T10:00:00.000Z",
      "duration": 86400
    }
  ]
}
```

---

### Create Deal
```
POST /deals
```

**Request Body:**
```json
{
  "name": "Enterprise Deal",
  "description": "Large enterprise contract",
  "value": 50000,
  "currency": "ZAR",
  "pipelineId": "uuid",
  "stageId": "uuid",
  "expectedCloseDate": "2024-03-31",
  "probability": 25,
  "contactId": "uuid",
  "companyId": "uuid",
  "ownerId": "uuid",
  "customFields": {},
  "tags": ["enterprise"]
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| name | string | Yes | Deal name (max 200) |
| pipelineId | uuid | Yes | Pipeline ID |
| stageId | uuid | Yes | Initial stage ID |
| value | number | No | Deal value (default 0) |
| currency | string | No | 3-letter code (default ZAR) |
| expectedCloseDate | date | No | Expected close date |
| probability | number | No | Win probability 0-100 |
| contactId | uuid | No | Primary contact |
| companyId | uuid | No | Associated company |
| ownerId | uuid | No | Deal owner (defaults to creator) |
| productId | uuid | No | Linked product from catalog |
| productQuantity | number | No | Product quantity (for dynamic products) |
| productVariableValues | object | No | Variable values (for dynamic products) |
| productCalculation | object | No | Calculation breakdown (for dynamic products) |

---

### Update Deal
```
PATCH /deals/:id
```

---

### Move Deal Stage
```
PATCH /deals/:id/stage
```

Moves deal to a new stage in the same pipeline.

**Request Body:**
```json
{
  "stageId": "uuid"
}
```

---

### Mark Deal Outcome
```
PATCH /deals/:id/outcome
```

Marks deal as won or lost.

**Request Body (Won):**
```json
{
  "isWon": true
}
```

**Request Body (Lost):**
```json
{
  "isLost": true,
  "lostReason": "Went with competitor"
}
```

---

### Delete Deal
```
DELETE /deals/:id
```

---

## Pipelines API

Manage sales pipelines and stages.

**Base Path:** `/pipelines`
**Permission Resource:** `pipelines`

### List Pipelines
```
GET /pipelines
```

Returns all pipelines with basic stats.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Sales Pipeline",
      "description": "Main sales process",
      "isDefault": true,
      "isActive": true,
      "dealsCount": 25,
      "totalValue": 500000,
      "stages": [
        {
          "id": "uuid",
          "name": "Lead",
          "order": 0,
          "probability": 10,
          "color": "#6b7280",
          "isWon": false,
          "isLost": false
        }
      ],
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

---

### Get Pipeline
```
GET /pipelines/:id
```

Returns pipeline with detailed stage stats.

**Response:**
```json
{
  "success": true,
  "data": {
    "pipeline": {
      "id": "uuid",
      "name": "Sales Pipeline",
      "description": "Main sales process",
      "isDefault": true,
      "isActive": true
    },
    "stages": [
      {
        "id": "uuid",
        "name": "Lead",
        "order": 0,
        "probability": 10,
        "color": "#6b7280",
        "isWon": false,
        "isLost": false,
        "dealsCount": 10,
        "totalValue": 50000
      }
    ],
    "summary": {
      "totalDeals": 25,
      "totalValue": 500000,
      "weightedValue": 175000
    }
  }
}
```

---

### Create Pipeline
```
POST /pipelines
```

**Request Body:**
```json
{
  "name": "Enterprise Sales",
  "description": "For large enterprise deals",
  "isDefault": false,
  "stages": [
    { "name": "Lead", "probability": 10, "color": "#6b7280" },
    { "name": "Qualified", "probability": 25, "color": "#3b82f6" },
    { "name": "Proposal", "probability": 50, "color": "#06b6d4" },
    { "name": "Negotiation", "probability": 75, "color": "#eab308" },
    { "name": "Won", "probability": 100, "color": "#22c55e", "isWon": true },
    { "name": "Lost", "probability": 0, "color": "#ef4444", "isLost": true }
  ]
}
```

| Stage Field | Type | Required | Description |
|-------------|------|----------|-------------|
| name | string | Yes | Stage name (max 100) |
| probability | number | No | Win probability 0-100 |
| color | string | No | Hex color (e.g., `#6b7280`) |
| isWon | boolean | No | Mark as won stage |
| isLost | boolean | No | Mark as lost stage |

---

### Update Pipeline
```
PATCH /pipelines/:id
```

**Request Body:**
```json
{
  "name": "Updated Name",
  "description": "Updated description",
  "isDefault": true,
  "isActive": true
}
```

---

### Delete Pipeline
```
DELETE /pipelines/:id
```

---

### Stage Operations

#### Add Stage
```
POST /pipelines/:pipelineId/stages
```

**Request Body:**
```json
{
  "name": "New Stage",
  "order": 3,
  "probability": 60,
  "color": "#8b5cf6"
}
```

---

#### Update Stage
```
PATCH /pipelines/:pipelineId/stages/:stageId
```

---

#### Delete Stage
```
DELETE /pipelines/:pipelineId/stages/:stageId
```

---

#### Reorder Stages
```
PUT /pipelines/:pipelineId/stages/reorder
```

**Request Body:**
```json
{
  "stageIds": ["uuid1", "uuid2", "uuid3", "uuid4"]
}
```

---

## Products API

Manage products and services catalog.

**Base Path:** `/products`
**Permission Resource:** `products`

### List Products
```
GET /products
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | number | 1 | Page number |
| limit | number | 20 | Items per page |
| search | string | - | Search name, SKU |
| category | enum | - | Filter by category |
| billingType | enum | - | Filter by billing type |
| isActive | boolean | - | Filter by active status |
| sortBy | string | createdAt | Sort field |
| sortOrder | string | desc | `asc` or `desc` |

**Categories:** `services`, `software`, `hardware`, `subscription`, `other`

**Billing Types:** `one_time`, `recurring`

**Response:**
```json
{
  "success": true,
  "data": {
    "products": [
      {
        "id": "uuid",
        "name": "Consulting Services",
        "sku": "CONS-001",
        "description": "Professional consulting",
        "category": "services",
        "billingType": "one_time",
        "price": 1500,
        "cost": 500,
        "taxRate": 15,
        "isActive": true,
        "imageUrl": null,
        "customFields": {},
        "createdAt": "2024-01-01T00:00:00.000Z"
      }
    ],
    "pagination": { ... }
  }
}
```

---

### Get Product
```
GET /products/:id
```

---

### Get Product Stats
```
GET /products/:id/stats
```

Returns sales statistics for a product.

**Response:**
```json
{
  "success": true,
  "data": {
    "timesSold": 50,
    "revenue": 75000,
    "avgDealSize": 1500,
    "margin": 66.67,
    "thisMonth": { "count": 5, "revenue": 7500 },
    "thisQuarter": { "count": 15, "revenue": 22500 },
    "thisYear": { "count": 50, "revenue": 75000 }
  }
}
```

---

### Get Product Deals
```
GET /products/:id/deals
```

Returns deals that include this product.

---

### Get Product Activity
```
GET /products/:id/activity
```

Returns recent activity for this product.

---

### Create Product
```
POST /products
```

**Request Body:**
```json
{
  "name": "Consulting Services",
  "sku": "CONS-001",
  "description": "Professional consulting services",
  "category": "services",
  "billingType": "one_time",
  "price": 1500,
  "cost": 500,
  "taxRate": 15,
  "isActive": true,
  "imageUrl": "https://storage.example.com/products/consulting.jpg",
  "customFields": {}
}
```

---

### Duplicate Product
```
POST /products/:id/duplicate
```

Creates a copy of the product.

---

### Update Product
```
PATCH /products/:id
```

---

### Delete Product
```
DELETE /products/:id
```

---

## Catalog API

Manage catalog items with dynamic pricing and variables.

**Base Path:** `/catalog`
**Permission Resource:** `products` (shares permissions with Products)

For detailed documentation on the pricing engine, variables, and calculation formulas, see [CATALOG_DYNAMIC_PRICING.md](./backend/docs/CATALOG_DYNAMIC_PRICING.md).

### List Catalog Items
```
GET /catalog
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | number | 1 | Page number |
| limit | number | 20 | Items per page (max 100) |
| search | string | - | Search name, SKU, description |
| category | enum | - | Filter by category |
| billingType | enum | - | Filter by billing type |
| isActive | boolean | - | Filter by active status |
| hasVariables | boolean | - | Filter items with/without variables |
| sortBy | string | createdAt | Sort field |
| sortOrder | string | desc | `asc` or `desc` |

**Response:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "uuid",
        "name": "Security Guard Service",
        "sku": "SEC-001",
        "description": "Professional security services",
        "category": "services",
        "billingType": "recurring",
        "basePrice": 250,
        "cost": 100,
        "taxRate": 15,
        "currency": "ZAR",
        "primaryUnit": "hour",
        "perUnit": "guard",
        "minimumQuantity": 4,
        "maximumQuantity": 24,
        "quantityStep": 1,
        "isActive": true,
        "variables": [
          {
            "id": "uuid",
            "name": "num_guards",
            "label": "Number of Guards",
            "variableType": "number",
            "impactType": "modifier",
            "isRequired": true,
            "isQuantityMultiplier": true,
            "validationRules": { "min": 1, "max": 10 }
          }
        ],
        "createdAt": "2024-01-01T00:00:00.000Z"
      }
    ],
    "pagination": { ... }
  }
}
```

---

### Get Catalog Item
```
GET /catalog/:id
```

Returns a single catalog item with all its variables.

---

### Create Catalog Item
```
POST /catalog
```

**Request Body:**
```json
{
  "name": "Security Guard Service",
  "sku": "SEC-001",
  "description": "Professional security services",
  "category": "services",
  "billingType": "recurring",
  "basePrice": 250,
  "cost": 100,
  "taxRate": 15,
  "currency": "ZAR",
  "primaryUnit": "hour",
  "perUnit": "guard",
  "minimumQuantity": 4,
  "maximumQuantity": 24,
  "isActive": true,
  "variables": [
    {
      "name": "num_guards",
      "label": "Number of Guards",
      "variableType": "number",
      "impactType": "modifier",
      "isRequired": true,
      "isQuantityMultiplier": true,
      "defaultValue": 1,
      "validationRules": { "min": 1, "max": 10 }
    }
  ]
}
```

---

### Update Catalog Item
```
PATCH /catalog/:id
```

Updates the catalog item (not including variables - use variable endpoints).

---

### Delete Catalog Item
```
DELETE /catalog/:id
```

Soft deletes the catalog item.

---

### Duplicate Catalog Item
```
POST /catalog/:id/duplicate
```

Creates a copy of the catalog item with all its variables.

---

### Add Variable
```
POST /catalog/:id/variables
```

**Request Body:**
```json
{
  "name": "risk_level",
  "label": "Risk Level",
  "variableType": "select",
  "impactType": "modifier",
  "isRequired": true,
  "defaultValue": "low",
  "options": [
    { "value": "low", "label": "Low Risk", "impactValue": 1.0 },
    { "value": "medium", "label": "Medium Risk", "impactValue": 1.25 },
    { "value": "high", "label": "High Risk", "impactValue": 1.5 }
  ]
}
```

---

### Update Variable
```
PATCH /catalog/:id/variables/:variableId
```

---

### Delete Variable
```
DELETE /catalog/:id/variables/:variableId
```

---

### Reorder Variables
```
PUT /catalog/:id/variables/reorder
```

**Request Body:**
```json
{
  "variableIds": ["uuid1", "uuid2", "uuid3"]
}
```

---

### Calculate Price
```
POST /catalog/calculate
```

Calculates the price for a catalog item with given quantity and variable values.

**Request Body:**
```json
{
  "catalogItemId": "uuid",
  "quantity": 8,
  "variableValues": [
    { "variableName": "num_guards", "value": 3 },
    { "variableName": "risk_level", "value": "medium" }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "calculation": {
      "catalogItemId": "uuid",
      "catalogItemName": "Security Guard Service",
      "quantity": 8,
      "primaryUnit": "hour",
      "perUnit": "guard",
      "basePrice": 250,
      "modifiedBase": 312.5,
      "perUnitCosts": 0,
      "addons": 0,
      "subtotal": 7500,
      "percentageAdjustments": 0,
      "total": 7500,
      "taxAmount": 1125,
      "grandTotal": 8625,
      "breakdown": [
        { "label": "Base Price", "type": "base", "value": 250, "calculation": "ZAR 250.00 / hour" },
        { "label": "Risk Level", "type": "modifier", "value": 1.25, "calculation": "× 1.25" },
        { "label": "Number of Guards", "type": "modifier", "value": 3, "calculation": "× 3 guard" }
      ],
      "variableValues": { "num_guards": 3, "risk_level": "medium" },
      "minimumApplied": false,
      "maximumApplied": false
    }
  }
}
```

---

### Bulk Calculate Prices
```
POST /catalog/calculate/bulk
```

Calculate prices for multiple catalog items at once.

**Request Body:**
```json
{
  "items": [
    { "catalogItemId": "uuid1", "quantity": 8, "variableValues": [...] },
    { "catalogItemId": "uuid2", "quantity": 4, "variableValues": [...] }
  ]
}
```

---

### Get Price Description
```
GET /catalog/:id/price-description
```

Returns a human-readable description of the pricing structure.

---

## Quotes API

Manage sales quotes and proposals.

**Base Path:** `/quotes`
**Permission Resource:** `quotes`

### List Quotes
```
GET /quotes
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| page | number | Page number |
| limit | number | Items per page |
| search | string | Search quote number |
| status | enum | Filter by status |
| dealId | uuid | Filter by deal |
| companyId | uuid | Filter by company |
| contactId | uuid | Filter by contact |
| sortBy | string | Sort field |
| sortOrder | string | `asc` or `desc` |

**Quote Statuses:** `draft`, `sent`, `viewed`, `accepted`, `rejected`, `expired`

---

### Get Quote
```
GET /quotes/:id
```

---

### Create Quote
```
POST /quotes
```

**Request Body:**
```json
{
  "dealId": "uuid",
  "companyId": "uuid",
  "contactId": "uuid",
  "templateId": "uuid",
  "validUntil": "2024-02-15",
  "currency": "ZAR",
  "terms": "Payment due within 30 days",
  "notes": "Thank you for your business",
  "lineItems": [
    {
      "productId": "uuid",
      "description": "Consulting Services",
      "quantity": 10,
      "unitPrice": 1500,
      "discount": 0,
      "taxRate": 15
    }
  ]
}
```

---

### Update Quote
```
PATCH /quotes/:id
```

---

### Delete Quote
```
DELETE /quotes/:id
```

---

### Send Quote
```
POST /quotes/:id/send
```

Sends quote via email with PDF attachment. The quote PDF is automatically generated and attached to the email using the configured email provider (Gmail, Outlook, or IMAP/SMTP).

**Request Body:**
```json
{
  "to": ["client@example.com"],
  "cc": ["manager@example.com"],
  "bcc": ["records@example.com"],
  "greeting": "Dear {Contact Name},",
  "message": "Please review the attached quote for your project.",
  "signoff": "Best regards,\n{Sender Name}\n{Company Name}",
  "subject": "Quote for Your Project",
  "includePublicLink": true,
  "linkExpiresInDays": 30
}
```

**Dynamic Fields:**

The `greeting`, `message`, `signoff`, and `subject` fields support dynamic field replacement:

| Field | Description |
|-------|-------------|
| `{Contact Name}` | Full name of the contact |
| `{Contact First Name}` | Contact's first name |
| `{Contact Last Name}` | Contact's last name |
| `{Company Name}` | Tenant's company name |
| `{Quote Number}` | Quote number (e.g., Q-2024-0001) |
| `{Quote Total}` | Formatted total amount |
| `{Sender Name}` | Name of the user sending the quote |
| `{Sender Email}` | Email of the user sending the quote |

**Response:**
```json
{
  "success": true,
  "data": {
    "quote": { ... },
    "emailSent": true,
    "publicUrl": "https://app.zorahcrm.com/q/abc123...",
    "emailLogId": "uuid"
  }
}
```

---

### Accept Quote
```
POST /quotes/:id/accept
```

---

### Reject Quote
```
POST /quotes/:id/reject
```

---

### Download PDF
```
GET /quotes/:id/pdf
```

Returns the quote as a PDF file.

**Response Headers:**
```
Content-Type: application/pdf
Content-Disposition: attachment; filename="Q-2024-0001.pdf"
```

---

### Generate and Store PDF
```
POST /quotes/:id/generate-pdf
```

Generates PDF and stores in cloud storage.

---

### Generate Share Link
```
POST /quotes/:id/share
```

**Request Body:**
```json
{
  "expiresInDays": 30
}
```

---

### Revoke Share Link
```
DELETE /quotes/:id/share
```

---

## Quote Templates API

Manage reusable quote templates.

**Base Path:** `/quote-templates`
**Permission Resource:** `quotes`

### List Templates
```
GET /quote-templates
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | number | 1 | Page number |
| limit | number | 20 | Items per page |
| search | string | - | Search name |
| isActive | boolean | - | Filter by active status |
| sortBy | enum | createdAt | `name`, `createdAt`, `updatedAt`, `usageCount` |
| sortOrder | enum | desc | `asc` or `desc` |

---

### Get Default Template
```
GET /quote-templates/default
```

Returns the organization's default quote template.

---

### Get Template
```
GET /quote-templates/:id
```

---

### Create Template
```
POST /quote-templates
```

**Request Body:**
```json
{
  "name": "Standard Quote",
  "description": "Default quote template",
  "isDefault": false,
  "pdfLayout": "standard",
  "branding": {
    "logo": "https://storage.example.com/logo.png",
    "primaryColor": "#3b82f6",
    "accentColor": "#1e40af",
    "companyNameOverride": null,
    "headerText": "Thank you for your business",
    "footerText": "Terms and conditions apply",
    "showPageNumbers": true,
    "showCompanyAddress": true,
    "showWebsite": true
  },
  "defaultTerms": "Payment due within 30 days...",
  "defaultNotes": "Thank you for your business",
  "defaultValidityDays": 30,
  "defaultCurrency": "ZAR",
  "defaultTaxRate": 15,
  "defaultDiscount": 0,
  "defaultLineItems": [
    {
      "productId": "uuid",
      "description": "Standard Service",
      "quantity": 1,
      "unitPrice": 1000,
      "discount": 0,
      "taxRate": 15
    }
  ],
  "paymentInstructions": "Bank: Example Bank\nAccount: 123456789"
}
```

**PDF Layouts:** `standard`, `modern`, `minimal`

---

### Update Template
```
PATCH /quote-templates/:id
```

---

### Delete Template
```
DELETE /quote-templates/:id
```

---

### Duplicate Template
```
POST /quote-templates/:id/duplicate
```

**Request Body:**
```json
{
  "name": "Copy of Standard Quote"
}
```

---

### Set as Default
```
POST /quote-templates/:id/set-default
```

Sets this template as the organization's default.

---

## Activities API

Track interactions with contacts, companies, and deals.

**Base Path:** `/activities`
**Permission Resource:** `activities`

### List Activities
```
GET /activities
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| page | number | Page number |
| limit | number | Items per page (max 100) |
| type | enum | Filter by type |
| contactId | uuid | Filter by contact |
| companyId | uuid | Filter by company |
| dealId | uuid | Filter by deal |
| ownerId | uuid | Filter by owner |
| assignedToId | uuid | Filter by assigned user |
| completed | boolean | Filter by completion |
| overdue | boolean | Show only overdue tasks |
| sortBy | enum | `createdAt`, `dueDate`, `subject`, `type` |
| sortOrder | enum | `asc` or `desc` |

**Activity Types:** `note`, `email`, `call`, `task`, `meeting`

---

### Get Activity
```
GET /activities/:id
```

---

### Create Activity
```
POST /activities
```

**Request Body:**
```json
{
  "type": "task",
  "subject": "Follow up call",
  "description": "Discuss Q1 proposal",
  "priority": "high",
  "dueDate": "2024-01-20T14:00:00.000Z",
  "contactId": "uuid",
  "companyId": "uuid",
  "dealId": "uuid",
  "assignedToId": "uuid"
}
```

**Priority Levels:** `low`, `medium`, `high`, `urgent`

---

### Update Activity
```
PATCH /activities/:id
```

---

### Delete Activity
```
DELETE /activities/:id
```

---

### Mark Task Complete
```
POST /activities/:id/complete
```

---

### Mark Task Incomplete
```
POST /activities/:id/uncomplete
```

---

## Dashboard API

Aggregated dashboard data endpoint.

**Base Path:** `/dashboard`

### Get Dashboard Data
```
GET /dashboard
```

Returns all dashboard data in a single optimized request.

**Response:**
```json
{
  "success": true,
  "data": {
    "counts": {
      "contacts": 150,
      "companies": 45,
      "activeDeals": 25,
      "pipelineValue": 500000
    },
    "tasks": [
      {
        "id": "uuid",
        "subject": "Follow up call",
        "description": "Discuss proposal",
        "dueDate": "2024-01-20T14:00:00.000Z",
        "priority": "high",
        "completedAt": null,
        "contact": { "id": "uuid", "firstName": "John", "lastName": "Doe" },
        "owner": { "id": "uuid", "firstName": "Jane", "lastName": "Smith" }
      }
    ],
    "topDeals": [
      {
        "id": "uuid",
        "name": "Enterprise Deal",
        "value": 50000,
        "probability": 75,
        "stage": { "id": "uuid", "name": "Negotiation", "color": "#eab308" },
        "contact": { "id": "uuid", "firstName": "John", "lastName": "Doe" },
        "company": { "id": "uuid", "name": "Acme Inc" }
      }
    ],
    "recentActivity": [
      {
        "id": "uuid",
        "type": "call",
        "subject": "Discovery call",
        "description": "Initial discussion",
        "createdAt": "2024-01-15T10:00:00.000Z",
        "owner": { "id": "uuid", "firstName": "Jane", "lastName": "Smith" }
      }
    ],
    "pipeline": {
      "id": "uuid",
      "name": "Sales Pipeline",
      "stages": [
        {
          "id": "uuid",
          "name": "Lead",
          "color": "#6b7280",
          "order": 0,
          "dealsCount": 10,
          "totalValue": 50000
        }
      ]
    }
  }
}
```

> **Note:** The pipeline shown is the user's preferred pipeline (from settings), falling back to the tenant's default pipeline.

---

## Tenants API

Manage organization settings and team members.

**Base Path:** `/tenants`

### Get Available Tenants
```
GET /tenants/available
```

Returns all tenants the user has access to.

---

### Get Current Tenant
```
GET /tenants/current
```

Returns the current tenant's details.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "My Company",
    "slug": "my-company",
    "type": "client",
    "customDomain": null,
    "isActive": true,
    "settings": {},
    "branding": {
      "logo": null,
      "primaryColor": "#3b82f6"
    },
    "featureFlags": {},
    "companyName": "My Company Inc.",
    "physicalAddress": "123 Business Ave, City",
    "website": "https://mycompany.com",
    "industry": "Technology",
    "companySize": "11-50",
    "privacyPolicyUrl": null,
    "trackingDisclosure": null,
    "dataRetentionDays": 365,
    "requireDoubleOptIn": false
  }
}
```

---

### Update Current Tenant
```
PATCH /tenants/current
```

**Request Body:**
```json
{
  "name": "My Company",
  "branding": {
    "logo": "https://storage.example.com/logo.png",
    "primaryColor": "#3b82f6",
    "accentColor": "#1e40af"
  },
  "companyName": "My Company Inc.",
  "physicalAddress": "123 Business Ave, City, Country",
  "website": "https://mycompany.com",
  "industry": "Technology",
  "companySize": "11-50"
}
```

---

### Get Tenant Members
```
GET /tenants/current/members
```

Returns all team members and available roles.

**Response:**
```json
{
  "success": true,
  "data": {
    "members": [
      {
        "id": "uuid",
        "user": {
          "id": "uuid",
          "email": "user@example.com",
          "firstName": "John",
          "lastName": "Doe",
          "avatar": null,
          "isActive": true,
          "lastLoginAt": "2024-01-15T10:00:00.000Z"
        },
        "role": { "id": "uuid", "name": "Admin" },
        "isOwner": false,
        "joinedAt": "2024-01-01T00:00:00.000Z"
      }
    ],
    "roles": [
      { "id": "uuid", "name": "Admin", "description": "Full access", "isSystem": true }
    ]
  }
}
```

---

### Invite User
```
POST /tenants/current/invite
```

**Request Body:**
```json
{
  "email": "newuser@example.com",
  "firstName": "Jane",
  "lastName": "Smith",
  "roleId": "uuid"
}
```

---

### Update Member Role
```
PATCH /tenants/current/members/:userId
```

**Request Body:**
```json
{
  "roleId": "uuid"
}
```

---

### Remove Member
```
DELETE /tenants/current/members/:userId
```

---

## Roles API

Manage user roles and permissions.

**Base Path:** `/roles`
**Permission Resource:** `roles`

### List Roles
```
GET /roles
```

---

### Get Role
```
GET /roles/:id
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Sales Manager",
    "description": "Can manage sales team",
    "permissions": {
      "contacts": ["read", "create", "update"],
      "deals": ["read", "create", "update", "delete"],
      "quotes": ["read", "create"]
    },
    "isSystem": false,
    "memberCount": 5,
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

---

### Create Role
```
POST /roles
```

**Request Body:**
```json
{
  "name": "Sales Manager",
  "description": "Can manage sales team and deals",
  "permissions": {
    "contacts": ["read", "create", "update"],
    "deals": ["read", "create", "update", "delete"],
    "quotes": ["read", "create"]
  }
}
```

> **Note:** System role names (`Owner`, `Admin`, `Manager`, `User`) cannot be used.

---

### Update Role
```
PATCH /roles/:id
```

---

### Delete Role
```
DELETE /roles/:id
```

---

## Email API

Manage email connections and sending.

**Base Path:** `/email`

### Get Available Providers
```
GET /email/providers
```

Returns configured OAuth providers.

---

### List Connections
```
GET /email/connections
```

---

### Get Connection
```
GET /email/connections/:id
```

---

### Create IMAP Connection
```
POST /email/connections/imap
```

**Request Body:**
```json
{
  "name": "Company Email",
  "emailAddress": "company@example.com",
  "imapHost": "imap.example.com",
  "imapPort": 993,
  "smtpHost": "smtp.example.com",
  "smtpPort": 587,
  "username": "company@example.com",
  "password": "password",
  "useTls": true,
  "isDefault": true,
  "syncEnabled": true
}
```

---

### Start OAuth Flow
```
POST /email/oauth/:provider/authorize
```

Returns OAuth authorization URL for Gmail or Outlook.

**Path Parameters:**
- `provider`: `gmail` or `outlook`

**Request Body:**
```json
{
  "name": "My Gmail Account",
  "isDefault": true
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?...",
    "expiresIn": 600
  }
}
```

---

### Update Connection
```
PATCH /email/connections/:id
```

---

### Delete Connection
```
DELETE /email/connections/:id
```

---

### Test Connection
```
POST /email/connections/:id/test
```

---

### Sync Emails
```
POST /email/connections/:id/sync
```

Queues background email sync job.

---

### Send Email
```
POST /email/send
```

**Request Body:**
```json
{
  "connectionId": "uuid",
  "to": ["recipient@example.com"],
  "cc": ["cc@example.com"],
  "bcc": ["bcc@example.com"],
  "subject": "Email Subject",
  "textBody": "Plain text content",
  "htmlBody": "<p>HTML content</p>",
  "replyTo": "reply@example.com",
  "contactId": "uuid",
  "conversationId": "uuid",
  "attachments": [
    {
      "filename": "document.pdf",
      "contentType": "application/pdf",
      "size": 12345,
      "content": "<Buffer>"
    }
  ]
}
```

**Attachment Fields:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| filename | string | Yes | Name of the file with extension |
| contentType | string | Yes | MIME type (e.g., `application/pdf`, `image/png`) |
| size | number | Yes | File size in bytes |
| content | Buffer | Yes | Binary content of the file |
| contentId | string | No | Content-ID for inline attachments |

**Supported Providers:**
- Gmail: Uses RFC 2822 multipart/mixed MIME format with base64 encoding
- Outlook: Uses Microsoft Graph API fileAttachment format
- IMAP/SMTP: Uses nodemailer attachments format

---

### Get Email Logs
```
GET /email/logs
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| connectionId | uuid | Filter by connection |
| contactId | uuid | Filter by contact |
| conversationId | uuid | Filter by conversation |
| direction | enum | `inbound` or `outbound` |
| status | string | Filter by status |
| limit | number | Max 100 |
| offset | number | Pagination offset |

---

### Get Email Log
```
GET /email/logs/:id
```

---

## Inbox API

Unified inbox for conversations.

**Base Path:** `/inbox`

### Get Inbox Stats
```
GET /inbox/stats
```

---

### Get Email Connections
```
GET /inbox/email-connections
```

---

### List Conversations
```
GET /inbox/conversations
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| page | number | Page number (default: 1) |
| limit | number | Items per page (default: 20, max: 100) |
| status | string | Filter by status: `open`, `closed`, `archived` |
| channel | string | Filter by channel: `email`, `sms`, `whatsapp`, `chat` |
| contactId | string | Filter by linked contact |
| assignedTo | string | Filter by assigned user |
| search | string | Search by subject, senderEmail, senderName, or contact details |

**Response:** Returns conversations with `senderEmail` and `senderName` fields. For inbound messages without linked contacts, these fields store the original sender's information for later contact creation.

---

### Create Conversation
```
POST /inbox/conversations
```

---

### Get Conversation
```
GET /inbox/conversations/:id
```

Returns conversation with all messages.

---

### Update Conversation
```
PATCH /inbox/conversations/:id
```

Update conversation status, assignment, or link a contact.

**Request Body:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| status | string | No | Conversation status: `open`, `closed`, `archived` |
| subject | string | No | Conversation subject line |
| assignedTo | string | No | User ID to assign conversation to |
| contactId | string | No | Contact ID to link to this conversation |

**Note:** When linking a contact via `contactId`, the service validates that the contact exists and belongs to the same tenant before updating.

---

### Delete Conversation
```
DELETE /inbox/conversations/:id
```

---

### Send Message
```
POST /inbox/conversations/:id/messages
```

---

## Sequences API

Automated email sequences with timezone-aware scheduling.

**Base Path:** `/sequences`

### List Sequences
```
GET /sequences
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| page | number | Page number (default: 1) |
| limit | number | Items per page (default: 20, max: 100) |
| status | string | Filter by status: `draft`, `active`, `paused` |
| search | string | Search by name |
| sortBy | string | Sort field (default: `createdAt`) |
| sortOrder | string | `asc` or `desc` (default: `desc`) |

---

### Get Sequence
```
GET /sequences/:id
```

Returns sequence with steps and enrollment count.

---

### Create Sequence
```
POST /sequences
```

**Request Body:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| name | string | Yes | Sequence name (1-200 chars) |
| settings | object | No | Sequence settings |
| settings.description | string | No | Sequence description (max 500 chars) |
| settings.timezone | string | No | IANA timezone (default: `Africa/Johannesburg`) |
| settings.sendWindowStart | number | No | Business hours start (0-23, default: 9) |
| settings.sendWindowEnd | number | No | Business hours end (0-23, default: 17) |

---

### Update Sequence
```
PATCH /sequences/:id
```

**Request Body:**

| Field | Type | Description |
|-------|------|-------------|
| name | string | Sequence name |
| status | string | `draft`, `active`, or `paused` |
| settings | object | Sequence settings (see Create Sequence) |

---

### Delete Sequence
```
DELETE /sequences/:id
```

---

### Add Step
```
POST /sequences/:id/steps
```

**Request Body:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | `email` or `wait` |
| order | number | No | Step order (auto-assigned if not provided) |
| subject | string | No | Email subject (for email steps) |
| content | string | No | Email body content (for email steps) |
| waitDays | number | No | Days to wait (for wait steps) |
| waitHours | number | No | Hours to wait (0-23, for wait steps) |
| workingHoursOnly | boolean | No | Only schedule within business hours (default: false) |

**Note:** Wait steps must have at least 1 hour or 1 day. When `workingHoursOnly` is enabled, the next step will only be scheduled during the business hours configured in sequence settings (Mon-Fri, within send window).

---

### Update Step
```
PATCH /sequences/:id/steps/:stepId
```

Same fields as Add Step, all optional. Use the `order` field to reorder steps.

**Reordering Steps:**

To reorder steps via drag-and-drop in the UI, update the `order` field for each affected step. The frontend uses optimistic updates for instant feedback.

Example: Moving step from position 2 to position 0:
```json
// Step A (was order 0, now order 1)
PATCH /sequences/:id/steps/step-a-id { "order": 1 }

// Step B (was order 1, now order 2)
PATCH /sequences/:id/steps/step-b-id { "order": 2 }

// Step C (was order 2, now order 0)
PATCH /sequences/:id/steps/step-c-id { "order": 0 }
```

---

### Delete Step
```
DELETE /sequences/:id/steps/:stepId
```

---

### Enroll Contacts
```
POST /sequences/:id/enroll
```

**Request Body:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| contactIds | string[] | Yes | Array of contact UUIDs to enroll |

**Response includes:**
- `enrolled`: Successfully enrolled contacts
- `skipped`: Contacts skipped with reasons (no email, unsubscribed, no consent, etc.)
- `summary`: Total, enrolled, and skipped counts

---

### List Enrollments
```
GET /sequences/:id/enrollments
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| page | number | Page number |
| limit | number | Items per page |
| status | string | Filter: `active`, `completed`, `replied`, `cancelled` |

---

### Cancel Enrollment
```
POST /sequences/:id/enrollments/:enrollmentId/cancel
```

---

### Get Sequence Stats
```
GET /sequences/:id/stats
```

**Response:**

| Field | Type | Description |
|-------|------|-------------|
| enrolled | number | Total enrollments |
| active | number | Active enrollments |
| completed | number | Completed enrollments |
| cancelled | number | Cancelled enrollments |
| sent | number | Emails sent |
| delivered | number | Emails delivered |
| opened | number | Emails opened |
| clicked | number | Links clicked |
| replied | number | Replies received |
| bounced | number | Bounced emails |
| failed | number | Failed to send |
| openRate | number | Open rate percentage |
| clickRate | number | Click rate percentage |
| replyRate | number | Reply rate percentage |
| bounceRate | number | Bounce rate percentage |

---

## Scheduler API

Meeting scheduling system.

**Base Path:** `/scheduler`

### Meeting Types

#### List Meeting Types
```
GET /scheduler/meeting-types
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| page | number | Page number |
| limit | number | Items per page |
| isActive | boolean | Filter by active status |

---

#### Get Meeting Type
```
GET /scheduler/meeting-types/:id
```

---

#### Create Meeting Type
```
POST /scheduler/meeting-types
```

**Request Body:**
```json
{
  "name": "Discovery Call",
  "slug": "discovery-call",
  "description": "Initial 30-minute discovery call",
  "duration": 30,
  "color": "#3b82f6",
  "bufferBefore": 5,
  "bufferAfter": 5,
  "maxBookingsPerDay": 10,
  "minNotice": 60,
  "maxAdvance": 60,
  "slotInterval": 15,
  "locationType": "video",
  "locationDetails": "Zoom link will be sent",
  "isActive": true,
  "availabilityOverride": null
}
```

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| duration | number | 30 | Minutes (5-480) |
| bufferBefore | number | 0 | Minutes before (0-120) |
| bufferAfter | number | 0 | Minutes after (0-120) |
| minNotice | number | 60 | Minimum notice in minutes |
| maxAdvance | number | 60 | Days in advance bookable |
| slotInterval | number | 15 | Slot interval (15, 30, or 60 minutes) |
| locationType | enum | video | `video`, `phone`, `in_person` |
| availabilityOverride | object | null | Per-meeting-type availability override (see schedule format below) |

---

#### Update Meeting Type
```
PATCH /scheduler/meeting-types/:id
```

---

#### Delete Meeting Type
```
DELETE /scheduler/meeting-types/:id
```

---

### Availability

User availability supports **multiple time windows per day** to accommodate lunch breaks and complex schedules.

#### Get Availability
```
GET /scheduler/availability
```

**Response:**
```json
{
  "availability": {
    "id": "uuid",
    "tenantId": "uuid",
    "userId": "uuid",
    "timezone": "Africa/Johannesburg",
    "schedule": {
      "0": [],
      "1": [{"start": "09:00", "end": "12:00"}, {"start": "13:00", "end": "17:00"}],
      "2": [{"start": "09:00", "end": "12:00"}, {"start": "13:00", "end": "17:00"}],
      "3": [{"start": "09:00", "end": "12:00"}, {"start": "13:00", "end": "17:00"}],
      "4": [{"start": "09:00", "end": "12:00"}, {"start": "13:00", "end": "17:00"}],
      "5": [{"start": "09:00", "end": "12:00"}, {"start": "13:00", "end": "17:00"}],
      "6": []
    },
    "createdAt": "2026-01-08T10:00:00.000Z",
    "updatedAt": "2026-01-08T10:00:00.000Z"
  }
}
```

**Schedule Format:**
- Keys are day of week: `"0"` = Sunday, `"1"` = Monday, ..., `"6"` = Saturday
- Values are arrays of time windows: `[{"start": "HH:mm", "end": "HH:mm"}, ...]`
- Empty array `[]` means unavailable
- Maximum 5 time windows per day
- Windows cannot overlap but can be adjacent (e.g., 09:00-12:00 and 12:00-13:00)

---

#### Set Availability
```
PUT /scheduler/availability
```

Updates the user's weekly availability schedule. If existing bookings would fall outside the new availability, returns a 409 Conflict response with affected bookings.

**Request Body:**
```json
{
  "schedule": {
    "0": [],
    "1": [{"start": "09:00", "end": "17:00"}],
    "2": [{"start": "09:00", "end": "17:00"}],
    "3": [{"start": "09:00", "end": "17:00"}],
    "4": [{"start": "09:00", "end": "17:00"}],
    "5": [{"start": "09:00", "end": "17:00"}],
    "6": []
  },
  "timezone": "Africa/Johannesburg",
  "force": false
}
```

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| schedule | object | required | Weekly schedule (0=Sunday, 6=Saturday) |
| timezone | string | "Africa/Johannesburg" | IANA timezone for availability |
| force | boolean | false | If true, update even if bookings conflict |

**Example with lunch break:**
```json
{
  "schedule": {
    "0": [],
    "1": [{"start": "09:00", "end": "12:00"}, {"start": "13:00", "end": "17:00"}],
    "2": [{"start": "09:00", "end": "12:00"}, {"start": "13:00", "end": "17:00"}],
    "3": [{"start": "09:00", "end": "12:00"}, {"start": "13:00", "end": "17:00"}],
    "4": [{"start": "09:00", "end": "12:00"}, {"start": "13:00", "end": "17:00"}],
    "5": [{"start": "09:00", "end": "12:00"}, {"start": "13:00", "end": "17:00"}],
    "6": []
  },
  "timezone": "Africa/Johannesburg"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "availability": { ... },
    "conflicts": []
  }
}
```

**Conflict Response (409):**
Returned when `force=false` and existing bookings fall outside the new availability.
```json
{
  "success": false,
  "error": "3 existing booking(s) would fall outside the new availability. Set force=true to update anyway.",
  "conflicts": [
    {
      "id": "booking-uuid",
      "startTime": "2025-01-20T09:00:00.000Z",
      "endTime": "2025-01-20T10:00:00.000Z",
      "guestName": "John Doe",
      "guestEmail": "john@example.com",
      "meetingTypeName": "30 Minute Meeting"
    }
  ]
}
```

---

### Bookings

#### List Bookings
```
GET /scheduler/bookings
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| page | number | Page number |
| limit | number | Items per page |
| status | enum | Filter by status |
| meetingTypeId | uuid | Filter by meeting type |
| startDate | datetime | Filter from date |
| endDate | datetime | Filter to date |
| guestEmail | email | Filter by guest email |

**Booking Statuses:** `pending`, `confirmed`, `cancelled`, `completed`, `no_show`

---

#### Get Booking
```
GET /scheduler/bookings/:id
```

---

#### Create Booking
```
POST /scheduler/bookings
```

**Request Body:**
```json
{
  "meetingTypeId": "uuid",
  "startTime": "2024-01-20T14:00:00.000Z",
  "guestName": "John Doe",
  "guestEmail": "john@example.com",
  "guestPhone": "+1234567890",
  "guestNotes": "Looking forward to discussing the project",
  "timezone": "Africa/Johannesburg"
}
```

---

#### Update Booking
```
PATCH /scheduler/bookings/:id
```

---

#### Cancel Booking
```
POST /scheduler/bookings/:id/cancel
```

Cancels a booking and performs cleanup operations:
- Sends cancellation email to guest
- Deletes Google Calendar event (if integrated)
- Deletes Zoom meeting (if created)
- Updates linked CRM activity status
- Clears cancel/reschedule tokens

**Request Body:**
```json
{
  "cancellationReason": "Schedule conflict",
  "cancelledBy": "host"
}
```

**Side Effects:**
- Guest receives cancellation email notification
- If `cancelledBy: "guest"`, host receives email + in-app notification
- External calendar/video integrations are cleaned up

---

#### Get Calendar Bookings
```
GET /scheduler/bookings/calendar
```

Returns bookings for calendar display with contact details included. Optimized for calendar view rendering.

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| startDate | datetime | Yes | ISO datetime for range start |
| endDate | datetime | Yes | ISO datetime for range end |
| status | enum | No | Filter by booking status |

**Response:**
```json
{
  "success": true,
  "data": {
    "bookings": [
      {
        "id": "uuid",
        "status": "confirmed",
        "startTime": "2024-01-20T14:00:00.000Z",
        "endTime": "2024-01-20T14:30:00.000Z",
        "guestName": "John Doe",
        "guestEmail": "john@example.com",
        "meetingType": {
          "id": "uuid",
          "name": "Discovery Call",
          "color": "#3b82f6",
          "locationType": "video"
        },
        "contact": {
          "id": "uuid",
          "firstName": "John",
          "lastName": "Doe",
          "email": "john@example.com",
          "phone": "+1234567890"
        }
      }
    ]
  }
}
```

---

### Available Slots

#### Get Available Slots
```
GET /scheduler/available-slots
```

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| meetingTypeId | uuid | Yes | Meeting type |
| date | YYYY-MM-DD | Yes | Date to check |
| timezone | string | No | Timezone (default: Africa/Johannesburg) |

---

### Public Booking (No Auth)

#### Get Tenant Booking Page
```
GET /scheduler/public/:tenantSlug
```

Returns all public meeting types for a tenant.

---

#### Get Public Meeting Type
```
GET /scheduler/public/:tenantSlug/:meetingSlug
```

---

#### Get Public Available Slots
```
GET /scheduler/public/:tenantSlug/:meetingSlug/slots
```

---

#### Create Public Booking
```
POST /scheduler/public/:tenantSlug/:meetingSlug/book
```

**Rate Limit:** 5 bookings/hour per IP

---

## Notifications API

User notifications system.

**Base Path:** `/notifications`

### List Notifications
```
GET /notifications
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| unreadOnly | boolean | false | Only unread |
| limit | number | 50 | Items per page |
| offset | number | 0 | Pagination offset |

---

### Get Unread Count
```
GET /notifications/unread-count
```

---

### Mark as Read
```
PATCH /notifications/:id/read
```

---

### Mark All as Read
```
POST /notifications/mark-all-read
```

---

### Delete Notification
```
DELETE /notifications/:id
```

---

### Notification Types

| Type | Trigger |
|------|---------|
| `task_assigned` | Task assigned to user |
| `task_due` | Task deadline approaching |
| `task_completed` | Assigned task completed |
| `email_received` | New email in inbox |
| `sequence_reply` | Contact replied to sequence |
| `contact_created` | New contact created |
| `deal_won` | Deal marked as won |
| `deal_lost` | Deal marked as lost |
| `quote_viewed` | Quote viewed via public link |
| `quote_accepted` | Quote accepted |
| `quote_rejected` | Quote rejected |
| `meeting_booked` | Meeting booked via scheduler |
| `mention` | User mentioned |
| `system` | System notification |

---

## Custom Fields API

Define custom fields for entities.

**Base Path:** `/custom-fields`

### Field Types

| Type | Description | Validation Options |
|------|-------------|-------------------|
| `text` | Single-line text | `maxLength` |
| `long_text` | Multi-line text | `maxLength` |
| `number` | Numeric value | `minValue`, `maxValue` |
| `currency` | Currency amount | `minValue`, `maxValue` |
| `date` | Date only | - |
| `datetime` | Date and time | - |
| `single_select` | Dropdown | `options` (required) |
| `multi_select` | Multiple selection | `options` (required) |
| `checkbox` | Boolean | - |
| `url` | URL/link | - |
| `email` | Email address | - |
| `phone` | Phone number | - |

### List Custom Fields
```
GET /custom-fields?entityType=contact
```

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| entityType | enum | Yes | `contact`, `deal`, or `company` |
| includeInactive | boolean | No | Include inactive fields |

---

### Get Custom Field
```
GET /custom-fields/:id
```

---

### Create Custom Field
```
POST /custom-fields
```

**Request Body:**
```json
{
  "entityType": "contact",
  "fieldKey": "linkedin_profile",
  "name": "LinkedIn Profile",
  "description": "Contact's LinkedIn URL",
  "fieldType": "url",
  "isRequired": false,
  "order": 0
}
```

**Request Body (Select Field):**
```json
{
  "entityType": "deal",
  "fieldKey": "priority_level",
  "name": "Priority Level",
  "fieldType": "single_select",
  "options": ["Low", "Medium", "High", "Critical"],
  "isRequired": true
}
```

---

### Update Custom Field
```
PATCH /custom-fields/:id
```

> **Note:** `fieldKey` cannot be changed after creation.

---

### Delete Custom Field
```
DELETE /custom-fields/:id
```

---

### Reorder Custom Fields
```
POST /custom-fields/reorder?entityType=contact
```

**Request Body:**
```json
{
  "fieldIds": ["uuid1", "uuid2", "uuid3"]
}
```

---

### Validate Custom Field Values
```
POST /custom-fields/validate?entityType=contact
```

**Request Body:**
```json
{
  "linkedin_profile": "https://linkedin.com/in/johndoe",
  "priority_level": "High"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "valid": true,
    "errors": {}
  }
}
```

---

## Data Builder API

Create and manage custom data tables with flexible schemas.

**Base Path:** `/data`

### List Tables
```
GET /data/tables
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| includeDeleted | boolean | Include soft-deleted tables |

---

### Get Table
```
GET /data/tables/:id
```

---

### Create Table
```
POST /data/tables
```

**Request Body:**
```json
{
  "name": "Inventory Items",
  "description": "Track inventory across locations"
}
```

---

### Update Table
```
PATCH /data/tables/:id
```

---

### Delete Table
```
DELETE /data/tables/:id
```

---

### List Records
```
GET /data/tables/:id/records
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| page | number | Page number (default: 1) |
| limit | number | Records per page (default: 50, max: 100) |
| sortField | string | Field slug to sort by |
| sortOrder | enum | `asc` or `desc` |
| search | string | Full-text search across text fields |
| filters | JSON | Field-value filter object |

---

### Create Record
```
POST /data/tables/:id/records
```

**Request Body:**
```json
{
  "data": {
    "field_slug": "value",
    "another_field": 123
  }
}
```

---

### Update Record
```
PATCH /data/tables/:tableId/records/:recordId
```

---

### Delete Record
```
DELETE /data/tables/:tableId/records/:recordId
```

---

### Import Records
```
POST /data/tables/:id/import
```

Import records from CSV content.

**Request Body:**
```json
{
  "csvContent": "name,email,quantity\nJohn,john@example.com,10\nJane,jane@example.com,5",
  "columnMapping": {
    "name": "full_name",
    "email": "email_address",
    "quantity": "qty"
  },
  "skipFirstRow": true,
  "updateExisting": false,
  "uniqueFieldSlug": "email_address"
}
```

**Request Body Fields:**

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| csvContent | string | Yes | - | Raw CSV content as a string |
| columnMapping | object | No | auto | Map of CSV column names to field slugs. If not provided, auto-mapping is attempted by matching column names to field slugs/names |
| skipFirstRow | boolean | No | true | Skip the first row (header row) |
| updateExisting | boolean | No | false | Update existing records if unique field matches |
| uniqueFieldSlug | string | No | - | Field slug to use for matching existing records (required if updateExisting is true) |

**Response:**
```json
{
  "success": true,
  "data": {
    "imported": 15,
    "updated": 3,
    "skipped": 2,
    "errors": [
      { "row": 5, "error": "Invalid email format" },
      { "row": 12, "error": "Required field 'name' is missing" }
    ]
  }
}
```

**Notes:**
- Maximum 100 errors are collected before stopping
- Value type conversion is automatic based on field type
- Checkbox fields accept: `true`, `yes`, `1`, `x`, `✓`, `y` as true values
- Multi-select fields split values by comma or semicolon
- Date fields accept ISO 8601 format

---

### Export Records
```
GET /data/tables/:id/export
```

Export records to CSV format.

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| format | enum | `csv` (default) |
| fields | string | Comma-separated field slugs to include |

---

## Public Quote API

Publicly accessible quote endpoints (no authentication required).

### View Public Quote
```
GET /public/q/:token
```

---

### Download Public PDF
```
GET /public/q/:token/pdf
```

---

## Task Endpoints (Cloud Tasks/Scheduler)

Internal endpoints called by Google Cloud Tasks.

### Quote Expiry
```
POST /tasks/quote-expiry
```

Marks expired quotes. Called daily by Cloud Scheduler.

---

## Integrations API

Manage calendar and video conferencing integrations.

**Base Path:** `/integrations`

### Get Integration Status
```
GET /integrations/status
```

Returns the status of all configured integrations (Google Calendar, Zoom).

**Response:**
```json
{
  "calendar": {
    "google": {
      "provider": "google",
      "email": "user@gmail.com",
      "calendarId": "primary",
      "syncEnabled": true,
      "checkConflicts": true,
      "createEvents": true,
      "status": "active",
      "lastSyncedAt": "2026-01-07T12:00:00.000Z"
    },
    "outlook": null
  },
  "zoom": {
    "email": "user@example.com",
    "zoomUserId": "abc123",
    "status": "active"
  }
}
```

---

### Connect Google Calendar
```
GET /integrations/calendar/google/connect
```

Initiates Google Calendar OAuth flow. Redirects user to Google's consent screen.

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| returnUrl | string | URL to redirect after OAuth (default: `/settings`) |

**Flow:**
1. User is redirected to Google OAuth consent screen
2. After authorization, Google redirects to `/integrations/calendar/google/callback`
3. Backend stores tokens and redirects to `returnUrl` with `?connected=google_calendar`

---

### Google Calendar OAuth Callback
```
GET /integrations/calendar/google/callback
```

Handles OAuth callback from Google. Not called directly by clients.

---

### Disconnect Google Calendar
```
DELETE /integrations/calendar/google
```

Removes the Google Calendar integration.

**Response:**
```json
{
  "success": true
}
```

---

### List Google Calendars
```
GET /integrations/calendar/google/calendars
```

Returns all calendars from the user's connected Google account.

**Response:**
```json
{
  "calendars": [
    {
      "id": "primary",
      "summary": "My Calendar",
      "primary": true
    },
    {
      "id": "work@group.calendar.google.com",
      "summary": "Work Calendar",
      "primary": false
    }
  ]
}
```

---

### Update Google Calendar Settings
```
PATCH /integrations/calendar/google
```

**Request Body:**
```json
{
  "calendarId": "work@group.calendar.google.com",
  "syncEnabled": true,
  "checkConflicts": true,
  "createEvents": true
}
```

| Field | Type | Description |
|-------|------|-------------|
| calendarId | string | Calendar ID to use for sync |
| syncEnabled | boolean | Enable calendar sync |
| checkConflicts | boolean | Block time slots with existing events |
| createEvents | boolean | Create calendar events for bookings |

---

### Connect Zoom
```
GET /integrations/zoom/connect
```

Initiates Zoom OAuth flow. Redirects user to Zoom's consent screen.

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| returnUrl | string | URL to redirect after OAuth (default: `/settings`) |

**Flow:**
1. User is redirected to Zoom OAuth consent screen
2. After authorization, Zoom redirects to `/integrations/zoom/callback`
3. Backend stores tokens and redirects to `returnUrl` with `?connected=zoom`

---

### Zoom OAuth Callback
```
GET /integrations/zoom/callback
```

Handles OAuth callback from Zoom. Not called directly by clients.

---

### Disconnect Zoom
```
DELETE /integrations/zoom
```

Removes the Zoom integration.

**Response:**
```json
{
  "success": true
}
```

---

### How Calendar/Video Integration Works

When calendar and video integrations are connected:

1. **Availability Checking**: When fetching available slots, the scheduler checks Google Calendar for busy times and excludes those slots.

2. **Zoom Meeting Creation**: When a booking is created for a meeting type with `locationType: "video"`, a Zoom meeting is automatically created and the join URL is stored on the booking.

3. **Calendar Event Creation**: When a booking is confirmed, a Google Calendar event is created with attendee information and optional Google Meet link.

4. **Cancellation Cleanup**: When a booking is cancelled, the associated Zoom meeting and Google Calendar event are deleted.

5. **Rescheduling**: When a booking is rescheduled, both the Zoom meeting and Google Calendar event are updated with the new time.

---

## Embed Widget

The scheduler can be embedded on external websites using the embed widget script.

### Script Include
```html
<script src="https://app.zorahcrm.com/embed.js"></script>
```

### Popup Mode
Opens scheduler in a popup window.

```javascript
ZorahScheduler.open('tenant-slug', 'meeting-type-slug', {
  width: 500,
  height: 700
});
```

### Inline Mode
Embeds scheduler in an iframe within a container.

```javascript
const iframe = ZorahScheduler.inline('#container', 'tenant-slug', 'meeting-type-slug', {
  width: '100%',
  height: '700px',
  borderRadius: '8px',
  onBookingComplete: (booking) => {
    console.log('Booking created:', booking);
  }
});

// Cleanup when done
iframe._cleanup();
```

### Widget Mode
Floating button that opens a popup.

```javascript
const button = ZorahScheduler.widget({
  tenantSlug: 'tenant-slug',
  meetingSlug: 'meeting-type-slug',
  buttonText: 'Book a Meeting',
  position: 'bottom-right', // or 'bottom-left', 'top-right', 'top-left'
  backgroundColor: '#10b981',
  textColor: '#ffffff'
});

// Remove widget
ZorahScheduler.removeWidget(button);
```

### PostMessage Events

The inline iframe emits events via `postMessage`:

| Event Type | Data | Description |
|------------|------|-------------|
| `zorah-booking-complete` | `{ booking: {...} }` | Booking was successfully created |
| `zorah-resize` | `{ height: number }` | Iframe content height changed |

---

## Changelog

| Date | Change |
|------|--------|
| 2026-01-07 | Added Integrations API (Google Calendar, Zoom) |
| 2026-01-07 | Added Embed Widget documentation |
| 2026-01-05 | Complete API documentation rewrite |
| 2026-01-05 | Added all missing modules (Contacts, Companies, Deals, etc.) |
| 2024-12-31 | Added change password endpoint |
| 2024-12-30 | Added two-layer rate limiting for login |
