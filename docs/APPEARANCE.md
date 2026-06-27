# Appearance Settings Documentation

## Overview

The Appearance Settings feature allows users to customize the visual appearance of Zorah CRM through two main controls:

1. **Theme** - Light/Dark/System (per-user preference)
2. **Accent Color** - Workspace brand color (owner-only setting)

## User Preferences

### Theme Settings

Theme preferences are stored per-user and persist across devices.

**Available Themes:**
| Theme | Description |
|-------|-------------|
| `light` | Light color scheme |
| `dark` | Dark color scheme |
| `system` | Follows system preference |

**Storage:**
- Primary: Database (`User.preferences.theme`)
- Fallback: localStorage (`zorah-theme`)

**API Endpoint:**
```
PATCH /auth/me/preferences
```

**Request Body:**
```json
{
  "theme": "dark"
}
```

### How Theme Sync Works

1. On login, user preferences are loaded from the database
2. The `useTheme` hook initializes local state from user preferences
3. When user changes theme:
   - Local state updates immediately (responsive UI)
   - Change is synced to database asynchronously
4. Theme persists in localStorage as fallback for offline/unauthenticated use

## Accent Color (Workspace Branding)

Accent color is a workspace-wide setting that affects the primary brand color used throughout the application.

**Permission:** Only workspace **owners** can change the accent color.

**Preset Colors:**
| Name | Hex | HSL |
|------|-----|-----|
| Emerald | `#10b981` | `160 84% 39%` |
| Blue | `#3b82f6` | `217 91% 60%` |
| Purple | `#8b5cf6` | `258 90% 66%` |
| Rose | `#f43f5e` | `350 89% 60%` |
| Amber | `#f59e0b` | `38 92% 50%` |

**Custom Colors:**
Users can also pick any custom color using the color picker which provides:
- Saturation/Lightness canvas
- Hue slider
- Direct hex input

**Storage:**
- Database: `Tenant.branding.primaryColor`

**API Endpoint:**
```
PATCH /tenants/current
```

**Request Body:**
```json
{
  "branding": {
    "primaryColor": "#3b82f6"
  }
}
```

## CSS Implementation

The accent color is applied to CSS custom properties used by shadcn/ui:

```css
:root {
  --primary: 160 84% 39%;         /* HSL values */
  --primary-foreground: 0 0% 100%;
  --brand: 160 84% 39%;           /* Alias for explicit use */
  --brand-foreground: 0 0% 100%;
}
```

### Color Format

shadcn/ui uses HSL format without the `hsl()` wrapper:
- ✅ `160 84% 39%`
- ❌ `hsl(160, 84%, 39%)`

The `hexToCssVar()` utility converts hex colors to this format.

### Using Accent Color in Components

When creating gradients or styling that should adapt to the accent color, always use `primary` (not hardcoded colors):

**Correct - Glassy gradient that adapts to accent color:**
```tsx
// Message bubble with glassy effect
'bg-gradient-to-br from-primary via-primary/95 to-primary/80'

// Button with subtle gradient
'bg-gradient-to-br from-primary to-primary/90'

// Card with accent tint
'bg-gradient-to-br from-primary/5 to-primary/10'
```

**Incorrect - Hardcoded colors that ignore accent:**
```tsx
// ❌ Don't mix primary with hardcoded colors
'bg-gradient-to-br from-primary to-emerald-500'

// ❌ Don't use specific color names for accent elements
'bg-green-500'
```

The pattern `from-primary via-primary/95 to-primary/80` creates a glassy depth effect by transitioning through opacity variations of the same color, ensuring the gradient always matches the workspace's accent color.

## Frontend Components

### AccentColorProvider

Location: `frontend/src/providers/AccentColorProvider.tsx`

The provider wraps the entire app and applies the accent color globally. This ensures
the accent color persists across all page navigations.

```tsx
// In App.tsx
import { AccentColorProvider } from '@/providers'

function App() {
  return (
    <AccentColorProvider>
      <Routes>...</Routes>
    </AccentColorProvider>
  )
}
```

**Why a provider?**

The accent color must be applied at the app root level because:
1. Page-level hooks unmount when navigating, which would reset the styles
2. The provider never unmounts during normal app usage
3. It reacts to tenant data changes (via React Query) automatically

**Authentication Guard**

The provider includes an authentication guard to prevent API calls on public pages.
The underlying `useTenant()` hook has `enabled: isAuthenticated` which prevents the
tenant API call when the user is not logged in. This is critical to prevent:
1. Unnecessary 401 errors on login/register pages
2. Infinite redirect loops (401 → axios interceptor → redirect to /login → repeat)

### useTheme Hook

Location: `frontend/src/hooks/useTheme.ts`

```typescript
const { theme, setTheme } = useTheme()

// Get current theme
console.log(theme) // 'light' | 'dark' | 'system'

// Set theme (syncs to database automatically)
await setTheme('dark')
```

### useAccentColor Hook

Location: `frontend/src/hooks/useAccentColor.ts`

This hook provides read/write access to the accent color. The actual DOM application
is handled by `AccentColorProvider`, but this hook performs optimistic updates for
immediate visual feedback when changing colors.

```typescript
const {
  accentColor,      // Current hex color
  accentCssVar,     // HSL CSS variable string
  setAccentColor,   // Update function (owner only)
  resetAccentColor, // Reset to default
  isOwner,          // Can current user modify?
  isLoading,        // Loading tenant data
  isSaving,         // Saving in progress
  presets,          // Preset color options
  defaultColor,     // Default color (#10b981)
} = useAccentColor()

// Only owners can change
if (isOwner) {
  await setAccentColor('#3b82f6')
}
```

### ColorPicker Component

Location: `frontend/src/components/ui/color-picker.tsx`

A full-featured color picker with:
- Saturation/Lightness canvas
- Hue slider
- Hex input
- Preset colors
- Validation

```tsx
<ColorPicker
  value={color}
  onChange={setColor}
  presets={presets}
  disabled={!isOwner}
/>
```

## Color Utilities

Location: `frontend/src/utils/colors.ts`

| Function | Description |
|----------|-------------|
| `hexToHsl(hex)` | Convert hex to HSL object |
| `hslToHex(hsl)` | Convert HSL object to hex |
| `hexToCssVar(hex)` | Convert hex to CSS variable string |
| `cssVarToHex(cssVar)` | Convert CSS variable to hex |
| `isValidHex(hex)` | Validate hex color string |
| `getContrastColor(hex)` | Get black/white for text contrast |

## Database Schema

### User Model

```prisma
model User {
  // ... other fields
  preferences  Json      @default("{}")
}
```

Preferences structure:
```json
{
  "theme": "dark"
}
```

### Tenant Model

```prisma
model Tenant {
  // ... other fields
  branding     Json      @default("{}")
}
```

Branding structure:
```json
{
  "logo": "https://...",
  "favicon": "https://...",
  "primaryColor": "#10b981",
  "accentColor": "#10b981"
}
```

## Settings UI

Location: `frontend/src/pages/Settings.tsx`

The Appearance section (accessible via Settings > Appearance) includes:

1. **Theme Selector** - Three cards for Light/Dark/System
2. **Accent Color Picker** - Preset swatches + custom color picker
3. **Owner-only Indicator** - Lock icon and message for non-owners

## Testing Checklist

### Theme Testing
- [ ] Theme changes apply immediately
- [ ] Theme persists after page reload
- [ ] Theme syncs to database (check network tab)
- [ ] Theme loads from database on login
- [ ] System theme follows OS preference
- [ ] Theme works when logged out (localStorage fallback)

### Accent Color Testing
- [ ] Preset colors apply to UI
- [ ] Custom colors apply correctly
- [ ] Non-owners see disabled state
- [ ] Non-owners cannot change colors
- [ ] Color persists after page reload
- [ ] Color syncs across browser tabs
- [ ] Color picker validates hex input
- [ ] Color contrast is readable

### Cross-tenant Testing
- [ ] Switching workspaces applies correct accent color
- [ ] Cache is cleared on workspace switch
- [ ] Each workspace can have different colors

### Authentication Testing
- [ ] Login page loads without flashing/redirect loop
- [ ] Register page loads without errors
- [ ] Public pages (booking, quote view) work correctly
- [ ] Logout resets accent color to default
