# Zorah CRM Mobile App

React Native mobile app for Zorah CRM, built with Expo.

## Quick Start

### Prerequisites

1. **Node.js** (you have this)
2. **Expo Go app** on your phone:
   - [iOS App Store](https://apps.apple.com/app/expo-go/id982107779)
   - [Google Play Store](https://play.google.com/store/apps/details?id=host.exp.exponent)

### Running the App

```bash
# Navigate to mobile directory
cd mobile

# Install dependencies (if not done)
npm install

# Start the development server
npm start
```

This will show a QR code in your terminal.

### Viewing on Your Phone

1. Make sure your phone and laptop are on the **same WiFi network**
2. Open **Expo Go** app on your phone
3. Scan the QR code shown in the terminal
4. The app will load on your phone!

### Connecting to Backend

By default, the app tries to connect to `http://localhost:3000`. For your phone to reach your laptop's backend:

**Option 1: Use your laptop's local IP**

```bash
# Find your IP (on Mac)
ipconfig getifaddr en0

# Update .env
EXPO_PUBLIC_API_URL=http://192.168.x.x:3000
```

**Option 2: Use ngrok (recommended for testing)**

```bash
# In another terminal, expose your backend
npx ngrok http 3000

# Update .env with the ngrok URL
EXPO_PUBLIC_API_URL=https://abc123.ngrok.io
```

## Project Structure

```
mobile/
├── app/                    # Screens (Expo Router)
│   ├── (auth)/             # Auth screens
│   │   ├── login.tsx
│   │   └── select-tenant.tsx
│   ├── (tabs)/             # Main tab screens
│   │   ├── index.tsx       # Home/Dashboard
│   │   ├── inbox.tsx       # Conversations
│   │   ├── contacts.tsx    # Contact list
│   │   ├── deals.tsx       # Deal pipeline
│   │   └── more.tsx        # More menu
│   └── notifications.tsx
├── src/
│   ├── components/ui/      # Reusable UI components
│   ├── hooks/api/          # React Query hooks
│   ├── services/           # API client, storage
│   ├── store/              # Zustand stores
│   ├── types/              # TypeScript types
│   └── lib/                # Utilities
└── assets/                 # Images, fonts
```

## Features (Current)

- [x] Login screen with auth
- [x] Multi-tenant selection
- [x] Dashboard with summary cards
- [x] Inbox with conversation list
- [x] Contacts list with search
- [x] Deal pipeline view
- [x] More menu with navigation
- [x] Notifications screen

## Coming Soon

- [ ] Real API integration (currently mock data)
- [ ] Push notifications
- [ ] Offline support
- [ ] Test drive management
- [ ] Trade-in with camera
- [ ] Team chat

## Development

```bash
# Type check
npm run typecheck

# Start iOS simulator (Mac only)
npm run ios

# Start Android emulator
npm run android
```

## Tech Stack

- **React Native** via Expo SDK 54
- **Expo Router** - File-based navigation
- **NativeWind** - Tailwind CSS for React Native
- **TanStack Query** - Data fetching
- **Zustand** - State management
- **TypeScript** - Type safety
