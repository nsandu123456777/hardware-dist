import { useState, useCallback } from 'react'
import { QueryBuilder, type RuleGroupType } from 'react-querybuilder'
import 'react-querybuilder/dist/query-builder.css'
import type { Field } from 'react-querybuilder'
import { Button } from '@/components/ui/button'

interface FilterBuilderProps {
  fields: Field[]
  initialQuery?: RuleGroupType
  onChange?: (query: RuleGroupType) => void
  onSave?: (query: RuleGroupType) => void
}

const defaultQuery: RuleGroupType = {
  combinator: 'and',
  rules: [],
}

export function FilterBuilder({ fields, initialQuery = defaultQuery, onChange, onSave }: FilterBuilderProps) {
  const [query, setQuery] = useState<RuleGroupType>(initialQuery)

  const handleQueryChange = useCallback(
    (newQuery: RuleGroupType) => {
      setQuery(newQuery)
      onChange?.(newQuery)
    },
    [onChange]
  )

  const handleSave = useCallback(() => {
    onSave?.(query)
  }, [query, onSave])

  return (
    <div className="space-y-4">
      <QueryBuilder
        fields={fields}
        query={query}
        onQueryChange={handleQueryChange}
        controlClassnames={{
          queryBuilder: 'bg-background border rounded-lg p-4',
          ruleGroup: 'border-l-2 border-primary/20 pl-4 my-2',
          rule: 'flex items-center gap-2 my-1',
        }}
      />
      {onSave && (
        <div className="flex justify-end">
          <Button onClick={handleSave}>Save Filter</Button>
        </div>
      )}
    </div>
  )
}
