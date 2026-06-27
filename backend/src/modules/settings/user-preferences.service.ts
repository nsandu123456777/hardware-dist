import { prisma } from '../../config/database.js'

export interface UserPreferencesData {
  // Locale
  timezone: string
  language: string
  dateFormat: string
  timeFormat: string

  // Appearance
  theme: string
  fontSize: string
  density: string

  // Accessibility
  reducedMotion: boolean
  highContrast: boolean
}

const DEFAULT_PREFERENCES: UserPreferencesData = {
  timezone: 'Africa/Johannesburg',
  language: 'en',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',

  theme: 'system',
  fontSize: 'medium',
  density: 'comfortable',

  reducedMotion: false,
  highContrast: false,
}

export async function getUserPreferences(userId: string): Promise<UserPreferencesData> {
  const prefs = await prisma.userPreferences.findUnique({
    where: { userId },
  })

  if (!prefs) {
    // Return defaults with the record created
    const created = await prisma.userPreferences.create({
      data: {
        userId,
        ...DEFAULT_PREFERENCES,
      },
    })

    return mapToPreferencesData(created)
  }

  return mapToPreferencesData(prefs)
}

export async function updateUserPreferences(
  userId: string,
  input: Partial<UserPreferencesData>
): Promise<UserPreferencesData> {
  const prefs = await prisma.userPreferences.upsert({
    where: { userId },
    update: input,
    create: {
      userId,
      ...DEFAULT_PREFERENCES,
      ...input,
    },
  })

  return mapToPreferencesData(prefs)
}

export async function resetUserPreferences(userId: string): Promise<UserPreferencesData> {
  const prefs = await prisma.userPreferences.upsert({
    where: { userId },
    update: DEFAULT_PREFERENCES,
    create: {
      userId,
      ...DEFAULT_PREFERENCES,
    },
  })

  return mapToPreferencesData(prefs)
}

function mapToPreferencesData(prefs: {
  timezone: string
  language: string
  dateFormat: string
  timeFormat: string
  theme: string
  fontSize: string
  density: string
  reducedMotion: boolean
  highContrast: boolean
}): UserPreferencesData {
  return {
    timezone: prefs.timezone,
    language: prefs.language,
    dateFormat: prefs.dateFormat,
    timeFormat: prefs.timeFormat,
    theme: prefs.theme,
    fontSize: prefs.fontSize,
    density: prefs.density,
    reducedMotion: prefs.reducedMotion,
    highContrast: prefs.highContrast,
  }
}

// ============================================
// TIMEZONE UTILITIES
// ============================================

export function getSupportedTimezones(): Array<{ value: string; label: string; offset: string }> {
  const timezones = [
    { value: 'Africa/Johannesburg', label: 'South Africa (SAST)', offset: '+02:00' },
    { value: 'Africa/Cairo', label: 'Egypt (EET)', offset: '+02:00' },
    { value: 'Africa/Lagos', label: 'Nigeria (WAT)', offset: '+01:00' },
    { value: 'Africa/Nairobi', label: 'Kenya (EAT)', offset: '+03:00' },
    { value: 'Europe/London', label: 'London (GMT/BST)', offset: '+00:00' },
    { value: 'Europe/Paris', label: 'Paris (CET/CEST)', offset: '+01:00' },
    { value: 'Europe/Berlin', label: 'Berlin (CET/CEST)', offset: '+01:00' },
    { value: 'America/New_York', label: 'New York (EST/EDT)', offset: '-05:00' },
    { value: 'America/Los_Angeles', label: 'Los Angeles (PST/PDT)', offset: '-08:00' },
    { value: 'America/Chicago', label: 'Chicago (CST/CDT)', offset: '-06:00' },
    { value: 'Asia/Dubai', label: 'Dubai (GST)', offset: '+04:00' },
    { value: 'Asia/Singapore', label: 'Singapore (SGT)', offset: '+08:00' },
    { value: 'Asia/Tokyo', label: 'Tokyo (JST)', offset: '+09:00' },
    { value: 'Asia/Shanghai', label: 'Shanghai (CST)', offset: '+08:00' },
    { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)', offset: '+10:00' },
    { value: 'Pacific/Auckland', label: 'Auckland (NZST/NZDT)', offset: '+12:00' },
    { value: 'UTC', label: 'UTC', offset: '+00:00' },
  ]

  return timezones.sort((a, b) => a.label.localeCompare(b.label))
}

export function getDateFormatOptions(): Array<{ value: string; label: string; example: string }> {
  const now = new Date()
  return [
    { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY', example: formatDate(now, 'DD/MM/YYYY') },
    { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY', example: formatDate(now, 'MM/DD/YYYY') },
    { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (ISO)', example: formatDate(now, 'YYYY-MM-DD') },
    { value: 'DD MMM YYYY', label: 'DD MMM YYYY', example: formatDate(now, 'DD MMM YYYY') },
    { value: 'MMM DD, YYYY', label: 'MMM DD, YYYY', example: formatDate(now, 'MMM DD, YYYY') },
  ]
}

function formatDate(date: Date, format: string): string {
  const day = date.getDate().toString().padStart(2, '0')
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const year = date.getFullYear()
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const monthShort = monthNames[date.getMonth()]

  switch (format) {
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`
    case 'YYYY-MM-DD':
      return `${year}-${month}-${day}`
    case 'DD MMM YYYY':
      return `${day} ${monthShort} ${year}`
    case 'MMM DD, YYYY':
      return `${monthShort} ${day}, ${year}`
    default:
      return `${day}/${month}/${year}`
  }
}
