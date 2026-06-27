import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Linking,
  Alert,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useContact } from '@/hooks/api/useContacts'
import { Avatar, Badge, LeadScoreBadge } from '@/components/ui'

const statusConfig: Record<string, { label: string; variant: 'default' | 'success' | 'info' | 'warning' }> = {
  lead: { label: 'Lead', variant: 'info' },
  qualified: { label: 'Qualified', variant: 'warning' },
  customer: { label: 'Customer', variant: 'success' },
  churned: { label: 'Churned', variant: 'default' },
}

function formatDate(dateString?: string): string {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function formatTimeAgo(dateString?: string): string {
  if (!dateString) return 'Never'
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays} days ago`
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
  return `${Math.floor(diffDays / 30)} months ago`
}

interface QuickActionProps {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  onPress: () => void
  color?: string
}

function QuickAction({ icon, label, onPress, color = '#dc2626' }: QuickActionProps) {
  return (
    <Pressable onPress={onPress} className="items-center">
      <View
        className="h-12 w-12 items-center justify-center rounded-full"
        style={{ backgroundColor: `${color}15` }}
      >
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <Text className="mt-1 text-xs text-secondary-600">{label}</Text>
    </Pressable>
  )
}

interface InfoRowProps {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  value?: string
  onPress?: () => void
}

function InfoRow({ icon, label, value, onPress }: InfoRowProps) {
  if (!value) return null

  const content = (
    <View className="flex-row items-center border-b border-secondary-100 bg-white px-4 py-3">
      <View className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-secondary-100">
        <Ionicons name={icon} size={18} color="#64748b" />
      </View>
      <View className="flex-1">
        <Text className="text-xs text-secondary-500">{label}</Text>
        <Text className={`text-base ${onPress ? 'text-primary-600' : 'text-secondary-900'}`}>{value}</Text>
      </View>
      {onPress && <Ionicons name="chevron-forward" size={20} color="#94a3b8" />}
    </View>
  )

  if (onPress) {
    return (
      <Pressable onPress={onPress} className="active:opacity-80">
        {content}
      </Pressable>
    )
  }

  return content
}

export default function ContactDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: contact, isLoading } = useContact(id)

  const handleCall = () => {
    const phone = contact?.phone || contact?.mobile
    if (phone) {
      Linking.openURL(`tel:${phone}`)
    }
  }

  const handleSMS = () => {
    const phone = contact?.mobile || contact?.phone
    if (phone) {
      Linking.openURL(`sms:${phone}`)
    }
  }

  const handleEmail = () => {
    if (contact?.email) {
      Linking.openURL(`mailto:${contact.email}`)
    }
  }

  const handleWhatsApp = () => {
    const phone = contact?.mobile || contact?.phone
    if (phone) {
      // Remove non-numeric characters and add country code if needed
      const cleanPhone = phone.replace(/\D/g, '')
      Linking.openURL(`whatsapp://send?phone=${cleanPhone}`)
    }
  }

  const handleCreateDeal = () => {
    router.push(`/deals/create?contactId=${id}` as any)
  }

  const handleViewDeals = () => {
    router.push(`/contacts/${id}/deals` as any)
  }

  const handleViewActivities = () => {
    router.push(`/contacts/${id}/activities` as any)
  }

  if (isLoading || !contact) {
    return (
      <>
        <Stack.Screen options={{ title: 'Contact' }} />
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#dc2626" />
        </View>
      </>
    )
  }

  const fullName = `${contact.firstName} ${contact.lastName}`
  const status = statusConfig[contact.lifecycleStage] || statusConfig.lead

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/contacts/edit', params: { id } })}
              className="mr-2"
            >
              <Ionicons name="create-outline" size={24} color="#dc2626" />
            </Pressable>
          ),
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1">
          {/* Profile Header */}
          <View className="items-center bg-white px-4 pb-6 pt-4">
            <Avatar name={fullName} size="xl" className="mb-3" />
            <Text className="text-2xl font-bold text-secondary-900">{fullName}</Text>
            <View className="mt-2 flex-row items-center">
              <Badge label={status.label} variant={status.variant} />
              {contact.leadScore !== undefined && (
                <LeadScoreBadge score={contact.leadScore} size="md" className="ml-2" />
              )}
            </View>
            {contact.company && (
              <Text className="mt-2 text-secondary-500">{contact.company.name}</Text>
            )}
          </View>

          {/* Quick Actions */}
          <View className="flex-row justify-around bg-white px-4 pb-4">
            <QuickAction icon="call" label="Call" onPress={handleCall} />
            <QuickAction icon="chatbubble" label="SMS" onPress={handleSMS} color="#16a34a" />
            <QuickAction icon="mail" label="Email" onPress={handleEmail} color="#f59e0b" />
            <QuickAction icon="logo-whatsapp" label="WhatsApp" onPress={handleWhatsApp} color="#25D366" />
          </View>

          {/* Contact Info */}
          <View className="mt-3">
            <Text className="px-4 pb-2 text-xs font-semibold uppercase text-secondary-500">
              Contact Information
            </Text>
            <InfoRow
              icon="mail-outline"
              label="Email"
              value={contact.email}
              onPress={contact.email ? handleEmail : undefined}
            />
            <InfoRow
              icon="call-outline"
              label="Phone"
              value={contact.phone}
              onPress={contact.phone ? handleCall : undefined}
            />
            <InfoRow
              icon="phone-portrait-outline"
              label="Mobile"
              value={contact.mobile}
              onPress={contact.mobile ? () => Linking.openURL(`tel:${contact.mobile}`) : undefined}
            />
            {contact.company && (
              <InfoRow icon="business-outline" label="Company" value={contact.company.name} />
            )}
            {contact.source && (
              <InfoRow icon="flag-outline" label="Source" value={contact.source} />
            )}
          </View>

          {/* Activity */}
          <View className="mt-3">
            <Text className="px-4 pb-2 text-xs font-semibold uppercase text-secondary-500">Activity</Text>
            <InfoRow
              icon="time-outline"
              label="Last Activity"
              value={formatTimeAgo(contact.lastActivityAt)}
            />
            <InfoRow
              icon="calendar-outline"
              label="Created"
              value={formatDate(contact.createdAt)}
            />
          </View>

          {/* Tags */}
          {contact.tags && contact.tags.length > 0 && (
            <View className="mt-3 bg-white px-4 py-3">
              <Text className="mb-2 text-xs font-semibold uppercase text-secondary-500">Tags</Text>
              <View className="flex-row flex-wrap">
                {contact.tags.map((tag) => (
                  <View
                    key={tag.id}
                    className="mb-2 mr-2 rounded-full px-3 py-1"
                    style={{ backgroundColor: tag.color ? `${tag.color}20` : '#e2e8f0' }}
                  >
                    <Text
                      className="text-sm font-medium"
                      style={{ color: tag.color || '#475569' }}
                    >
                      {tag.name}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Assigned To */}
          {contact.assignedTo && (
            <View className="mt-3 bg-white px-4 py-3">
              <Text className="mb-2 text-xs font-semibold uppercase text-secondary-500">
                Assigned To
              </Text>
              <View className="flex-row items-center">
                <Avatar
                  name={`${contact.assignedTo.firstName} ${contact.assignedTo.lastName}`}
                  size="sm"
                  className="mr-3"
                />
                <Text className="text-secondary-900">
                  {contact.assignedTo.firstName} {contact.assignedTo.lastName}
                </Text>
              </View>
            </View>
          )}

          {/* Actions */}
          <View className="mt-3 px-4 pb-6">
            <Pressable
              onPress={handleCreateDeal}
              className="mb-3 flex-row items-center justify-center rounded-lg bg-primary-600 py-3"
            >
              <Ionicons name="add-circle-outline" size={20} color="#ffffff" />
              <Text className="ml-2 font-semibold text-white">Create Deal</Text>
            </Pressable>

            <Pressable
              onPress={handleViewDeals}
              className="mb-3 flex-row items-center justify-center rounded-lg border border-secondary-200 bg-white py-3"
            >
              <Ionicons name="cash-outline" size={20} color="#475569" />
              <Text className="ml-2 font-semibold text-secondary-700">View Deals</Text>
            </Pressable>

            <Pressable
              onPress={handleViewActivities}
              className="flex-row items-center justify-center rounded-lg border border-secondary-200 bg-white py-3"
            >
              <Ionicons name="list-outline" size={20} color="#475569" />
              <Text className="ml-2 font-semibold text-secondary-700">View Activities</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
