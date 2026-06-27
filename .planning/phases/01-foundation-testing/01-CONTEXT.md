# Phase 1: Foundation & Testing Infrastructure - Context

**Gathered:** 2026-01-16
**Status:** Ready for research

<vision>
## How This Should Work

Testing is a multi-purpose foundation for the entire v2.0 milestone:

1. **Confidence before shipping** - Tests give confidence to ship features knowing existing functionality isn't broken. When adding conversation assignment, I should know instantly if I've broken message sending.

2. **Development speed** - Tests should speed up development by catching issues early, not slow things down. The feedback loop should be fast - run relevant tests in seconds, not minutes.

3. **Production safety net** - When things break in production, tests help isolate and fix quickly. If a customer reports "assignments aren't working," I should be able to pinpoint the issue without debugging blind.

This is a production system with thousands of active users. The testing foundation needs to be rock solid before we start adding features.

</vision>

<essential>
## What Must Be Nailed

All of these are equally critical - can't compromise on any for a production system:

- **Multi-tenant isolation** - Absolutely cannot have data leaks between tenants. This is a dealbreaker for any SaaS product. Every query must be tested to ensure tenant boundaries are respected.

- **Core inbox operations** - The inbox is the heart of v2.0. Assignment, messages, notifications must be rock solid. If these break, the product is broken.

- **CI/CD automation** - Tests that don't run automatically are useless. Need pipeline that runs on every PR, blocks merge on failure, reports coverage.

</essential>

<specifics>
## Specific Ideas

No specific testing framework preferences - use best practices:
- Vitest is already in the codebase, extend those patterns
- Mock external services appropriately (Chatwoot, email providers)
- Use judgment on what needs E2E vs unit vs integration

Trust the builder to make the right technical decisions on tooling.

</specifics>

<notes>
## Additional Context

This phase exists because we're building for scale:
- Thousands of active users
- Production-grade code required
- No tech debt accumulation
- System must be maintainable long-term

The testing foundation is an investment that pays off across all subsequent phases. Every feature in phases 2-10 will be built on this foundation.

</notes>

---

*Phase: 01-foundation-testing*
*Context gathered: 2026-01-16*
