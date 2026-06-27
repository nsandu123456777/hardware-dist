# Zorah CRM Troubleshooting Guide

## Overview

This document covers known issues, common errors, and debugging strategies for the Zorah CRM platform.

---

## Known Issues

### 500/401/403 Error Cascade on Page Load

**Symptoms:**
- Pages fail to load with a spinner or blank screen
- Browser console shows a cascade of errors:
  1. `500 Internal Server Error` on endpoints like `/notifications`, `/tenants/current`, `/dashboard`
  2. Followed by `401 Unauthorized` on subsequent requests
  3. Then `403 Forbidden` after auth state is cleared

**Example Console Output:**
```
GET http://localhost:4000/notifications 500 (Internal Server Error)
GET http://localhost:4000/tenants/current 500 (Internal Server Error)
GET http://localhost:4000/dashboard 401 (Unauthorized)
```

**Root Cause:**
The 500 errors are the primary issue - they indicate the backend is crashing on certain requests. The 401/403 errors are secondary, caused by the frontend clearing auth state after receiving server errors.

Possible backend causes:
- Database connection failure or timeout
- Missing tenant context (multi-tenant middleware issue)
- Unhandled null/undefined in service code
- Prisma query error

**This is NOT caused by:**
- Frontend code changes (CSS, component refactoring)
- Browser cache issues
- Network connectivity

**Debugging Steps:**

1. **Check the backend server console** - The actual stack trace will show the root cause:
   ```bash
   cd backend && npm run dev
   ```
   Look for error messages like:
   - `PrismaClientKnownRequestError` - Database query issues
   - `TypeError: Cannot read property of undefined` - Null reference
   - `Invalid tenant context` - Multi-tenant middleware issue

2. **Check database connectivity:**
   ```bash
   cd backend && npx prisma db pull
   ```
   If this fails, the database connection is the issue.

3. **Check environment variables:**
   Ensure `.env` has valid `DATABASE_URL` and all required secrets.

4. **Reset Prisma client:**
   ```bash
   cd backend && npx prisma generate
   ```

**Temporary Workaround:**
If only the auth state is stale (backend is actually running fine):
1. Log out via the UI
2. Clear browser localStorage: `localStorage.clear()`
3. Log back in

---

## Common Development Issues

### TypeScript Build Errors

**Issue:** `'variable' is declared but its value is never read`

**Solution:** For intentionally unused variables (e.g., props kept for interface clarity), use the underscore prefix pattern:
```typescript
function Component({ id: _id, name }: Props) {
  void _id  // Explicitly mark as intentionally unused
  // ...
}
```

### API Calls Returning 401 After Login

**Cause:** The auth token may not be properly attached to requests.

**Check:**
1. Verify `localStorage.getItem('auth-storage')` contains valid tokens
2. Ensure API interceptors in `frontend/src/lib/api.ts` are adding the `Authorization` header
3. Check that the `X-Tenant-ID` header is being sent

### React Query Cache Issues After Tenant Switch

**Symptom:** Data from previous tenant appears after switching workspaces.

**Solution:** The tenant switch handler should clear React Query cache:
```typescript
queryClient.clear()
setCurrentTenant(newTenant)
navigate('/')
```

This is implemented in `frontend/src/components/layout/Header.tsx`.

---

## Performance Issues

### Dashboard Slow to Load

The dashboard has been optimized with:
- Aggregated `/dashboard` API endpoint (single request instead of 7)
- 5-minute React Query staleTime
- Prefetching on login and hover

If still slow:
1. Check network tab for slow API responses
2. Check backend logs for slow database queries
3. Consider adding database indexes for commonly filtered fields

---

## Debugging Tools

### Backend Logging
The backend uses Pino for structured logging. Set log level in `.env`:
```
LOG_LEVEL=debug  # Options: trace, debug, info, warn, error
```

### Frontend React Query DevTools
React Query DevTools are available in development mode. Access via the floating button in the bottom-right corner.

### Database Inspection
```bash
# Open Prisma Studio to browse database
cd backend && npx prisma studio
```

---

## Getting Help

If issues persist:
1. Check the backend console for the actual error stack trace
2. Search existing documentation in `/docs/`
3. Review recent git commits for related changes
