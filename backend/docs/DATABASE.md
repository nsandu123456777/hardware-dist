# Database Configuration

## Overview

Zorah CRM uses PostgreSQL hosted on Supabase with connection pooling for scalability. This document explains the connection architecture and how to configure it for different environments.

## Connection Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         APPLICATION LAYER                            │
│                                                                      │
│   ┌──────────────┐          ┌──────────────┐                        │
│   │   Prisma     │          │   Prisma     │                        │
│   │   Client     │          │   Migrate    │                        │
│   └──────┬───────┘          └──────┬───────┘                        │
│          │                         │                                 │
│          │ DATABASE_URL            │ DIRECT_URL                      │
│          ▼                         ▼                                 │
│   ┌──────────────┐          ┌──────────────┐                        │
│   │   Supabase   │          │   Supabase   │                        │
│   │   Pooler     │          │   Database   │                        │
│   │  (PgBouncer) │          │   (Direct)   │                        │
│   │  Port 6543   │          │   Port 5432  │                        │
│   │  Transaction │          │              │                        │
│   │    Mode      │          │              │                        │
│   └──────┬───────┘          └──────┬───────┘                        │
│          │                         │                                 │
│          └─────────────┬───────────┘                                 │
│                        │                                             │
│                        ▼                                             │
│               ┌──────────────┐                                       │
│               │  PostgreSQL  │                                       │
│               │   Database   │                                       │
│               └──────────────┘                                       │
└─────────────────────────────────────────────────────────────────────┘
```

## Environment Variables

### DATABASE_URL (Application Queries)

Used for all application queries. Points to **Supabase Pooler in Transaction Mode**.

```bash
# Format
DATABASE_URL="postgresql://<user>:<password>@<pooler-host>:6543/<database>?pgbouncer=true&connection_limit=10"

# Example
DATABASE_URL="postgresql://postgres.xxxxx:password@aws-1-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=10"
```

**Key Parameters:**
| Parameter | Value | Description |
|-----------|-------|-------------|
| Port | `6543` | Transaction mode (connections returned after each query) |
| `pgbouncer=true` | Required | Enables Prisma compatibility with PgBouncer |
| `connection_limit=10` | Recommended | Limits connections from this instance |

### DIRECT_URL (Migrations Only)

Used for Prisma migrations and schema changes. Connects **directly to the database**.

```bash
# Format
DIRECT_URL="postgresql://<user>:<password>@<db-host>:5432/<database>"

# Example
DIRECT_URL="postgresql://postgres.xxxxx:password@db.xxxxx.supabase.co:5432/postgres"
```

**Why Direct Connection for Migrations?**
- Migrations require transactional DDL commands
- PgBouncer cannot handle certain migration operations
- Schema changes need a stable, persistent connection

## Prisma Schema Configuration

```prisma
// prisma/schema.prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

**How Prisma Uses These:**
- `url`: Used by Prisma Client for all queries (`prisma.xxx.findMany()`, etc.)
- `directUrl`: Used by Prisma CLI for migrations (`prisma migrate`, `prisma db push`)

## Connection Pooling Modes

### Transaction Mode (Port 6543) - **RECOMMENDED**

```
Client Request → PgBouncer → Connection from Pool → Execute Query → Return Connection to Pool
```

**Characteristics:**
- Connections returned to pool after each transaction
- Scales to thousands of concurrent requests
- Best for: Web applications, APIs, serverless

**Limitations:**
- No `SET` statements between queries in a transaction
- No prepared statements that persist across transactions
- No `LISTEN/NOTIFY`

### Session Mode (Port 5432) - **NOT RECOMMENDED for APIs**

```
Client Connect → PgBouncer → Dedicated Connection → Multiple Queries → Disconnect
```

**Characteristics:**
- Connection persists for entire session
- Limited to `pool_size` concurrent connections
- Best for: Interactive tools, long-running processes

**Why We Don't Use It:**
- Quickly exhausts connection pool under load
- Caused the "MaxClientsInSessionMode" error

## Connection Limits

### Supabase Free Tier
- Pool Size: ~15 connections
- Recommended `connection_limit`: 5-10

### Supabase Pro Tier
- Pool Size: ~50-100 connections (varies)
- Recommended `connection_limit`: 10-25

### Formula for `connection_limit`

```
connection_limit = pool_size / number_of_app_instances
```

**Example:**
- Pool size: 50 connections
- 5 application instances
- `connection_limit = 50 / 5 = 10`

## Troubleshooting

### Error: MaxClientsInSessionMode

**Cause:** Using Session Mode (port 5432) instead of Transaction Mode (port 6543).

**Fix:**
1. Change port from `5432` to `6543` in DATABASE_URL
2. Add `?pgbouncer=true&connection_limit=10`
3. Restart the application

### Error: Prepared statement already exists

**Cause:** PgBouncer in Transaction Mode doesn't support persistent prepared statements.

**Fix:** Ensure `pgbouncer=true` is in the DATABASE_URL. Prisma handles this automatically.

### Error: Cannot run migrations

**Cause:** Migrations running through pooler instead of direct connection.

**Fix:**
1. Ensure `directUrl` is set in `prisma/schema.prisma`
2. Ensure `DIRECT_URL` environment variable is set
3. Run `npx prisma migrate deploy` (will use DIRECT_URL automatically)

### Slow Database Queries

**Possible Causes:**
1. Too many concurrent connections exhausting pool
2. Long-running queries blocking connections

**Diagnosis:**
```bash
# Check active connections in Supabase Dashboard
# or use:
SELECT count(*) FROM pg_stat_activity WHERE state = 'active';
```

**Fixes:**
1. Reduce `connection_limit`
2. Optimize slow queries
3. Add database indexes

## Health Checks

### Built-in Health Check

```typescript
import { isDatabaseHealthy } from '@/config/database';

// Returns true if database is reachable
const healthy = await isDatabaseHealthy();
```

### Manual Health Check

```bash
# Check if database responds
curl http://localhost:4000/health

# Check if database is ready (includes db check)
curl http://localhost:4000/ready
```

## Production Checklist

- [ ] DATABASE_URL uses Transaction Mode (port 6543)
- [ ] DATABASE_URL includes `?pgbouncer=true`
- [ ] DATABASE_URL includes `&connection_limit=N`
- [ ] DIRECT_URL points to database directly (port 5432)
- [ ] Prisma schema has `directUrl` configured
- [ ] Connection limit appropriate for pool size / instances
- [ ] Health check endpoint configured
- [ ] Database monitoring enabled

## Scaling Considerations

### Horizontal Scaling (Multiple Instances)

When running multiple application instances:

```bash
# Instance 1
DATABASE_URL="...?pgbouncer=true&connection_limit=5"

# Instance 2
DATABASE_URL="...?pgbouncer=true&connection_limit=5"

# Total: 10 connections used from pool
```

### Vertical Scaling (Larger Pool)

To increase pool size:
1. Upgrade Supabase plan
2. Increase `connection_limit` proportionally
3. Monitor connection usage

### Read Replicas (Future)

For read-heavy workloads:
1. Configure read replica in Supabase
2. Use Prisma's `@prisma/extension-read-replicas`
3. Route read queries to replica

## References

- [Supabase Connection Pooling](https://supabase.com/docs/guides/database/connecting-to-postgres#connection-pooler)
- [Prisma with PgBouncer](https://www.prisma.io/docs/guides/performance-and-optimization/connection-management/configure-pg-bouncer)
- [PgBouncer Documentation](https://www.pgbouncer.org/config.html)
