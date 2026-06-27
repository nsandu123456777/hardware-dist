# AI Marketing Command Center Upgrade

## Project Overview

Transform the existing AI Marketing features from a form-heavy, siloed experience into a modern, conversation-first AI agent interface inspired by industry-leading patterns from assistant-ui, Vercel AI SDK, and prompt-kit.

**Created:** 2026-01-25
**Status:** Planning

---

## Business Context

### Problem Statement

The current AI Marketing implementation has:
- **Form-heavy UX** - Users fill forms instead of conversing naturally
- **No Generative UI** - Tool results display as plain data, not interactive components
- **No Real-Time Feedback** - Users wait without seeing progress
- **Siloed Tools** - Each generator (Image, Copy, Subject Lines) is separate
- **Missing Modern Patterns** - No reasoning display, source citations, or chain-of-thought

### Target Outcome

A unified, intelligent AI Marketing Command Center where:
- Chat is the primary interface
- Tool calls render as rich, interactive components
- Users see real-time progress and AI reasoning
- One assistant handles all marketing tasks
- Brand context adapts the experience automatically

---

## Technical Scope

### In Scope

1. **New Component Library** - Composable AI chat primitives
2. **Generative UI** - Interactive tool result components
3. **Enhanced Streaming** - Progress indicators, partial results
4. **Unified Layout** - New MarketingCommandCenter page
5. **Smart Features** - Prompt suggestions, brand memory

### Out of Scope

- Backend AI service changes (already working)
- New AI capabilities (use existing tools)
- Campaign sending infrastructure
- A/B testing UI (separate feature)

---

## Architecture Decisions

### Decision 1: Build Custom Components (Not Use Library)

**Choice:** Build our own component library following assistant-ui patterns

**Rationale:**
- Full control over design system
- No external dependencies
- Matches existing shadcn/ui patterns in codebase
- Can optimize for automotive dealership use cases
- Reference assistant-ui patterns without adding dependency

### Decision 2: Feature-Based Organization

**Choice:** Create `src/components/ai-command-center/` directory

**Rationale:**
- Follows existing pattern (`deals/`, `contacts/`, `vehicles/`)
- Clear separation from existing `ai-agent/` (which we'll deprecate)
- Easy to maintain and extend

### Decision 3: Incremental Migration

**Choice:** Build new components alongside existing, then migrate

**Rationale:**
- No breaking changes during development
- Can test new UI before removing old
- Lower risk deployment

---

## Existing Patterns to Follow

### From ARCHITECTURE_PATTERNS.md

| Pattern | How We'll Apply It |
|---------|-------------------|
| Component organization | Feature-based: `ai-command-center/primitives/`, `ai-command-center/tools/` |
| Naming convention | PascalCase: `ThreadContainer.tsx`, `ImageGenerationUI.tsx` |
| Barrel exports | `index.ts` in each subdirectory |
| cn() utility | All className merging |
| Hook structure | Query keys pattern for any new hooks |
| TypeScript | Interface for objects, type for unions |

### From BACKEND_PATTERNS.md

| Pattern | How We'll Apply It |
|---------|-------------------|
| SSE streaming | Use existing stream endpoint, add progress events |
| Event types | Handle all 5 types (text, tool_start, tool_result, done, error) |
| Type alignment | Frontend types mirror backend exactly |

---

## Dependencies

### External (No New Installs Needed)
- React 18+
- @tanstack/react-query
- Tailwind CSS
- shadcn/ui components
- lucide-react icons
- sonner (toasts)

### Internal
- `/src/hooks/api/useAIAgent.ts` - Streaming hook
- `/src/hooks/api/useAIGeneration.ts` - Generation hooks
- `/src/hooks/api/useBrands.ts` - Brand context
- `/src/lib/api.ts` - Axios client
- `/src/types/api.ts` - Shared types

---

## Success Criteria

1. **Functional:** All existing AI features accessible via chat interface
2. **Performance:** Streaming renders smoothly without jank
3. **UX:** Users prefer new interface over form-based (qualitative)
4. **Code Quality:** Zero TypeScript errors, follows all patterns
5. **Maintainability:** Components are composable and reusable

---

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Streaming complexity | High | Reuse existing useStreamAgentMessage hook |
| Component proliferation | Medium | Strict component boundaries, document composition |
| Pattern drift | Medium | Architecture review before each phase |
| Performance with images | Medium | Lazy load, proper image sizing |

---

## Team Notes

- Reference assistant-ui source code for patterns, don't copy directly
- Test with actual AI responses, not mocked data
- Consider automotive dealership context (vehicle spotlights, inventory)
- Mobile responsiveness is secondary but should not break
