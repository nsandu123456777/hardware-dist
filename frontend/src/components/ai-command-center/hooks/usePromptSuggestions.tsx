import * as React from 'react'
import { ImageIcon, FileText, Mail, ShieldCheck, Car, Tag, Palette } from 'lucide-react'

export interface PromptSuggestion {
  category: string
  prompt: string
  icon: React.ReactNode
}

interface UsePromptSuggestionsOptions {
  brandId?: string
  brandName?: string
}

export function usePromptSuggestions(options?: UsePromptSuggestionsOptions): PromptSuggestion[] {
  const { brandId, brandName } = options || {}

  return React.useMemo(() => {
    const baseSuggestions: PromptSuggestion[] = [
      {
        category: 'Image',
        prompt: 'Create a promotional image for our summer sale event',
        icon: <ImageIcon className="h-4 w-4" />,
      },
      {
        category: 'Copy',
        prompt: 'Write engaging email copy for our new vehicle arrivals',
        icon: <FileText className="h-4 w-4" />,
      },
      {
        category: 'Subject Lines',
        prompt: 'Generate 5 subject lines for our service appointment reminder',
        icon: <Mail className="h-4 w-4" />,
      },
      {
        category: 'Compliance',
        prompt: 'Check if this copy matches our brand guidelines',
        icon: <ShieldCheck className="h-4 w-4" />,
      },
    ]

    // Automotive-specific suggestions
    const automotiveSuggestions: PromptSuggestion[] = [
      {
        category: 'Vehicle Spotlight',
        prompt: 'Create a spotlight for our featured vehicle of the week',
        icon: <Car className="h-4 w-4" />,
      },
      {
        category: 'Inventory Promo',
        prompt: 'Write promotional copy for our certified pre-owned inventory',
        icon: <Tag className="h-4 w-4" />,
      },
    ]

    // Brand-specific customization
    if (brandId && brandName) {
      return [
        {
          category: 'Brand Copy',
          prompt: `Write ${brandName} branded copy for a promotional campaign`,
          icon: <Palette className="h-4 w-4" />,
        },
        {
          category: 'Brand Image',
          prompt: `Create an image that matches ${brandName}'s brand identity`,
          icon: <ImageIcon className="h-4 w-4" />,
        },
        ...automotiveSuggestions.slice(0, 1),
        {
          category: 'Subject Lines',
          prompt: `Generate subject lines in ${brandName}'s voice for our newsletter`,
          icon: <Mail className="h-4 w-4" />,
        },
      ]
    }

    // Default: mix of base and automotive
    return [...baseSuggestions.slice(0, 2), ...automotiveSuggestions.slice(0, 2)]
  }, [brandId, brandName])
}
