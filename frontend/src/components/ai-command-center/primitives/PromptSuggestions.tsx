import { Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePromptSuggestions } from '../hooks/usePromptSuggestions'

interface PromptSuggestionsProps {
  brandId?: string
  brandName?: string
  onSelect: (prompt: string) => void
  className?: string
}

export function PromptSuggestions({ brandId, brandName, onSelect, className }: PromptSuggestionsProps) {
  const suggestions = usePromptSuggestions({ brandId, brandName })

  return (
    <div className={cn('flex flex-col items-center justify-center h-full text-center p-8', className)}>
      <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
        <Sparkles className="h-6 w-6 text-primary" />
      </div>
      <h2 className="text-lg font-medium mb-2">AI Marketing Assistant</h2>
      <p className="text-sm text-muted-foreground max-w-md mb-6">
        Generate images, write marketing copy, create email subject lines, and check brand compliance - all through
        natural conversation.
      </p>

      <div className="grid grid-cols-2 gap-3 max-w-lg">
        {suggestions.map((suggestion, i) => (
          <button
            key={i}
            onClick={() => onSelect(suggestion.prompt)}
            className="p-3 rounded-lg border bg-muted/30 text-left hover:bg-muted/50 hover:border-primary/30 transition-colors group"
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-muted-foreground group-hover:text-primary transition-colors">
                {suggestion.icon}
              </span>
              <span className="text-xs font-medium">{suggestion.category}</span>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2">{suggestion.prompt}</p>
          </button>
        ))}
      </div>
    </div>
  )
}
