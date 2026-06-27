import { SiWhatsapp, SiTelegram, SiFacebook, SiInstagram } from 'react-icons/si'
import { Mail, MessageSquare, Phone, Globe } from 'lucide-react'

export const channelConfig: Record<
  string,
  {
    icon: React.ComponentType<{ className?: string }>
    color: string
    label: string
  }
> = {
  email: { icon: Mail, color: 'text-[#EA4335]', label: 'Email' },
  whatsapp: { icon: SiWhatsapp, color: 'text-[#25D366]', label: 'WhatsApp' },
  instagram: { icon: SiInstagram, color: 'text-[#E4405F]', label: 'Instagram' },
  facebook: { icon: SiFacebook, color: 'text-[#1877F2]', label: 'Facebook' },
  telegram: { icon: SiTelegram, color: 'text-[#26A5E4]', label: 'Telegram' },
  sms: { icon: Phone, color: 'text-[#F22F46]', label: 'SMS' },
  chat: { icon: Globe, color: 'text-purple-600', label: 'Web Chat' },
  chatwoot_web: { icon: Globe, color: 'text-purple-600', label: 'Web Chat' },
  chatwoot_api: { icon: MessageSquare, color: 'text-gray-600', label: 'API' },
}

export function getChannelConfig(channel: string) {
  return (
    channelConfig[channel] ?? {
      icon: MessageSquare,
      color: 'text-gray-500',
      label: channel,
    }
  )
}
