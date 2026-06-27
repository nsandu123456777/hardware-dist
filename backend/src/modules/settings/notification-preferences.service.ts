import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/database.js'

export interface ChannelPreference {
  email: boolean
  inApp: boolean
}

// Helper to convert ChannelPreference to Prisma Json
function toJson(value: ChannelPreference | undefined): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined
  return value as unknown as Prisma.InputJsonValue
}

export interface UpdateNotificationPreferencesInput {
  emailEnabled?: boolean
  inAppEnabled?: boolean
  dealCreated?: ChannelPreference
  dealStageChanged?: ChannelPreference
  dealWon?: ChannelPreference
  dealLost?: ChannelPreference
  taskAssigned?: ChannelPreference
  taskDueSoon?: ChannelPreference
  taskOverdue?: ChannelPreference
  taskCompleted?: ChannelPreference
  contactCreated?: ChannelPreference
  contactUpdated?: ChannelPreference
  teamMemberJoined?: ChannelPreference
  teamMemberLeft?: ChannelPreference
  sequenceCompleted?: ChannelPreference
  sequenceError?: ChannelPreference
  sequenceReply?: ChannelPreference
  invoicePaid?: ChannelPreference
  invoiceOverdue?: ChannelPreference
  quoteViewed?: ChannelPreference
  quoteAccepted?: ChannelPreference
  quoteRejected?: ChannelPreference
  quoteExpired?: ChannelPreference
  meetingBooked?: ChannelPreference
  meetingCancelled?: ChannelPreference
  meetingRescheduled?: ChannelPreference
  meetingReminder?: ChannelPreference
  emailReceived?: ChannelPreference
  conversationAssigned?: ChannelPreference
  mention?: ChannelPreference
  dailyDigest?: boolean
  weeklyDigest?: boolean
  digestTime?: string
  digestTimezone?: string
}

export async function getNotificationPreferences(userId: string, tenantId: string) {
  let prefs = await prisma.userNotificationPreferences.findUnique({
    where: { userId },
  })

  if (!prefs) {
    prefs = await prisma.userNotificationPreferences.create({
      data: { userId, tenantId },
    })
  }

  return prefs
}

export async function updateNotificationPreferences(
  userId: string,
  tenantId: string,
  input: UpdateNotificationPreferencesInput
) {
  return prisma.userNotificationPreferences.upsert({
    where: { userId },
    update: {
      emailEnabled: input.emailEnabled,
      inAppEnabled: input.inAppEnabled,
      dealCreated: toJson(input.dealCreated),
      dealStageChanged: toJson(input.dealStageChanged),
      dealWon: toJson(input.dealWon),
      dealLost: toJson(input.dealLost),
      taskAssigned: toJson(input.taskAssigned),
      taskDueSoon: toJson(input.taskDueSoon),
      taskOverdue: toJson(input.taskOverdue),
      taskCompleted: toJson(input.taskCompleted),
      contactCreated: toJson(input.contactCreated),
      contactUpdated: toJson(input.contactUpdated),
      teamMemberJoined: toJson(input.teamMemberJoined),
      teamMemberLeft: toJson(input.teamMemberLeft),
      sequenceCompleted: toJson(input.sequenceCompleted),
      sequenceError: toJson(input.sequenceError),
      sequenceReply: toJson(input.sequenceReply),
      invoicePaid: toJson(input.invoicePaid),
      invoiceOverdue: toJson(input.invoiceOverdue),
      quoteViewed: toJson(input.quoteViewed),
      quoteAccepted: toJson(input.quoteAccepted),
      quoteRejected: toJson(input.quoteRejected),
      quoteExpired: toJson(input.quoteExpired),
      meetingBooked: toJson(input.meetingBooked),
      meetingCancelled: toJson(input.meetingCancelled),
      meetingRescheduled: toJson(input.meetingRescheduled),
      meetingReminder: toJson(input.meetingReminder),
      emailReceived: toJson(input.emailReceived),
      conversationAssigned: toJson(input.conversationAssigned),
      mention: toJson(input.mention),
      dailyDigest: input.dailyDigest,
      weeklyDigest: input.weeklyDigest,
      digestTime: input.digestTime,
      digestTimezone: input.digestTimezone,
    },
    create: {
      userId,
      tenantId,
      emailEnabled: input.emailEnabled,
      inAppEnabled: input.inAppEnabled,
      dealCreated: toJson(input.dealCreated),
      dealStageChanged: toJson(input.dealStageChanged),
      dealWon: toJson(input.dealWon),
      dealLost: toJson(input.dealLost),
      taskAssigned: toJson(input.taskAssigned),
      taskDueSoon: toJson(input.taskDueSoon),
      taskOverdue: toJson(input.taskOverdue),
      taskCompleted: toJson(input.taskCompleted),
      contactCreated: toJson(input.contactCreated),
      contactUpdated: toJson(input.contactUpdated),
      teamMemberJoined: toJson(input.teamMemberJoined),
      teamMemberLeft: toJson(input.teamMemberLeft),
      sequenceCompleted: toJson(input.sequenceCompleted),
      sequenceError: toJson(input.sequenceError),
      sequenceReply: toJson(input.sequenceReply),
      invoicePaid: toJson(input.invoicePaid),
      invoiceOverdue: toJson(input.invoiceOverdue),
      quoteViewed: toJson(input.quoteViewed),
      quoteAccepted: toJson(input.quoteAccepted),
      quoteRejected: toJson(input.quoteRejected),
      quoteExpired: toJson(input.quoteExpired),
      meetingBooked: toJson(input.meetingBooked),
      meetingCancelled: toJson(input.meetingCancelled),
      meetingRescheduled: toJson(input.meetingRescheduled),
      meetingReminder: toJson(input.meetingReminder),
      emailReceived: toJson(input.emailReceived),
      conversationAssigned: toJson(input.conversationAssigned),
      mention: toJson(input.mention),
      dailyDigest: input.dailyDigest,
      weeklyDigest: input.weeklyDigest,
      digestTime: input.digestTime,
      digestTimezone: input.digestTimezone,
    },
  })
}

export async function shouldNotify(userId: string, event: string, channel: 'email' | 'inApp'): Promise<boolean> {
  const prefs = await prisma.userNotificationPreferences.findUnique({
    where: { userId },
  })

  if (!prefs) return true

  // Check global toggle first
  if (channel === 'email' && !prefs.emailEnabled) return false
  if (channel === 'inApp' && !prefs.inAppEnabled) return false

  // Check specific event preference
  const eventPref = (prefs as Record<string, unknown>)[event]
  if (eventPref && typeof eventPref === 'object') {
    const pref = eventPref as ChannelPreference
    return pref[channel] ?? true
  }

  return true
}
