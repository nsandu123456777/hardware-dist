/* eslint-disable react-refresh/only-export-components -- Context pattern: exports useBranchContext hook alongside BranchProvider */
import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { useAuthStore } from '@/store/auth'
import { useUserBranches } from '@/hooks/api/useBranches'
import { useBranchAccess } from '@/hooks/useBranchAccess'
import type { UserBranch } from '@/types/branch'

interface BranchContextValue {
  branches: UserBranch[]
  activeBranch: UserBranch | null
  setActiveBranch: (branchId: string) => void
  isLoading: boolean
  isCorporateUser: boolean // User has corporate-level access (sees all branches)
}

const BranchContext = createContext<BranchContextValue | undefined>(undefined)

export function BranchProvider({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user)
  const { isCorporate, isOwner } = useBranchAccess()

  // Always fetch branches - this is an automotive platform
  const { data: branches = [], isLoading } = useUserBranches(user?.id || '', {
    enabled: !!user?.id,
  })

  const [activeBranchId, setActiveBranchId] = useState<string | null>(() => {
    return localStorage.getItem('activeBranchId')
  })

  const activeBranch =
    branches.find((b) => b.branchId === activeBranchId) || branches.find((b) => b.isPrimary) || branches[0] || null

  // Corporate users and owners have corporate-level access (see all branches)
  const isCorporateUser = isCorporate || isOwner

  const setActiveBranch = (branchId: string) => {
    setActiveBranchId(branchId)
    localStorage.setItem('activeBranchId', branchId)
  }

  // Set initial active branch
  useEffect(() => {
    if (!activeBranchId && activeBranch) {
      setActiveBranchId(activeBranch.branchId)
    }
  }, [activeBranchId, activeBranch])

  return (
    <BranchContext.Provider
      value={{
        branches,
        activeBranch,
        setActiveBranch,
        isLoading,
        isCorporateUser,
      }}
    >
      {children}
    </BranchContext.Provider>
  )
}

export function useBranchContext() {
  const context = useContext(BranchContext)
  if (!context) {
    throw new Error('useBranchContext must be used within BranchProvider')
  }
  return context
}
