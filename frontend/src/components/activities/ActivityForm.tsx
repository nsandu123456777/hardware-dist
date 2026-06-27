/**
 * ActivityForm
 *
 * Form for creating and editing activities (tasks, notes, calls, meetings, emails).
 * Features smart entity linking:
 * - Select Deal → auto-fills Contact & Company from deal
 * - Select Contact → auto-fills Company, filters Deals
 * - Select Company → filters Contacts & Deals
 * - Inline creation of contacts respects current company selection
 */

import { useState, useCallback } from 'react'
import { Loader2, Upload, ChevronsUpDown, Check, X, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { DateTimePicker } from '@/components/ui/date-picker'
import { ContactCombobox } from '@/components/contacts/ContactCombobox'
import { DealCombobox } from '@/components/deals/DealCombobox'
import { RecurrenceSelector } from './RecurrenceSelector'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/utils/cn'
import type { ActivityType, Priority, CreateActivityData, Contact, Deal } from '@/types/api'

interface ActivityFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'edit'
  activityType: ActivityType
  formData: CreateActivityData
  onFormDataChange: (data: CreateActivityData) => void
  onSubmit: () => Promise<void>
  isSubmitting: boolean
}

export function ActivityForm({
  open,
  onOpenChange,
  mode,
  activityType,
  formData,
  onFormDataChange,
  onSubmit,
  isSubmitting,
}: ActivityFormProps) {
  const title =
    mode === 'create' ? `Create ${activityType.charAt(0).toUpperCase() + activityType.slice(1)}` : 'Edit Activity'

  const submitLabel = mode === 'create' ? 'Create' : 'Save Changes'
  const submittingLabel = mode === 'create' ? 'Creating...' : 'Saving...'

  const showDueDateAndPriority = activityType === 'task' || activityType === 'call' || activityType === 'meeting'

  // Team members for delegation
  const { data: teamMembersData } = useTeamMembers()
  const currentUser = useAuthStore((state) => state.user)
  const teamMembers = (teamMembersData?.members || []).filter((m) => m.user.isActive)
  const [assigneePopoverOpen, setAssigneePopoverOpen] = useState(false)

  const selectedAssignee = teamMembers.find((m) => m.user.id === formData.assignedToId)

  // ============================================
  // Smart Entity Linking Handlers
  // ============================================

  /**
   * When a Deal is selected:
   * - Auto-fill Company if deal has one
   * - Auto-fill Contact if deal has one
   */
  const handleDealChange = useCallback(
    (dealId: string | null, deal?: Deal) => {
      if (dealId && deal) {
        onFormDataChange({
          ...formData,
          dealId,
          // Auto-fill company from deal
          companyId: deal.companyId || formData.companyId,
          // Auto-fill contact from deal
          contactId: deal.contactId || formData.contactId,
        })
      } else {
        // Clearing deal - keep contact and company as they were
        onFormDataChange({
          ...formData,
          dealId: undefined,
        })
      }
    },
    [formData, onFormDataChange]
  )

  /**
   * When a Contact is selected:
   * - Auto-fill Company if contact belongs to one
   * - Clear deal if it doesn't belong to this contact
   */
  const handleContactChange = useCallback(
    (contactId: string | null, contact?: Contact) => {
      if (contactId && contact) {
        const newCompanyId = contact.company?.id || formData.companyId

        onFormDataChange({
          ...formData,
          contactId,
          // Auto-fill company from contact
          companyId: newCompanyId,
          // Keep dealId only if we're not changing company context dramatically
          // The DealCombobox will filter itself based on contactId
        })
      } else {
        // Clearing contact
        onFormDataChange({
          ...formData,
          contactId: undefined,
        })
      }
    },
    [formData, onFormDataChange]
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Subject */}
          <div className="space-y-2">
            <Label htmlFor="subject">Subject *</Label>
            <Input
              id="subject"
              value={formData.subject}
              onChange={(e) => onFormDataChange({ ...formData, subject: e.target.value })}
              placeholder={`Enter ${activityType} subject`}
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => onFormDataChange({ ...formData, description: e.target.value })}
              placeholder="Add description..."
              rows={3}
            />
          </div>

          {/* Due Date & Priority */}
          {showDueDateAndPriority && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dueDate">Due Date</Label>
                <DateTimePicker
                  id="dueDate"
                  value={formData.dueDate || ''}
                  onChange={(datetime) =>
                    onFormDataChange({
                      ...formData,
                      dueDate: datetime || '',
                    })
                  }
                  placeholder="Select due date"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value: Priority) => onFormDataChange({ ...formData, priority: value })}
                >
                  <SelectTrigger id="priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Assign To */}
          <div className="space-y-2">
            <Label>Assign to</Label>
            <Popover open={assigneePopoverOpen} onOpenChange={setAssigneePopoverOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
                  {selectedAssignee ? (
                    <span className="flex items-center gap-2 truncate">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] font-medium text-primary">
                        {selectedAssignee.user.firstName[0]}
                        {selectedAssignee.user.lastName[0]}
                      </span>
                      {selectedAssignee.user.firstName} {selectedAssignee.user.lastName}
                      {selectedAssignee.user.id === currentUser?.id && (
                        <span className="text-xs text-muted-foreground">(me)</span>
                      )}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Select team member...</span>
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search team members..." />
                  <CommandList>
                    <CommandEmpty>No team members found.</CommandEmpty>
                    <CommandGroup>
                      {/* Assign to me shortcut */}
                      {currentUser && formData.assignedToId !== currentUser.id && (
                        <CommandItem
                          value={`assign-me-${currentUser.firstName}-${currentUser.lastName}`}
                          onSelect={() => {
                            onFormDataChange({ ...formData, assignedToId: currentUser.id })
                            setAssigneePopoverOpen(false)
                          }}
                        >
                          <UserPlus className="mr-2 h-4 w-4 text-primary" />
                          <span className="font-medium">Assign to me</span>
                        </CommandItem>
                      )}
                      {/* Clear assignment */}
                      {formData.assignedToId && (
                        <CommandItem
                          value="clear-assignment"
                          onSelect={() => {
                            onFormDataChange({ ...formData, assignedToId: undefined })
                            setAssigneePopoverOpen(false)
                          }}
                        >
                          <X className="mr-2 h-4 w-4 text-muted-foreground" />
                          <span className="text-muted-foreground">Unassign</span>
                        </CommandItem>
                      )}
                      {/* Team member list */}
                      {teamMembers.map((member) => (
                        <CommandItem
                          key={member.user.id}
                          value={`${member.user.firstName} ${member.user.lastName} ${member.user.email}`}
                          onSelect={() => {
                            onFormDataChange({ ...formData, assignedToId: member.user.id })
                            setAssigneePopoverOpen(false)
                          }}
                        >
                          <Check
                            className={cn(
                              'mr-2 h-4 w-4',
                              formData.assignedToId === member.user.id ? 'opacity-100' : 'opacity-0'
                            )}
                          />
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-medium text-primary mr-2">
                            {member.user.firstName[0]}
                            {member.user.lastName[0]}
                          </span>
                          <div className="flex flex-col">
                            <span className="text-sm">
                              {member.user.firstName} {member.user.lastName}
                              {member.user.id === currentUser?.id && (
                                <span className="text-xs text-muted-foreground ml-1">(me)</span>
                              )}
                            </span>
                            <span className="text-xs text-muted-foreground">{member.user.email}</span>
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Completion Criteria (Tasks only) */}
          {activityType === 'task' && (
            <div className="space-y-3 rounded-lg border p-3 bg-muted/30">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Upload className="h-3.5 w-3.5" />
                    Require document upload
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Task auto-completes when assignee uploads the required document
                  </p>
                </div>
                <Switch
                  checked={formData.completionType === 'document_upload'}
                  onCheckedChange={(checked) =>
                    onFormDataChange({
                      ...formData,
                      completionType: checked ? 'document_upload' : 'manual',
                      requiredDocumentLabel: checked ? formData.requiredDocumentLabel : undefined,
                      completionEmailTo: checked ? formData.completionEmailTo : undefined,
                    })
                  }
                />
              </div>
              {formData.completionType === 'document_upload' && (
                <div className="space-y-3 pt-1">
                  <div className="space-y-2">
                    <Label htmlFor="requiredDocumentLabel" className="text-xs">
                      Document label
                    </Label>
                    <Input
                      id="requiredDocumentLabel"
                      value={formData.requiredDocumentLabel || ''}
                      onChange={(e) => onFormDataChange({ ...formData, requiredDocumentLabel: e.target.value })}
                      placeholder="e.g. Upload signed contract"
                      className="h-8 text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="completionEmailTo" className="text-xs">
                      Email deliverable to (optional)
                    </Label>
                    <Input
                      id="completionEmailTo"
                      type="email"
                      value={formData.completionEmailTo || ''}
                      onChange={(e) => onFormDataChange({ ...formData, completionEmailTo: e.target.value })}
                      placeholder="manager@company.com"
                      className="h-8 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Recurrence (Tasks only, create mode) */}
          {activityType === 'task' && mode === 'create' && (
            <div className="rounded-lg border p-3 bg-muted/30">
              <RecurrenceSelector formData={formData} onFormDataChange={onFormDataChange} />
            </div>
          )}

          {/* Call-specific fields */}
          {activityType === 'call' && (
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <Input
                id="phoneNumber"
                value={formData.phoneNumber || ''}
                onChange={(e) => onFormDataChange({ ...formData, phoneNumber: e.target.value })}
                placeholder="+1 (555) 123-4567"
              />
            </div>
          )}

          {/* Meeting-specific fields */}
          {activityType === 'meeting' && (
            <div className="space-y-2">
              <Label htmlFor="meetingLocation">Location</Label>
              <Input
                id="meetingLocation"
                value={formData.meetingLocation || ''}
                onChange={(e) => onFormDataChange({ ...formData, meetingLocation: e.target.value })}
                placeholder="Meeting room or video call link"
              />
            </div>
          )}

          {/* Entity Linking Section */}
          <Separator />
          <div className="space-y-4">
            <p className="text-sm font-medium">Link to</p>

            {/* Deal Selector - Highest priority, auto-fills others */}
            <div className="space-y-2">
              <Label>Deal</Label>
              <DealCombobox
                value={formData.dealId}
                onChange={handleDealChange}
                companyId={formData.companyId}
                contactId={formData.contactId}
                placeholder="Select a deal..."
                allowClear
              />
            </div>

            {/* Contact Selector - Can filter by company, inline create */}
            <div className="space-y-2">
              <Label>Contact</Label>
              <ContactCombobox
                value={formData.contactId}
                onChange={handleContactChange}
                companyId={formData.companyId}
                placeholder="Select a contact..."
                allowClear
              />
            </div>

            {/* Company Selector - Base filter for others */}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={!formData.subject || isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {submittingLabel}
              </>
            ) : (
              submitLabel
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
