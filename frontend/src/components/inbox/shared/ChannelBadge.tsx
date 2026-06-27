/**
 * Channel badge component
 * Shows channel type with icon and label
 */

import { Badge } from '@/components/ui/badge'
import { ChannelIcon } from './ChannelIcon'
import { getChannelConfig } from '../ContactPanel/channelConfig'
import type { ConversationChannel } from '@/hooks/api/useInbox'

interface ChannelBadgeProps {
  channel: ConversationChannel
  showLabel?: boolean
}

export function ChannelBadge({ channel, showLabel = false }: ChannelBadgeProps) {
  const config = getChannelConfig(channel)

  return (
    <Badge variant="outline" className="gap-1 text-xs font-normal">
      <ChannelIcon channel={channel} className="h-3 w-3" />
      {showLabel && <span>{config.label}</span>}
    </Badge>
  )
}
