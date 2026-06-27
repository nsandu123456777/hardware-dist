/**
 * Connect WhatsApp Dialog
 *
 * Dialog for connecting a WhatsApp Business channel via Twilio.
 */

import { useState } from 'react'
import { Loader2, Phone, AlertCircle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useConnectWhatsapp } from '@/hooks/api/useChannels'
import { getApiErrorMessage } from '@/lib/api-errors'

interface ConnectWhatsappDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface FormErrors {
  phoneNumber?: string
  accountSid?: string
  authToken?: string
  general?: string
}

export function ConnectWhatsappDialog({ open, onOpenChange }: ConnectWhatsappDialogProps) {
  const [phoneNumber, setPhoneNumber] = useState('')
  const [accountSid, setAccountSid] = useState('')
  const [authToken, setAuthToken] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})

  const connectMutation = useConnectWhatsapp()

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {}

    // Phone number validation (E.164 format)
    if (!phoneNumber) {
      newErrors.phoneNumber = 'Phone number is required'
    } else if (!/^\+[1-9]\d{1,14}$/.test(phoneNumber)) {
      newErrors.phoneNumber = 'Phone number must be in E.164 format (e.g., +12025551234)'
    }

    // Account SID validation
    if (!accountSid) {
      newErrors.accountSid = 'Account SID is required'
    } else if (!/^AC[a-f0-9]{32}$/i.test(accountSid)) {
      newErrors.accountSid = 'Invalid Twilio Account SID format'
    }

    // Auth Token validation
    if (!authToken) {
      newErrors.authToken = 'Auth Token is required'
    } else if (authToken.length < 32) {
      newErrors.authToken = 'Auth Token appears to be invalid'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) return

    try {
      await connectMutation.mutateAsync({
        phoneNumber,
        accountSid,
        authToken,
      })

      // Reset form and close dialog on success
      setPhoneNumber('')
      setAccountSid('')
      setAuthToken('')
      setErrors({})
      onOpenChange(false)
    } catch (error: unknown) {
      setErrors({ general: getApiErrorMessage(error, 'Failed to connect WhatsApp') })
    }
  }

  const handleClose = () => {
    setPhoneNumber('')
    setAccountSid('')
    setAuthToken('')
    setErrors({})
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10">
              <Phone className="h-5 w-5 text-green-500" />
            </div>
            <div>
              <DialogTitle>Connect WhatsApp</DialogTitle>
              <DialogDescription>Connect a Twilio WhatsApp Business number</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errors.general && (
            <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4" />
              {errors.general}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="whatsappPhoneNumber">Phone Number</Label>
            <Input
              id="whatsappPhoneNumber"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+12025551234"
              className={errors.phoneNumber ? 'border-destructive' : ''}
            />
            {errors.phoneNumber && <p className="text-sm text-destructive">{errors.phoneNumber}</p>}
            <p className="text-xs text-muted-foreground">Your Twilio WhatsApp-enabled phone number in E.164 format</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="whatsappAccountSid">Twilio Account SID</Label>
            <Input
              id="whatsappAccountSid"
              value={accountSid}
              onChange={(e) => setAccountSid(e.target.value)}
              placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              className={errors.accountSid ? 'border-destructive' : ''}
            />
            {errors.accountSid && <p className="text-sm text-destructive">{errors.accountSid}</p>}
            <p className="text-xs text-muted-foreground">Found in your Twilio Console dashboard</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="whatsappAuthToken">Auth Token</Label>
            <Input
              id="whatsappAuthToken"
              type="password"
              value={authToken}
              onChange={(e) => setAuthToken(e.target.value)}
              placeholder="Your Twilio Auth Token"
              className={errors.authToken ? 'border-destructive' : ''}
            />
            {errors.authToken && <p className="text-sm text-destructive">{errors.authToken}</p>}
            <p className="text-xs text-muted-foreground">Found in your Twilio Console dashboard</p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={connectMutation.isPending}>
              {connectMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Connect WhatsApp
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
