# Zorah CRM

[![Tests](https://github.com/your-org/zorah_crm/actions/workflows/test.yml/badge.svg)](https://github.com/your-org/zorah_crm/actions/workflows/test.yml)
[![Backend Tests](https://github.com/your-org/zorah_crm/actions/workflows/backend-tests.yml/badge.svg)](https://github.com/your-org/zorah_crm/actions/workflows/backend-tests.yml)
[![Frontend Tests](https://github.com/your-org/zorah_crm/actions/workflows/frontend-tests.yml/badge.svg)](https://github.com/your-org/zorah_crm/actions/workflows/frontend-tests.yml)

A modern, AI-powered CRM platform built with React and Node.js.

## Features
- Contact & Company Management
- Deal Pipeline (Kanban + List views)
- Activity Tracking
- Scheduler with Booking Management
  - Google Calendar Integration (availability sync)
  - Zoom Integration (auto-generate meeting links)
  - Embeddable Widget for external websites
- Knowledge Base
- Custom Fields & Objects
- Reporting & Analytics
- White-label Support
- AI Agent Integration

## Tech Stack
- **Frontend:** React 18, TypeScript, TailwindCSS, shadcn/ui, React Query
- **Backend:** Node.js, Fastify, PostgreSQL, Prisma
- **Auth:** JWT with refresh token rotation
- **Real-time:** WebSockets (planned)

## Quick Start

```bash
# Clone and install
git clone <repo-url>
cd zorah_crm

# Backend setup
cd backend
cp .env.example .env  # Edit with your values
npm install
npm run db:push
npm run db:generate
npm run dev

# Frontend setup (new terminal)
cd frontend
npm install
npm run dev
```

## Documentation

| Document | Description |
|----------|-------------|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture, tech stack, patterns |
| [docs/REFACTORING_GUIDE.md](docs/REFACTORING_GUIDE.md) | Component refactoring procedures |
| [AUDIT_REPORT.md](AUDIT_REPORT.md) | Codebase audit findings and fixes |
| [backend/.env.example](backend/.env.example) | Environment variable documentation |

## Project Structure

```
zorah_crm/
├── backend/           # Fastify API server
│   ├── prisma/        # Database schema
│   └── src/
│       ├── config/    # Environment, database
│       ├── middleware/# Auth, tenant, permissions
│       ├── modules/   # Feature modules
│       └── utils/     # Shared utilities
│
├── frontend/          # React SPA
│   └── src/
│       ├── components/# UI components (feature-based)
│       ├── hooks/     # Custom React hooks
│       ├── lib/       # API client, utilities
│       ├── pages/     # Page components
│       ├── store/     # Zustand stores
│       └── types/     # TypeScript types
│
└── docs/              # Documentation
```

## Development

### Code Quality Standards
- Page components: < 500 lines
- Individual components: < 200 lines
- Feature-based component organization
- Barrel exports via `index.ts`

### Building
```bash
# Frontend
cd frontend && npm run build

# Backend
cd backend && npm run build
```

## Contributing

1. Check [AUDIT_REPORT.md](AUDIT_REPORT.md) for open issues
2. Follow patterns in [docs/REFACTORING_GUIDE.md](docs/REFACTORING_GUIDE.md)
3. Ensure build passes before PR

## License

Proprietary - All rights reserved
