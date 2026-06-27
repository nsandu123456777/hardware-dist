import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useBranches, useDepartments } from '@/hooks/api/useBranches'
import type { ChannelScope } from '@/hooks/api/useEmailConnections'

interface ChannelScopeSelectorProps {
  scope: ChannelScope
  branchId: string | null
  departmentId: string | null
  onScopeChange: (scope: ChannelScope) => void
  onBranchChange: (branchId: string | null) => void
  onDepartmentChange: (departmentId: string | null) => void
  disabled?: boolean
}

const SCOPE_OPTIONS: { value: ChannelScope; label: string; description: string }[] = [
  {
    value: 'personal',
    label: 'Personal',
    description: 'Only you can use this channel',
  },
  {
    value: 'department',
    label: 'Department',
    description: 'Staff in a specific department at a branch',
  },
  {
    value: 'branch',
    label: 'Branch',
    description: 'All staff at a specific branch',
  },
  {
    value: 'workspace',
    label: 'Workspace',
    description: 'All team members',
  },
]

/**
 * Channel scope selector for configuring who can access a communication channel.
 *
 * Scope options:
 * - personal: Only you can use this channel
 * - department: All staff in a specific department at a specific branch
 * - branch: All staff at a specific branch can use this channel
 * - workspace: All team members can use this channel
 */
export function ChannelScopeSelector({
  scope,
  branchId,
  departmentId,
  onScopeChange,
  onBranchChange,
  onDepartmentChange,
  disabled,
}: ChannelScopeSelectorProps) {
  const { data: branchesResponse } = useBranches({}, { enabled: scope === 'branch' || scope === 'department' })
  const { data: departments } = useDepartments()

  const branches = branchesResponse?.data ?? []
  const selectedOption = SCOPE_OPTIONS.find((opt) => opt.value === scope)

  function handleScopeChange(value: ChannelScope): void {
    onScopeChange(value)
    // Clear selections when scope changes
    if (value !== 'branch' && value !== 'department') {
      onBranchChange(null)
      onDepartmentChange(null)
    } else if (value === 'branch') {
      onDepartmentChange(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label className="text-sm font-medium">Channel Access</Label>
        <Select value={scope} onValueChange={handleScopeChange} disabled={disabled}>
          <SelectTrigger className="w-full">
            <SelectValue>{selectedOption ? selectedOption.label : 'Select access level...'}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {SCOPE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                <div className="flex flex-col">
                  <span>{opt.label}</span>
                  <span className="text-xs text-muted-foreground">{opt.description}</span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {(scope === 'branch' || scope === 'department') && (
        <div className="space-y-2">
          <Label className="text-sm">Select Branch</Label>
          <Select
            value={branchId ?? ''}
            onValueChange={(value: string) => {
              onBranchChange(value || null)
              // Clear department when branch changes
              if (scope === 'department') {
                onDepartmentChange(null)
              }
            }}
            disabled={disabled}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select a branch..." />
            </SelectTrigger>
            <SelectContent>
              {branches.map((branch) => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {scope === 'department' && branchId && (
        <div className="space-y-2">
          <Label className="text-sm">Select Department</Label>
          <Select
            value={departmentId ?? ''}
            onValueChange={(value: string) => onDepartmentChange(value || null)}
            disabled={disabled}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select a department..." />
            </SelectTrigger>
            <SelectContent>
              {departments?.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  )
}
