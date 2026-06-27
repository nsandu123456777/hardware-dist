/**
 * Profile Settings Component
 *
 * Allows users to update their personal profile information and change password.
 * Connected to the auth API for real-time updates.
 */

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuthStore } from '@/store/auth'
import { toast } from 'sonner'
import { Loader2, Camera, Eye, EyeOff } from 'lucide-react'
import { AvatarCropDialog } from './AvatarCropDialog'
import { SettingsSection } from './SettingsSection'

interface PasswordErrors {
  currentPassword?: string
  newPassword?: string
  confirmPassword?: string
}

export function ProfileSettings() {
  const { user, updateProfile, changePassword } = useAuthStore()

  // Profile form state
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false)

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [passwordErrors, setPasswordErrors] = useState<PasswordErrors>({})

  // Password visibility state
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Avatar dialog state
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false)

  // Initialize form with user data
  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || '')
      setLastName(user.lastName || '')
    }
  }, [user])

  // Get user initials for avatar
  const getInitials = () => {
    if (!user) return '??'
    const first = user.firstName?.[0] || ''
    const last = user.lastName?.[0] || ''
    return (first + last).toUpperCase() || user.email[0].toUpperCase()
  }

  // Handle profile update
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!firstName.trim() || !lastName.trim()) {
      toast.error('First name and last name are required')
      return
    }

    setIsUpdatingProfile(true)

    try {
      await updateProfile({ firstName: firstName.trim(), lastName: lastName.trim() })
      toast.success('Profile updated successfully')
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setIsUpdatingProfile(false)
    }
  }

  // Clear specific password error when user starts typing
  const clearPasswordError = (field: keyof PasswordErrors) => {
    if (passwordErrors[field]) {
      setPasswordErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  // Handle password change
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Reset all errors
    const errors: PasswordErrors = {}

    // Validate current password
    if (!currentPassword) {
      errors.currentPassword = 'Current password is required'
    }

    // Validate new password length
    if (newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters'
    }

    // Validate passwords match
    if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match'
    }

    // If any validation errors, set them and return
    if (Object.keys(errors).length > 0) {
      setPasswordErrors(errors)
      return
    }

    setIsChangingPassword(true)
    setPasswordErrors({})

    try {
      await changePassword({ currentPassword, newPassword })
      toast.success('Password changed successfully')
      // Clear form
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      // Reset visibility states
      setShowCurrentPassword(false)
      setShowNewPassword(false)
      setShowConfirmPassword(false)
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string; error?: { message?: string } } } }
      // Backend returns message at data.message OR data.error.message depending on error type
      const message = err.response?.data?.message || err.response?.data?.error?.message || 'Failed to change password'

      // Map backend error to inline display
      if (message.toLowerCase().includes('current password is incorrect')) {
        setPasswordErrors({ currentPassword: 'Current password is incorrect' })
      } else {
        // For unexpected errors, show toast
        toast.error(message)
      }
    } finally {
      setIsChangingPassword(false)
    }
  }

  // Check if profile has unsaved changes
  const hasProfileChanges = user && (firstName !== user.firstName || lastName !== user.lastName)

  return (
    <div className="space-y-6">
      {/* Profile Information */}
      <SettingsSection title="Profile Information" description="Update your personal details">
        <form onSubmit={handleProfileSubmit}>
          <div className="flex items-center gap-6">
            <div className="relative">
              <Avatar className="h-20 w-20">
                <AvatarImage src={user?.avatar || ''} />
                <AvatarFallback className="bg-primary/10 text-primary text-2xl">{getInitials()}</AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={() => setAvatarDialogOpen(true)}
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105"
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>
            <div>
              <Button type="button" variant="outline" size="sm" onClick={() => setAvatarDialogOpen(true)}>
                Change Avatar
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">Click to upload a new profile picture</p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name</Label>
              <Input
                id="firstName"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Enter your first name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name</Label>
              <Input
                id="lastName"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Enter your last name"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={user?.email || ''} type="email" disabled className="bg-muted" />
              <p className="text-xs text-muted-foreground">Email cannot be changed</p>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button type="submit" disabled={isUpdatingProfile || !hasProfileChanges}>
              {isUpdatingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </form>
      </SettingsSection>

      {/* Change Password */}
      <SettingsSection title="Change Password" description="Update your password to keep your account secure">
        <form onSubmit={handlePasswordSubmit}>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <div className="relative">
                <Input
                  id="currentPassword"
                  type={showCurrentPassword ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value)
                    clearPasswordError('currentPassword')
                  }}
                  placeholder="Enter your current password"
                  className={passwordErrors.currentPassword ? 'border-destructive' : ''}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                >
                  {showCurrentPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
              {passwordErrors.currentPassword && (
                <p className="text-sm text-destructive">{passwordErrors.currentPassword}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">New Password</Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    clearPasswordError('newPassword')
                  }}
                  placeholder="Enter new password (min 8 characters)"
                  className={passwordErrors.newPassword ? 'border-destructive' : ''}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
              {passwordErrors.newPassword && <p className="text-sm text-destructive">{passwordErrors.newPassword}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    clearPasswordError('confirmPassword')
                  }}
                  placeholder="Confirm new password"
                  className={passwordErrors.confirmPassword ? 'border-destructive' : ''}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
              {passwordErrors.confirmPassword && (
                <p className="text-sm text-destructive">{passwordErrors.confirmPassword}</p>
              )}
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button type="submit" disabled={isChangingPassword || !currentPassword || !newPassword || !confirmPassword}>
              {isChangingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Password
            </Button>
          </div>
        </form>
      </SettingsSection>

      {/* Avatar Crop Dialog */}
      <AvatarCropDialog open={avatarDialogOpen} onOpenChange={setAvatarDialogOpen} currentAvatar={user?.avatar} />
    </div>
  )
}
