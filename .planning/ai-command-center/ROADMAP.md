# AI Marketing Command Center - Roadmap

**Created:** 2026-01-25
**Status:** Planning

---

## Overview

This roadmap breaks the AI Marketing Command Center upgrade into 5 sequential phases. Each phase delivers working functionality and can be deployed independently.

---

## Phase 1: Core Primitives

**Goal:** Build the foundational chat UI components

**Scope:**
- ThreadContainer component (message list wrapper)
- MessageBubble component (user/assistant messages)
- ComposerInput component (text input + submit)
- StreamingText component (animated text display)
- ThinkingIndicator component (loading state)
- Basic message state management

**Requirements Covered:**
- FR-1.1, FR-1.2, FR-1.3, FR-1.4
- TR-1.1, TR-1.2, TR-1.3, TR-1.5, TR-1.6
- NFR-2.1, NFR-2.2, NFR-2.4, NFR-4.1

**Deliverables:**
- `/src/components/ai-command-center/primitives/` directory
- Working chat UI with streaming text
- Basic styling matching design system

**Dependencies:** None

---

## Phase 2: Tool Result UI

**Goal:** Create interactive components for AI tool results

**Scope:**
- ToolResultRenderer component (dynamic tool routing)
- ImageGenerationUI component
- CopyGenerationUI component
- SubjectLineUI component
- BrandComplianceUI component
- Loading/error/success states for each

**Requirements Covered:**
- FR-2.1, FR-2.2, FR-2.3, FR-2.4, FR-2.5
- TR-2.1, TR-2.2, TR-2.3, TR-2.4, TR-2.5
- NFR-2.6

**Deliverables:**
- `/src/components/ai-command-center/tools/` directory
- Rich tool result rendering
- Actions (copy, download, regenerate)

**Dependencies:** Phase 1

---

## Phase 3: Streaming Integration

**Goal:** Connect UI to backend streaming API

**Scope:**
- Extend useStreamAgentMessage hook
- Handle all 5 event types (text, tool_start, tool_result, done, error)
- Tool result insertion into message thread
- Error handling and retry logic
- Conversation state with useReducer

**Requirements Covered:**
- FR-1.5, FR-2.6, FR-2.7, FR-2.8
- FR-3.1, FR-3.2, FR-3.5
- TR-3.1, TR-4.1, TR-4.2
- TR-5.1, TR-5.2
- NFR-1.1, NFR-1.5

**Deliverables:**
- Updated streaming hook with callbacks
- Full message flow working end-to-end
- Error states with retry

**Dependencies:** Phase 1, Phase 2

---

## Phase 4: Brand Context & Suggestions

**Goal:** Add brand awareness and prompt suggestions

**Scope:**
- Brand selector in header
- Brand context passed to agent
- Brand guidelines sidebar (collapsible)
- PromptSuggestions component
- usePromptSuggestions hook
- Automotive-specific suggestions

**Requirements Covered:**
- FR-4.1, FR-4.2, FR-4.3, FR-4.4
- FR-5.1, FR-5.2, FR-5.3, FR-5.4
- TR-1.7, TR-3.3, TR-3.4

**Deliverables:**
- Brand-aware command center
- Contextual prompt suggestions
- Improved onboarding UX

**Dependencies:** Phase 3

---

## Phase 5: Polish & Migration

**Goal:** Complete UX polish and migrate from old UI

**Scope:**
- Conversation history persistence (useConversationHistory)
- Keyboard shortcuts
- Accessibility improvements
- Progress indicators for long operations
- Performance optimization
- Deprecate old ai-agent components
- Update navigation/routing

**Requirements Covered:**
- FR-1.6, FR-1.7, FR-3.3, FR-3.4
- TR-3.2
- NFR-1.2, NFR-1.3, NFR-1.4
- NFR-3.1, NFR-3.2, NFR-3.3, NFR-3.4
- NFR-5.1, NFR-5.2, NFR-5.3

**Deliverables:**
- Production-ready command center
- Old UI deprecated (not removed)
- Full accessibility compliance

**Dependencies:** Phase 4

---

## Phase Summary

| Phase | Name | Key Deliverable |
|-------|------|-----------------|
| 1 | Core Primitives | Basic chat UI with streaming |
| 2 | Tool Result UI | Interactive tool result components |
| 3 | Streaming Integration | Full backend integration |
| 4 | Brand Context & Suggestions | Brand awareness + prompt help |
| 5 | Polish & Migration | Production ready, old UI deprecated |

---

## Directory Structure (Final)

```
src/components/ai-command-center/
├── index.ts                    # Barrel export
├── MarketingCommandCenter.tsx  # Main page component
├── primitives/
│   ├── index.ts
│   ├── ThreadContainer.tsx
│   ├── MessageBubble.tsx
│   ├── ComposerInput.tsx
│   ├── StreamingText.tsx
│   ├── ThinkingIndicator.tsx
│   └── PromptSuggestions.tsx
├── tools/
│   ├── index.ts
│   ├── ToolResultRenderer.tsx
│   ├── ImageGenerationUI.tsx
│   ├── CopyGenerationUI.tsx
│   ├── SubjectLineUI.tsx
│   └── BrandComplianceUI.tsx
├── layout/
│   ├── index.ts
│   ├── CommandCenterHeader.tsx
│   └── BrandSidebar.tsx
└── hooks/
    ├── index.ts
    ├── useConversationHistory.ts
    ├── usePromptSuggestions.ts
    └── useMessageReducer.ts
```

---

## Risk Mitigation

| Risk | Phase | Mitigation |
|------|-------|------------|
| Streaming complexity | 3 | Reuse existing hook, add callbacks incrementally |
| Component coupling | 1-2 | Strict single responsibility, no cross-component imports |
| Performance issues | 3, 5 | Profile during Phase 3, optimize in Phase 5 |
| Pattern drift | All | Architecture review before each phase |

---

## Success Metrics

- [ ] All 5 phases completed
- [ ] Zero TypeScript errors
- [ ] All functional requirements checked
- [ ] All non-functional requirements checked
- [ ] Existing features still work
- [ ] Users prefer new interface (qualitative)

---

## Notes

- Each phase should be a separate planning session
- Test with real AI responses, not mocks
- Review ARCHITECTURE_PATTERNS.md before each phase
- No backend changes until Phase 5+ (if needed)
- Mobile is "usable" not "optimized"
