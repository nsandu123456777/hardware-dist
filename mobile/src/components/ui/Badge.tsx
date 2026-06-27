import { View, Text } from 'react-native'

interface BadgeProps {
  label: string
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline'
  size?: 'sm' | 'md'
  className?: string
}

export function Badge({ label, variant = 'default', size = 'md', className = '' }: BadgeProps) {
  const variantStyles = {
    default: 'bg-secondary-100',
    success: 'bg-success-50',
    warning: 'bg-warning-50',
    danger: 'bg-danger-50',
    info: 'bg-primary-50',
    outline: 'bg-transparent border border-secondary-300',
  }

  const textVariantStyles = {
    default: 'text-secondary-700',
    success: 'text-success-600',
    warning: 'text-warning-600',
    danger: 'text-danger-600',
    info: 'text-primary-600',
    outline: 'text-secondary-600',
  }

  const sizeStyles = {
    sm: 'px-1.5 py-0.5',
    md: 'px-2 py-1',
  }

  const textSizeStyles = {
    sm: 'text-xs',
    md: 'text-sm',
  }

  return (
    <View className={`rounded-full ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}>
      <Text className={`font-medium ${textVariantStyles[variant]} ${textSizeStyles[size]}`}>{label}</Text>
    </View>
  )
}

// Lead Score Badge
interface LeadScoreBadgeProps {
  score: number
  size?: 'sm' | 'md'
  className?: string
}

export function LeadScoreBadge({ score, size = 'md', className = '' }: LeadScoreBadgeProps) {
  let variant: 'danger' | 'warning' | 'success' = 'danger'
  let icon = '🔴'

  if (score >= 80) {
    variant = 'danger'
    icon = '🔥'
  } else if (score >= 50) {
    variant = 'warning'
    icon = '🟡'
  } else {
    variant = 'success'
    icon = '🟢'
  }

  const sizeStyles = {
    sm: 'px-1.5 py-0.5',
    md: 'px-2 py-1',
  }

  const textSizeStyles = {
    sm: 'text-xs',
    md: 'text-sm',
  }

  return (
    <View className={`flex-row items-center rounded-full bg-secondary-100 ${sizeStyles[size]} ${className}`}>
      <Text className={textSizeStyles[size]}>{icon}</Text>
      <Text className={`ml-1 font-semibold text-secondary-700 ${textSizeStyles[size]}`}>{score}</Text>
    </View>
  )
}

// Channel Badge for Inbox
interface ChannelBadgeProps {
  channel: 'email' | 'sms' | 'whatsapp' | 'chat' | 'facebook' | 'instagram' | 'telegram'
  size?: 'sm' | 'md'
  className?: string
}

const channelConfig: Record<string, { icon: string; label: string; color: string }> = {
  email: { icon: '📧', label: 'Email', color: 'bg-blue-50 text-blue-600' },
  sms: { icon: '💬', label: 'SMS', color: 'bg-green-50 text-green-600' },
  whatsapp: { icon: '💬', label: 'WhatsApp', color: 'bg-emerald-50 text-emerald-600' },
  chat: { icon: '💭', label: 'Chat', color: 'bg-purple-50 text-purple-600' },
  facebook: { icon: '👤', label: 'Facebook', color: 'bg-blue-50 text-blue-600' },
  instagram: { icon: '📸', label: 'Instagram', color: 'bg-pink-50 text-pink-600' },
  telegram: { icon: '✈️', label: 'Telegram', color: 'bg-sky-50 text-sky-600' },
}

export function ChannelBadge({ channel, size = 'sm', className = '' }: ChannelBadgeProps) {
  const config = channelConfig[channel] || channelConfig.email

  const sizeStyles = {
    sm: 'px-1.5 py-0.5',
    md: 'px-2 py-1',
  }

  const textSizeStyles = {
    sm: 'text-xs',
    md: 'text-sm',
  }

  return (
    <View className={`flex-row items-center rounded-full ${config.color.split(' ')[0]} ${sizeStyles[size]} ${className}`}>
      <Text className={textSizeStyles[size]}>{config.icon}</Text>
      <Text className={`ml-1 font-medium ${config.color.split(' ')[1]} ${textSizeStyles[size]}`}>{config.label}</Text>
    </View>
  )
}
