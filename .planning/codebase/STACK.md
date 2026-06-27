# Technology Stack

**Analysis Date:** 2026-01-16

## Languages

**Primary:**
- TypeScript 5.6-5.7 - All application code (frontend and backend)

**Secondary:**
- JavaScript ES2020+ - Configuration files (Vite, Tailwind, etc.)

## Runtime

**Environment:**
- Node.js >=20.0.0

**Package Manager:**
- npm (package-lock.json present in both frontend and backend)
- Lockfiles: `backend/package-lock.json`, `frontend/package-lock.json`

## Frameworks

**Core:**
- Fastify 4.28.1 - Backend web server (chosen for performance and TypeScript support)
- React 18.3.1 - Frontend UI library
- React Router DOM 6.28.0 - Frontend routing
- Vite 5.4.10 - Frontend build tool and dev server
- Prisma 5.22.0 - Database ORM and migrations

**Testing:**
- Vitest 4.0.16 - Backend test runner with coverage via @vitest/coverage-v8
- No frontend testing framework detected

**Build/Dev:**
- tsx 4.19.2 - TypeScript execution for development (backend)
- tsc (TypeScript Compiler) - Production builds
- Vite - Frontend bundler with React plugin (@vitejs/plugin-react 4.3.3)
- Prisma CLI - Database migrations and code generation

## Key Dependencies

**Critical:**
- @prisma/client 5.22.0 - Database access layer
- @fastify/jwt 7.2.4 - Authentication and token management
- @fastify/cors 9.0.1 - Cross-origin resource sharing
- @fastify/cookie 9.3.1 - Cookie parsing and management
- axios 1.7.7 - HTTP client for frontend API calls
- zod 3.23.8 - Schema validation (shared between frontend and backend)

**Infrastructure:**
- @google-cloud/storage 7.18.0 - File upload storage (avatars, attachments)
- @google-cloud/tasks 6.2.1 - Background job queue and scheduling
- googleapis 169.0.0 - Google Calendar API integration
- socket.io 4.8.3 (backend) + socket.io-client 4.8.3 (frontend) - Real-time WebSocket communication
- pino 9.0.0 - Structured logging (with pino-pretty for development)
- bcrypt 5.1.1 - Password hashing
- jsonwebtoken 9.0.3 - JWT token creation/verification
- dotenv 17.2.3 - Environment variable management

**Frontend UI:**
- @radix-ui/react-* - Headless UI component primitives (17 packages)
- Tailwind CSS 3.4.14 - Utility-first CSS framework
- tailwindcss-animate 1.0.7 - Animation utilities
- lucide-react 0.460.0 - Icon library
- @tanstack/react-query 5.60.0 - Data fetching and caching
- zustand 5.0.0 - Lightweight state management
- react-hook-form 7.53.0 - Form handling with @hookform/resolvers 3.9.0

**Email & Communication:**
- nodemailer 7.0.12 - SMTP email sending
- imap 0.8.19 - Email inbox synchronization
- mailparser 3.9.1 - Email parsing
- @tiptap/react 3.15.3 + extensions - Rich text editor for email composition

**Data Processing:**
- date-fns 4.1.0 - Date manipulation (shared between frontend and backend)
- date-fns-tz 3.2.0 - Timezone handling (backend)
- mathjs 15.1.0 - Mathematical calculations (backend, likely for pricing)
- papaparse 5.5.3 - CSV parsing (backend)
- pdfkit 0.17.2 - PDF generation (backend, for quotes/invoices)
- sanitize-html 2.17.0 - HTML sanitization (backend)
- dompurify 3.3.1 - HTML sanitization (frontend)

**Developer Experience:**
- @dnd-kit/* - Drag and drop functionality (frontend)
- react-image-crop 11.0.10 - Image cropping (frontend)
- @tanstack/react-virtual 3.13.18 - Virtual scrolling (frontend)
- class-variance-authority 0.7.0 + clsx 2.1.1 + tailwind-merge 2.5.4 - Conditional CSS class utilities

## Configuration

**Environment:**
- Backend: `backend/.env` (validated with Zod schema in `backend/src/config/env.ts`)
- Frontend: `frontend/.env` (Vite environment variables prefixed with `VITE_`)
- Examples: `.env.example` files in root, backend, and frontend directories
- Critical vars: DATABASE_URL, SUPABASE_*, JWT_SECRET, ENCRYPTION_SECRET, GCP_PROJECT_ID (optional in dev)

**Build:**
- Backend: `backend/tsconfig.json` - ES2022, NodeNext modules, paths alias `@/*`
- Frontend: `frontend/tsconfig.json` - ES2020, bundler resolution, JSX react-jsx, paths alias `@/*`
- Frontend bundler: `frontend/vite.config.ts` - Code splitting, manual chunks, dev proxy to port 4000
- Backend test: `backend/vitest.config.ts` - Node environment, coverage via V8

**Type System:**
- strict: true (both projects)
- Generated Prisma types from `backend/prisma/schema.prisma`
- Path aliases: `@/*` maps to `./src/*` in both projects

## Platform Requirements

**Development:**
- Node.js >=20.0.0
- PostgreSQL database (local or Supabase)
- Optional: Google Cloud credentials for storage/tasks (gracefully degrades)
- Port 4000 (backend), Port 3000 (frontend dev server with Vite proxy)

**Production:**
- Google Cloud Platform (Cloud Run deployment target)
- Supabase PostgreSQL with connection pooler (pgbouncer=true, port 6543)
- Google Cloud Storage (file uploads)
- Google Cloud Tasks (background jobs)
- Environment: serverless containers

---

*Stack analysis: 2026-01-16*
