import { View, Text, Image } from 'react-native'

interface AvatarProps {
  src?: string | null
  name?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const sizeMap = {
  xs: { container: 'w-6 h-6', text: 'text-xs' },
  sm: { container: 'w-8 h-8', text: 'text-sm' },
  md: { container: 'w-10 h-10', text: 'text-base' },
  lg: { container: 'w-12 h-12', text: 'text-lg' },
  xl: { container: 'w-16 h-16', text: 'text-xl' },
}

function getInitials(name?: string): string {
  if (!name) return '?'

  const parts = name.trim().split(' ')
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase()
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase()
}

function getColorFromName(name?: string): string {
  if (!name) return 'bg-secondary-400'

  const colors = [
    'bg-red-500',
    'bg-orange-500',
    'bg-amber-500',
    'bg-yellow-500',
    'bg-lime-500',
    'bg-green-500',
    'bg-emerald-500',
    'bg-teal-500',
    'bg-cyan-500',
    'bg-sky-500',
    'bg-blue-500',
    'bg-indigo-500',
    'bg-violet-500',
    'bg-purple-500',
    'bg-fuchsia-500',
    'bg-pink-500',
  ]

  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }

  return colors[Math.abs(hash) % colors.length]
}

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  const { container, text } = sizeMap[size]
  const initials = getInitials(name)
  const bgColor = getColorFromName(name)

  if (src) {
    return (
      <Image
        source={{ uri: src }}
        className={`rounded-full ${container} ${className}`}
        resizeMode="cover"
      />
    )
  }

  return (
    <View className={`items-center justify-center rounded-full ${container} ${bgColor} ${className}`}>
      <Text className={`font-semibold text-white ${text}`}>{initials}</Text>
    </View>
  )
}
