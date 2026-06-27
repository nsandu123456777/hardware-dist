# Zorah CRM Documentation

This directory contains technical documentation for Zorah CRM.

## Quick Links

### Active (Automotive Client Launch)

| Document | Description |
|----------|-------------|
| [Automotive Launch Checklist](./AUTOMOTIVE_LAUNCH_CHECKLIST.md) | **START HERE** - Client launch preparation |

### Reference (Full CRM - Future)

| Document | Description |
|----------|-------------|
| [Production Best Practices](./PRODUCTION_BEST_PRACTICES.md) | Comprehensive guide to production patterns |
| [Implementation Roadmap](./IMPLEMENTATION_ROADMAP.md) | Phased plan for full production hardening |

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENTS                                  │
├─────────────────┬─────────────────┬─────────────────────────────┤
│   Web App       │   Mobile App    │   Public Booking Pages      │
│   (React/Vite)  │   (Expo RN)     │   (React/Vite)              │
└────────┬────────┴────────┬────────┴──────────────┬──────────────┘
         │                 │                       │
         └─────────────────┴───────────────────────┘
                           │
                    ┌──────▼──────┐
                    │   NGINX     │  (Load Balancer / Reverse Proxy)
                    │   / CDN     │
                    └──────┬──────┘
                           │
              ┌────────────┴────────────┐
              │                         │
       ┌──────▼──────┐          ┌───────▼───────┐
       │   Backend   │          │   WebSocket   │
       │   (Fastify) │          │   Server      │
       └──────┬──────┘          └───────┬───────┘
              │                         │
              └────────────┬────────────┘
                           │
         ┌─────────────────┼─────────────────┐
         │                 │                 │
   ┌─────▼─────┐    ┌──────▼──────┐   ┌──────▼──────┐
   │ PostgreSQL│    │    Redis    │   │  External   │
   │ (Supabase)│    │   (Cache)   │   │    APIs     │
   └───────────┘    └─────────────┘   └─────────────┘
```

## Technology Stack

### Frontend (Web)
- **Framework:** React 18 + TypeScript
- **Build Tool:** Vite 5
- **State:** Zustand + TanStack Query
- **UI:** Tailwind CSS + shadcn/ui + Radix
- **Routing:** React Router v6

### Frontend (Mobile)
- **Framework:** Expo SDK 55 (React Native 0.83)
- **Navigation:** Expo Router
- **State:** Zustand + TanStack Query
- **UI:** NativeWind (Tailwind for RN)

### Backend
- **Runtime:** Node.js 20+
- **Framework:** Fastify 4
- **ORM:** Prisma 5
- **Validation:** Zod
- **Auth:** JWT with refresh tokens

### Database & Storage
- **Primary DB:** PostgreSQL (Supabase)
- **Cache:** Redis
- **File Storage:** Supabase Storage / S3-compatible

### Observability
- **Tracing:** OpenTelemetry
- **Metrics:** Prometheus
- **Logging:** Pino
- **Errors:** Sentry

## Development Setup

See the main [README.md](../README.md) for development setup instructions.

## Contributing

1. Read the [CLAUDE.md](../CLAUDE.md) file for coding standards
2. Follow the patterns in [Production Best Practices](./PRODUCTION_BEST_PRACTICES.md)
3. Run tests before submitting PRs
4. Ensure code passes linting and type checks

## Support

For questions or issues, contact the development team.
