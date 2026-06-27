import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2, Server, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useCreateImapConnection } from '@/hooks/api/useEmailConnections'

/**
 * Validation schema for IMAP connection form
 */
const imapConnectionSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  displayName: z.string().optional(),
  imapHost: z.string().min(1, 'IMAP host is required'),
  imapPort: z.coerce.number().int().min(1).max(65535).default(993),
  smtpHost: z.string().min(1, 'SMTP host is required'),
  smtpPort: z.coerce.number().int().min(1).max(65535).default(587),
  password: z.string().min(1, 'Password is required'),
  useTls: z.boolean().default(true),
})

type ImapConnectionFormData = z.infer<typeof imapConnectionSchema>

interface ImapConnectionFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  isPersonal?: boolean
}

/**
 * Common IMAP/SMTP server presets
 */
const serverPresets: Record<string, { imap: string; smtp: string; imapPort: number; smtpPort: number }> = {
  'gmail.com': { imap: 'imap.gmail.com', smtp: 'smtp.gmail.com', imapPort: 993, smtpPort: 587 },
  'outlook.com': { imap: 'outlook.office365.com', smtp: 'smtp.office365.com', imapPort: 993, smtpPort: 587 },
  'hotmail.com': { imap: 'outlook.office365.com', smtp: 'smtp.office365.com', imapPort: 993, smtpPort: 587 },
  'yahoo.com': { imap: 'imap.mail.yahoo.com', smtp: 'smtp.mail.yahoo.com', imapPort: 993, smtpPort: 587 },
  'icloud.com': { imap: 'imap.mail.me.com', smtp: 'smtp.mail.me.com', imapPort: 993, smtpPort: 587 },
}

export function ImapConnectionForm({ open, onOpenChange, onSuccess, isPersonal = false }: ImapConnectionFormProps) {
  const [showPassword, setShowPassword] = useState(false)
  const createConnection = useCreateImapConnection()

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ImapConnectionFormData>({
    resolver: zodResolver(imapConnectionSchema),
    defaultValues: {
      email: '',
      displayName: '',
      imapHost: '',
      imapPort: 993,
      smtpHost: '',
      smtpPort: 587,
      password: '',
      useTls: true,
    },
  })

  const emailValue = watch('email')

  // Auto-fill server settings based on email domain
  const handleEmailBlur = () => {
    if (!emailValue) return
    const domain = emailValue.split('@')[1]?.toLowerCase()
    if (domain && serverPresets[domain]) {
      const preset = serverPresets[domain]
      setValue('imapHost', preset.imap)
      setValue('smtpHost', preset.smtp)
      setValue('imapPort', preset.imapPort)
      setValue('smtpPort', preset.smtpPort)
    }
  }

  const onSubmit = async (data: ImapConnectionFormData) => {
    try {
      await createConnection.mutateAsync({
        email: data.email,
        displayName: data.displayName || undefined,
        imapHost: data.imapHost,
        imapPort: data.imapPort,
        smtpHost: data.smtpHost,
        smtpPort: data.smtpPort,
        password: data.password,
        useTls: data.useTls,
        isPersonal,
      })

      toast.success(isPersonal ? 'Personal email connected successfully' : 'Email connection created successfully')
      reset()
      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create connection'
      toast.error(message)
    }
  }

  const handleClose = () => {
    reset()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Server className="h-5 w-5" />
            Connect IMAP/SMTP Email
          </DialogTitle>
          <DialogDescription>
            Connect any email account using IMAP for receiving and SMTP for sending emails.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Email and Display Name */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium">Email Address</label>
              <Input {...register('email')} type="email" placeholder="you@example.com" onBlur={handleEmailBlur} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label className="text-sm font-medium">
                Display Name <span className="text-muted-foreground">(optional)</span>
              </label>
              <Input {...register('displayName')} placeholder="Work Email" />
            </div>
          </div>

          {/* IMAP Settings */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground">Incoming Mail (IMAP)</h4>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-2">
                <label className="text-sm font-medium">IMAP Server</label>
                <Input {...register('imapHost')} placeholder="imap.example.com" />
                {errors.imapHost && <p className="text-xs text-destructive">{errors.imapHost.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Port</label>
                <Input {...register('imapPort')} type="number" placeholder="993" />
                {errors.imapPort && <p className="text-xs text-destructive">{errors.imapPort.message}</p>}
              </div>
            </div>
          </div>

          {/* SMTP Settings */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground">Outgoing Mail (SMTP)</h4>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-2">
                <label className="text-sm font-medium">SMTP Server</label>
                <Input {...register('smtpHost')} placeholder="smtp.example.com" />
                {errors.smtpHost && <p className="text-xs text-destructive">{errors.smtpHost.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Port</label>
                <Input {...register('smtpPort')} type="number" placeholder="587" />
                {errors.smtpPort && <p className="text-xs text-destructive">{errors.smtpPort.message}</p>}
              </div>
            </div>
          </div>

          {/* Password */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Password</label>
            <div className="relative">
              <Input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your email password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            <p className="text-xs text-muted-foreground">
              For Gmail, use an App Password instead of your regular password.
            </p>
          </div>

          {/* TLS Checkbox */}
          <div className="flex items-center space-x-2">
            <Checkbox id="useTls" defaultChecked onCheckedChange={(checked) => setValue('useTls', !!checked)} />
            <label
              htmlFor="useTls"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              Use TLS/SSL encryption
            </label>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || createConnection.isPending}>
              {(isSubmitting || createConnection.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Connect
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
