/**
 * Brand Identity Form Component
 * Form for creating/editing brand identities
 */

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { BrandColorPicker } from './BrandColorPicker'
import { useBranches } from '@/hooks/api/useBranches'
import type { BrandIdentity, CreateBrandIdentityInput } from '@/types/brand'
import type { Branch } from '@/types/branch'
import { Loader2, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'

const brandFormSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  isDefault: z.boolean(),
  branchId: z.string().nullable(),
  // Logos
  primaryLogo: z.string().url().or(z.literal('')).optional(),
  secondaryLogo: z.string().url().or(z.literal('')).optional(),
  iconLogo: z.string().url().or(z.literal('')).optional(),
  // Colors
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  secondaryColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .or(z.literal(''))
    .optional(),
  accentColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .or(z.literal(''))
    .optional(),
  backgroundColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .or(z.literal(''))
    .optional(),
  textColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .or(z.literal(''))
    .optional(),
  // Typography
  headingFont: z.string().optional(),
  bodyFont: z.string().optional(),
  // Voice
  tone: z.string().optional(), // Comma-separated
  personality: z.string().optional(), // Comma-separated
  taglines: z.string().optional(), // Comma-separated
  // Templates
  emailSignature: z.string().optional(),
  legalDisclaimer: z.string().optional(),
  privacyNotice: z.string().optional(),
  // Social
  facebookHandle: z.string().optional(),
  instagramHandle: z.string().optional(),
  twitterHandle: z.string().optional(),
  linkedinHandle: z.string().optional(),
})

type BrandFormValues = z.infer<typeof brandFormSchema>

interface BrandIdentityFormProps {
  brand?: BrandIdentity | null
  onSubmit: (data: CreateBrandIdentityInput) => void
  isSubmitting?: boolean
}

interface SectionProps {
  title: string
  children: React.ReactNode
  defaultOpen?: boolean
}

function Section({ title, children, defaultOpen = false }: SectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between py-2 text-sm font-medium hover:bg-muted/50 rounded px-2 -mx-2"
        >
          {title}
          <ChevronDown className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')} />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2 pb-4">{children}</CollapsibleContent>
    </Collapsible>
  )
}

export function BrandIdentityForm({ brand, onSubmit, isSubmitting }: BrandIdentityFormProps) {
  const { data: branchesData } = useBranches({ limit: 100 })
  const branches: Branch[] = branchesData?.data || []

  const defaultValues: BrandFormValues = {
    name: brand?.name || '',
    isDefault: brand?.isDefault || false,
    branchId: brand?.branchId || null,
    primaryLogo: brand?.logos?.primary || '',
    secondaryLogo: brand?.logos?.secondary || '',
    iconLogo: brand?.logos?.icon || '',
    primaryColor: brand?.colors?.primary || '#000000',
    secondaryColor: brand?.colors?.secondary || '',
    accentColor: brand?.colors?.accent || '',
    backgroundColor: brand?.colors?.background || '',
    textColor: brand?.colors?.text || '',
    headingFont: brand?.typography?.headingFont || '',
    bodyFont: brand?.typography?.bodyFont || '',
    tone: brand?.voice?.tone?.join(', ') || '',
    personality: brand?.voice?.personality?.join(', ') || '',
    taglines: brand?.voice?.taglines?.join('\n') || '',
    emailSignature: brand?.emailSignature || '',
    legalDisclaimer: brand?.legalDisclaimer || '',
    privacyNotice: brand?.privacyNotice || '',
    facebookHandle: brand?.socialHandles?.facebook || '',
    instagramHandle: brand?.socialHandles?.instagram || '',
    twitterHandle: brand?.socialHandles?.twitter || '',
    linkedinHandle: brand?.socialHandles?.linkedin || '',
  }

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<BrandFormValues>({
    resolver: zodResolver(brandFormSchema),
    defaultValues,
  })

  const handleFormSubmit = (values: BrandFormValues) => {
    const data: CreateBrandIdentityInput = {
      name: values.name,
      isDefault: values.isDefault,
      branchId: values.branchId || null,
      logos: {
        primary: values.primaryLogo || undefined,
        secondary: values.secondaryLogo || undefined,
        icon: values.iconLogo || undefined,
      },
      colors: {
        primary: values.primaryColor,
        secondary: values.secondaryColor || undefined,
        accent: values.accentColor || undefined,
        background: values.backgroundColor || undefined,
        text: values.textColor || undefined,
      },
      typography: {
        headingFont: values.headingFont || undefined,
        bodyFont: values.bodyFont || undefined,
      },
      voice: {
        tone: values.tone
          ? values.tone
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
        personality: values.personality
          ? values.personality
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
        taglines: values.taglines
          ? values.taglines
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
      },
      emailSignature: values.emailSignature || null,
      legalDisclaimer: values.legalDisclaimer || null,
      privacyNotice: values.privacyNotice || null,
      socialHandles: {
        facebook: values.facebookHandle || undefined,
        instagram: values.instagramHandle || undefined,
        twitter: values.twitterHandle || undefined,
        linkedin: values.linkedinHandle || undefined,
      },
    }

    onSubmit(data)
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
      {/* Basic Info */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-xs">
            Brand Name *
          </Label>
          <Input id="name" {...register('name')} placeholder="e.g., Main Brand" className="h-8" />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="branchId" className="text-xs">
            Branch Scope
          </Label>
          <Select
            value={watch('branchId') || 'all'}
            onValueChange={(v) => setValue('branchId', v === 'all' ? null : v)}
          >
            <SelectTrigger className="h-8">
              <SelectValue placeholder="All branches (tenant-wide)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All branches (tenant-wide)</SelectItem>
              {branches.map((branch) => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Switch id="isDefault" checked={watch('isDefault')} onCheckedChange={(v) => setValue('isDefault', v)} />
        <Label htmlFor="isDefault" className="text-xs cursor-pointer">
          Set as default brand
        </Label>
      </div>

      <div className="space-y-1 divide-y">
        {/* Logos Section */}
        <Section title="Logos" defaultOpen>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Primary Logo URL</Label>
              <Input {...register('primaryLogo')} placeholder="https://..." className="h-8 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Secondary Logo URL</Label>
              <Input {...register('secondaryLogo')} placeholder="https://..." className="h-8 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Icon/Favicon URL</Label>
              <Input {...register('iconLogo')} placeholder="https://..." className="h-8 text-xs" />
            </div>
          </div>
        </Section>

        {/* Colors Section */}
        <Section title="Colors" defaultOpen>
          <div className="grid grid-cols-5 gap-4">
            <BrandColorPicker
              label="Primary"
              value={watch('primaryColor')}
              onChange={(v) => setValue('primaryColor', v)}
              required
            />
            <BrandColorPicker
              label="Secondary"
              value={watch('secondaryColor') || ''}
              onChange={(v) => setValue('secondaryColor', v)}
            />
            <BrandColorPicker
              label="Accent"
              value={watch('accentColor') || ''}
              onChange={(v) => setValue('accentColor', v)}
            />
            <BrandColorPicker
              label="Background"
              value={watch('backgroundColor') || ''}
              onChange={(v) => setValue('backgroundColor', v)}
            />
            <BrandColorPicker
              label="Text"
              value={watch('textColor') || ''}
              onChange={(v) => setValue('textColor', v)}
            />
          </div>
        </Section>

        {/* Typography Section */}
        <Section title="Typography">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Heading Font</Label>
              <Input {...register('headingFont')} placeholder="e.g., Inter, Roboto" className="h-8 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Body Font</Label>
              <Input {...register('bodyFont')} placeholder="e.g., Open Sans, Lato" className="h-8 text-xs" />
            </div>
          </div>
        </Section>

        {/* Voice & Tone Section */}
        <Section title="Voice & Tone">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Tone (comma-separated)</Label>
                <Input
                  {...register('tone')}
                  placeholder="e.g., Professional, Friendly, Trustworthy"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Personality (comma-separated)</Label>
                <Input
                  {...register('personality')}
                  placeholder="e.g., Helpful, Expert, Approachable"
                  className="h-8 text-xs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Taglines (one per line)</Label>
              <Textarea
                {...register('taglines')}
                placeholder="Enter brand taglines, one per line"
                className="min-h-[80px] text-xs"
              />
            </div>
          </div>
        </Section>

        {/* Templates Section */}
        <Section title="Templates & Compliance">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Email Signature (HTML)</Label>
              <Textarea
                {...register('emailSignature')}
                placeholder="<p>Best regards,<br/>{{name}}</p>"
                className="min-h-[80px] text-xs font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Legal Disclaimer</Label>
              <Textarea
                {...register('legalDisclaimer')}
                placeholder="Legal disclaimer text..."
                className="min-h-[60px] text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Privacy Notice</Label>
              <Textarea
                {...register('privacyNotice')}
                placeholder="Privacy notice text..."
                className="min-h-[60px] text-xs"
              />
            </div>
          </div>
        </Section>

        {/* Social Handles Section */}
        <Section title="Social Media">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Facebook</Label>
              <Input {...register('facebookHandle')} placeholder="@yourpage" className="h-8 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Instagram</Label>
              <Input {...register('instagramHandle')} placeholder="@yourhandle" className="h-8 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Twitter/X</Label>
              <Input {...register('twitterHandle')} placeholder="@yourhandle" className="h-8 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">LinkedIn</Label>
              <Input {...register('linkedinHandle')} placeholder="company/yourcompany" className="h-8 text-xs" />
            </div>
          </div>
        </Section>
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="submit" disabled={isSubmitting} className="h-8">
          {isSubmitting && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
          {brand ? 'Update Brand' : 'Create Brand'}
        </Button>
      </div>
    </form>
  )
}
