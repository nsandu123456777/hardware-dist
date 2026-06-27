# AI Marketing Command Center - Requirements

**Created:** 2026-01-25
**Status:** Draft

---

## Functional Requirements

### FR-1: Chat-First Interface

- [ ] **FR-1.1** Users can type natural language prompts to interact with AI
- [ ] **FR-1.2** Chat supports markdown rendering in AI responses
- [ ] **FR-1.3** Chat displays typing indicator during AI response generation
- [ ] **FR-1.4** Chat shows partial text as it streams from the backend
- [ ] **FR-1.5** Previous messages persist in conversation thread
- [ ] **FR-1.6** Users can start a new conversation (clear thread)
- [ ] **FR-1.7** Conversation history is saved per user per session

### FR-2: Generative UI (Tool Results)

- [ ] **FR-2.1** Image generation results display as interactive image cards
- [ ] **FR-2.2** Copy generation results display as editable text blocks
- [ ] **FR-2.3** Subject line results display as selectable list with A/B test option
- [ ] **FR-2.4** Brand compliance results display as score card with breakdown
- [ ] **FR-2.5** Tool results are expandable/collapsible
- [ ] **FR-2.6** Users can copy generated content to clipboard
- [ ] **FR-2.7** Users can download generated images
- [ ] **FR-2.8** Users can regenerate any tool result

### FR-3: Real-Time Progress

- [ ] **FR-3.1** Display "thinking" state when AI is processing
- [ ] **FR-3.2** Show tool name when tool execution starts
- [ ] **FR-3.3** Display progress indicator during image generation
- [ ] **FR-3.4** Show token/cost information on completion (optional toggle)
- [ ] **FR-3.5** Error states display with retry option

### FR-4: Brand Context

- [ ] **FR-4.1** Brand selector dropdown in command center header
- [ ] **FR-4.2** Selected brand context passed to all AI requests
- [ ] **FR-4.3** Brand guidelines displayed in collapsible sidebar
- [ ] **FR-4.4** Brand compliance score shown for generated copy
- [ ] **FR-4.5** Brand colors/fonts influence UI theming (optional)

### FR-5: Prompt Suggestions

- [ ] **FR-5.1** Display suggested prompts when chat is empty
- [ ] **FR-5.2** Suggestions are contextual (based on brand, recent activity)
- [ ] **FR-5.3** Clicking suggestion populates input field
- [ ] **FR-5.4** Automotive-specific suggestions (vehicle spotlight, inventory promo)

### FR-6: Unified Tool Access

- [ ] **FR-6.1** All existing tools accessible via chat (image, copy, subject lines)
- [ ] **FR-6.2** Agent automatically selects appropriate tool based on prompt
- [ ] **FR-6.3** Users can explicitly request specific tools
- [ ] **FR-6.4** Multi-tool workflows supported (e.g., "create image and copy")

---

## Non-Functional Requirements

### NFR-1: Performance

- [ ] **NFR-1.1** Text streaming renders at >30fps without jank
- [ ] **NFR-1.2** Initial page load under 2 seconds
- [ ] **NFR-1.3** Tool result components lazy-loaded
- [ ] **NFR-1.4** Images optimized/compressed before display
- [ ] **NFR-1.5** No memory leaks during long conversations

### NFR-2: Code Quality

- [ ] **NFR-2.1** Zero TypeScript errors (strict mode)
- [ ] **NFR-2.2** All components follow existing naming conventions
- [ ] **NFR-2.3** All hooks follow React Query patterns
- [ ] **NFR-2.4** All styling uses Tailwind + cn() utility
- [ ] **NFR-2.5** No eslint warnings in new code
- [ ] **NFR-2.6** Components are composable (single responsibility)

### NFR-3: Accessibility

- [ ] **NFR-3.1** All interactive elements keyboard accessible
- [ ] **NFR-3.2** Screen reader announcements for streaming updates
- [ ] **NFR-3.3** Focus management during tool result insertion
- [ ] **NFR-3.4** Color contrast meets WCAG AA

### NFR-4: Maintainability

- [ ] **NFR-4.1** Feature-based directory structure (`ai-command-center/`)
- [ ] **NFR-4.2** Barrel exports in each subdirectory
- [ ] **NFR-4.3** Types co-located with components
- [ ] **NFR-4.4** No circular dependencies
- [ ] **NFR-4.5** Components under 300 lines each

### NFR-5: Compatibility

- [ ] **NFR-5.1** Works in Chrome, Firefox, Safari (latest 2 versions)
- [ ] **NFR-5.2** Mobile responsive (usable, not optimized)
- [ ] **NFR-5.3** No breaking changes to existing AI features during migration

---

## Technical Requirements

### TR-1: Component Architecture

- [ ] **TR-1.1** Create `ThreadContainer` - main chat thread wrapper
- [ ] **TR-1.2** Create `MessageBubble` - individual message display
- [ ] **TR-1.3** Create `ComposerInput` - chat input with submit
- [ ] **TR-1.4** Create `ToolResultRenderer` - dynamic tool result display
- [ ] **TR-1.5** Create `StreamingText` - animated text streaming
- [ ] **TR-1.6** Create `ThinkingIndicator` - AI processing state
- [ ] **TR-1.7** Create `PromptSuggestions` - suggested prompt chips

### TR-2: Tool UI Components

- [ ] **TR-2.1** Create `ImageGenerationUI` - image result display
- [ ] **TR-2.2** Create `CopyGenerationUI` - copy result display
- [ ] **TR-2.3** Create `SubjectLineUI` - subject line result display
- [ ] **TR-2.4** Create `BrandComplianceUI` - compliance score display
- [ ] **TR-2.5** Each tool UI supports loading, success, error states

### TR-3: Hooks

- [ ] **TR-3.1** Extend `useStreamAgentMessage` with tool result callbacks
- [ ] **TR-3.2** Create `useConversationHistory` for message persistence
- [ ] **TR-3.3** Create `usePromptSuggestions` for contextual suggestions
- [ ] **TR-3.4** Reuse existing `useBrands` for brand context

### TR-4: State Management

- [ ] **TR-4.1** Messages stored in React state (not React Query)
- [ ] **TR-4.2** Streaming state managed via useReducer
- [ ] **TR-4.3** Brand context from existing BrandContext or prop
- [ ] **TR-4.4** No global state additions (Redux, Zustand)

### TR-5: Backend Integration

- [ ] **TR-5.1** Use existing `/agent/chat/stream` endpoint
- [ ] **TR-5.2** Use existing `/ai/generate/*` endpoints for direct generation
- [ ] **TR-5.3** No backend changes required for Phase 1
- [ ] **TR-5.4** Add progress events to streaming (Phase 2+)

---

## Acceptance Criteria

### AC-1: User can generate image via chat

**Given** user is on Marketing Command Center
**When** user types "Create a promotional image for our summer sale"
**Then** AI responds with text and renders ImageGenerationUI component
**And** user can view, download, or regenerate the image

### AC-2: User can generate copy via chat

**Given** user is on Marketing Command Center with brand selected
**When** user types "Write email copy for our new vehicle arrivals"
**Then** AI responds with text and renders CopyGenerationUI component
**And** copy shows brand compliance score
**And** user can copy to clipboard or regenerate

### AC-3: Streaming feels responsive

**Given** user submits a prompt
**When** AI begins responding
**Then** text appears character-by-character within 500ms
**And** typing indicator shows during pauses
**And** no visible lag or frame drops

### AC-4: Tool results are interactive

**Given** AI has generated content
**When** user interacts with tool result component
**Then** user can expand/collapse result details
**And** user can perform actions (copy, download, regenerate)
**And** user can dismiss/minimize result

### AC-5: Conversation persists

**Given** user has an active conversation
**When** user navigates away and returns
**Then** conversation history is restored
**And** user can continue conversation
**And** user can start new conversation

---

## Out of Scope

- Backend AI service changes (Phase 1)
- New AI tool capabilities
- Campaign sending/scheduling
- A/B testing execution
- Multi-user collaboration
- Voice input
- Mobile-optimized UI

---

## Definition of Done

Each requirement is considered complete when:

1. Feature implemented and working
2. TypeScript compiles without errors
3. Follows ARCHITECTURE_PATTERNS.md conventions
4. Tested with real AI responses (not mocked)
5. No regressions to existing features
6. Code reviewed for pattern compliance
