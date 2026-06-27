# Code Formatting & Linting Guide

This document explains how code formatting and linting work in this project.

---

## Quick Start

1. **Install VS Code extensions** (you'll be prompted when you open the project):
   - Prettier - Code formatter
   - ESLint
   - EditorConfig

2. **Install dependencies**:
   ```bash
   cd frontend && npm install
   ```

3. **That's it!** - Code will auto-format when you save.

---

## What Each Tool Does

### Prettier (Formatting)

**Purpose:** Makes code look consistent. Handles spacing, indentation, line breaks.

**Config file:** `/.prettierrc`

**What it controls:**
| Setting | Value | Meaning |
|---------|-------|---------|
| `semi` | `false` | No semicolons at end of lines |
| `singleQuote` | `true` | Use 'single quotes' not "double" |
| `trailingComma` | `es5` | Trailing commas where valid in ES5 (objects, arrays) |
| `tabWidth` | `2` | 2 spaces for indentation |
| `printWidth` | `120` | Wrap lines longer than 120 chars |

**Example transformation:**
```typescript
// Before (messy)
const foo={a:1,b:2,c:3}
function bar(x,y,z){return x+y+z}

// After (Prettier formats it)
const foo = { a: 1, b: 2, c: 3 }
function bar(x, y, z) {
  return x + y + z
}
```

**Commands:**
```bash
npm run format        # Format all files
npm run format:check  # Check if files are formatted (CI use)
```

---

### ESLint (Linting)

**Purpose:** Finds bugs and enforces best practices. Catches actual problems.

**Config file:** `/frontend/eslint.config.js`

**What it catches:**

| Rule | What it does |
|------|--------------|
| `no-unused-vars` | Warns about variables you declare but never use |
| `no-explicit-any` | Warns when you use `any` type (should be specific) |
| `react-hooks/rules-of-hooks` | Ensures hooks are used correctly |
| `react-hooks/exhaustive-deps` | Catches missing useEffect dependencies |
| `consistent-type-imports` | Enforces `import type` for type-only imports |
| `eqeqeq` | Requires `===` instead of `==` |
| `no-console` | Warns about console.log (except warn/error) |

**Example catches:**
```typescript
// ESLint warns: 'x' is defined but never used
const x = 5

// ESLint warns: Unexpected any. Specify a type.
function process(data: any) { }

// ESLint error: Expected '===' but found '=='
if (value == null) { }

// ESLint warns: React Hook useEffect has missing dependency
useEffect(() => {
  fetchData(userId)
}, []) // Missing 'userId' in dependency array
```

**Commands:**
```bash
npm run lint      # Check for issues
npm run lint:fix  # Auto-fix what's fixable
```

---

### EditorConfig

**Purpose:** Ensures consistent settings across different editors (VS Code, WebStorm, Vim, etc.)

**Config file:** `/.editorconfig`

**What it controls:**
- Indentation (spaces vs tabs)
- Line endings (LF vs CRLF)
- Final newline at end of file
- Trim trailing whitespace

This works automatically - no commands needed.

---

### VS Code Settings

**Purpose:** Configures VS Code to use all the above tools automatically.

**Config files:** `/.vscode/settings.json` and `/.vscode/extensions.json`

**What happens:**
1. When you open the project, VS Code suggests installing recommended extensions
2. When you save a file:
   - Prettier formats it
   - ESLint auto-fixes what it can
3. You see red squiggles for ESLint errors as you type

---

## How They Work Together

```
You write code
      ↓
You hit Save
      ↓
┌─────────────────────────────────────┐
│  1. Prettier runs first             │
│     - Fixes formatting              │
│     - Adds/removes spaces           │
│     - Wraps long lines              │
└─────────────────────────────────────┘
      ↓
┌─────────────────────────────────────┐
│  2. ESLint runs second              │
│     - Checks for bugs               │
│     - Auto-fixes simple issues      │
│     - Shows warnings/errors         │
└─────────────────────────────────────┘
      ↓
File is saved (formatted & checked)
```

---

## Common Scenarios

### "My code reformatted when I saved!"

That's Prettier doing its job. If the new format looks wrong, check `.prettierrc` settings.

### "I see red squiggles but my code works"

ESLint found a potential issue. Hover over it to see the problem. Options:
1. Fix the issue (recommended)
2. Add `// eslint-disable-next-line rule-name` to ignore that line
3. Disable the rule in `eslint.config.js` (last resort)

### "I want to ignore a file from formatting"

Add it to `.prettierignore` (for Prettier) or the `ignores` array in `eslint.config.js` (for ESLint).

### "Formatting changed my whole file!"

First-time formatting a file that wasn't following the rules. This is normal and expected. Commit it and move on.

---

## Running in CI/CD

These commands are useful in CI pipelines:

```bash
# Check formatting (fails if not formatted)
npm run format:check

# Check linting (fails if errors)
npm run lint

# Type checking (fails if type errors)
npm run typecheck
```

---

## Your Style Choices (Documented)

These are the formatting choices configured for this project:

| Choice | Setting | Why |
|--------|---------|-----|
| No semicolons | `semi: false` | Cleaner code, JS handles it |
| Single quotes | `singleQuote: true` | Matches existing codebase |
| Trailing commas | `trailingComma: es5` | Cleaner git diffs, ES5 compatible |
| 2-space indent | `tabWidth: 2` | Industry standard for JS/TS |
| 120 char lines | `printWidth: 120` | Wide enough for modern screens |

---

## Troubleshooting

### Prettier not formatting on save?

1. Check if Prettier extension is installed
2. Check if it's set as default formatter:
   - `Cmd+Shift+P` → "Format Document With..."
   - Select "Prettier - Code formatter"
   - Check "Set as default"

### ESLint not showing errors?

1. Check if ESLint extension is installed
2. Check the OUTPUT panel (View → Output → Select "ESLint")
3. May need to restart VS Code

### Conflicts between Prettier and ESLint?

Shouldn't happen - we don't use ESLint for formatting rules. If you see conflicts, the config needs fixing.
