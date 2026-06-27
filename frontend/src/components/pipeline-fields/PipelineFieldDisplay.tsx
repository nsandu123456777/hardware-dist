import { ExternalLink } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/utils/format'
import type { PipelineFieldDefinition } from '@/hooks/api'

interface PipelineFieldDisplayProps {
  definition: PipelineFieldDefinition
  value: unknown
  className?: string
}

export function PipelineFieldDisplay({ definition, value, className }: PipelineFieldDisplayProps) {
  const { fieldType, name } = definition

  // Return null if no value
  if (value === null || value === undefined || value === '') {
    return (
      <div className={className}>
        <dt className="text-xs text-muted-foreground">{name}</dt>
        <dd className="text-sm text-muted-foreground">-</dd>
      </div>
    )
  }

  const renderValue = () => {
    switch (fieldType) {
      case 'text':
      case 'long_text':
      case 'phone':
        return <span className="text-sm">{String(value)}</span>

      case 'number':
        return <span className="text-sm">{Number(value).toLocaleString()}</span>

      case 'currency':
        return <span className="text-sm">{formatCurrency(Number(value))}</span>

      case 'date':
        return <span className="text-sm">{formatDate(String(value))}</span>

      case 'datetime':
        return (
          <span className="text-sm">
            {new Date(String(value)).toLocaleString('en-ZA', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </span>
        )

      case 'single_select':
        return (
          <Badge variant="secondary" className="text-xs">
            {String(value)}
          </Badge>
        )

      case 'multi_select': {
        const arrayValue = value as string[]
        if (!Array.isArray(arrayValue) || arrayValue.length === 0) {
          return <span className="text-sm text-muted-foreground">-</span>
        }
        return (
          <div className="flex flex-wrap gap-1">
            {arrayValue.map((item) => (
              <Badge key={item} variant="secondary" className="text-xs">
                {item}
              </Badge>
            ))}
          </div>
        )
      }

      case 'checkbox':
        return <span className="text-sm">{value === true ? 'Yes' : 'No'}</span>

      case 'url':
        return (
          <a
            href={String(value)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-primary hover:underline inline-flex items-center gap-1"
          >
            {String(value)}
            <ExternalLink className="h-3 w-3" />
          </a>
        )

      case 'email':
        return (
          <a href={`mailto:${String(value)}`} className="text-sm text-primary hover:underline">
            {String(value)}
          </a>
        )

      default:
        return <span className="text-sm">{String(value)}</span>
    }
  }

  return (
    <div className={className}>
      <dt className="text-xs text-muted-foreground">{name}</dt>
      <dd className="mt-1">{renderValue()}</dd>
    </div>
  )
}
