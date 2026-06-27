/**
 * CompactContactHeader Component
 *
 * Compact Chatwoot-style header with inline avatar, name, and contact details.
 * Shows contact info with copy buttons and action buttons.
 */

import { useNavigate } from 'react-router-dom'
import { Mail, Phone, Building2, MapPin, ExternalLink, Copy, Pencil } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip'
import { toast } from 'sonner'

interface CompactContactHeaderProps {
  contact: {
    id: string
    firstName: string | null
    lastName: string | null
    email: string | null
    phone: string | null
    jobTitle: string | null
    company?: { id: string; name: string } | null
    city: string | null
    country: string | null
    avatar?: string | null
    lifecycleStage?: string | null
    leadScore?: number | null
  }
  onEdit?: () => void
}

export function CompactContactHeader({ contact, onEdit }: CompactContactHeaderProps) {
  const navigate = useNavigate()

  const getContactName = () => {
    const parts = [contact.firstName, contact.lastName].filter(Boolean)
    return parts.length > 0 ? parts.join(' ') : 'Unknown Contact'
  }

  const getContactInitials = () => {
    const name = getContactName()
    return (
      name
        .split(' ')
        .map((n) => n?.[0] || '')
        .join('')
        .slice(0, 2)
        .toUpperCase() || '?'
    )
  }

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copied`)
  }

  const getLocation = () => {
    const parts = [contact.city, contact.country].filter(Boolean)
    return parts.join(', ')
  }

  return (
    <TooltipProvider>
      <div className="p-3 border-b">
        <div className="flex gap-3">
          {/* 32px Avatar */}
          <Avatar className="h-8 w-8 shrink-0">
            {contact.avatar && <AvatarImage src={contact.avatar} />}
            <AvatarFallback className="text-xs bg-primary text-primary-foreground">
              {getContactInitials()}
            </AvatarFallback>
          </Avatar>

          {/* Contact Info */}
          <div className="flex-1 min-w-0 space-y-1.5">
            {/* Name row with icons */}
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold truncate">{getContactName()}</h3>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-5 w-5 p-0"
                    onClick={() => navigate(`/contacts/${contact.id}`)}
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="text-xs">View contact details</p>
                </TooltipContent>
              </Tooltip>
              {onEdit && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={onEdit}>
                      <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-xs">Edit contact</p>
                  </TooltipContent>
                </Tooltip>
              )}
            </div>

            {/* Job title + Company */}
            {(contact.jobTitle || contact.company) && (
              <div className="text-sm text-muted-foreground truncate">
                {contact.jobTitle}
                {contact.jobTitle && contact.company && ' @ '}
                {contact.company?.name}
              </div>
            )}

            {/* Contact fields with copy buttons */}
            <div className="space-y-1">
              {/* Email */}
              {contact.email && (
                <div className="flex items-center gap-2 group">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-sm truncate flex-1">{contact.email}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => copyToClipboard(contact.email!, 'Email')}
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
              )}

              {/* Phone */}
              {contact.phone && (
                <div className="flex items-center gap-2 group">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-sm flex-1">{contact.phone}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => copyToClipboard(contact.phone!, 'Phone')}
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
              )}

              {/* Company (clickable) */}
              {contact.company && (
                <div className="flex items-center gap-2">
                  <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <button
                    type="button"
                    className="text-sm text-primary hover:underline truncate text-left"
                    onClick={() => navigate(`/companies/${contact.company!.id}`)}
                  >
                    {contact.company.name}
                  </button>
                </div>
              )}

              {/* Location */}
              {(contact.city || contact.country) && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground">{getLocation()}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}
