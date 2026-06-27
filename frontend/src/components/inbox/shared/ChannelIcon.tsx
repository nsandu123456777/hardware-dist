/**
 * Channel-specific icon component
 * Renders appropriate icon based on conversation channel type
 */

import { cn } from '@/utils/cn'
import { getChannelConfig } from '../ContactPanel/channelConfig'
import type { ConversationChannel } from '@/hooks/api/useInbox'

interface ChannelIconProps {
  channel: ConversationChannel
  className?: string
  includeColor?: boolean
}

export function ChannelIcon({ channel, className = 'h-4 w-4', includeColor = true }: ChannelIconProps) {
  const config = getChannelConfig(channel)
  const Icon = config.icon
  return <Icon className={cn(className, includeColor && config.color)} />
}
