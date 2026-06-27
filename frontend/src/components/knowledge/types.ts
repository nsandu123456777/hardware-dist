/**
 * Knowledge base component types
 */

import {
  FileText,
  File,
  FileSpreadsheet,
  FileImage,
  Globe,
  Mic,
  Loader2,
  CheckCircle,
  AlertCircle,
  Archive,
} from 'lucide-react'

export type DocumentStatus = 'processing' | 'ready' | 'failed' | 'archived'
export type DocumentType = 'pdf' | 'word' | 'text' | 'spreadsheet' | 'presentation' | 'web' | 'audio'
export type ViewMode = 'grid' | 'list'
export type UploadTab = 'file' | 'url' | 'text'

export interface KnowledgeDocument {
  id: string
  name: string
  type: DocumentType
  size: number
  status: DocumentStatus
  uploadedAt: string
  uploadedBy: {
    id: string
    name: string
  }
  folder?: string
  description?: string
  tags?: string[]
  chunkCount?: number
  pageCount?: number
  sourceUrl?: string
}

export interface KnowledgeFolder {
  id: string
  name: string
  documentCount: number
}

export interface StatusConfig {
  label: string
  color: string
  icon: React.ElementType
}

export interface TypeConfig {
  label: string
  icon: React.ElementType
  color: string
}

export const STATUS_CONFIG: Record<DocumentStatus, StatusConfig> = {
  processing: {
    label: 'Processing',
    color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
    icon: Loader2,
  },
  ready: {
    label: 'Ready',
    color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    icon: CheckCircle,
  },
  failed: {
    label: 'Failed',
    color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    icon: AlertCircle,
  },
  archived: {
    label: 'Archived',
    color: 'bg-muted text-muted-foreground',
    icon: Archive,
  },
}

export const TYPE_CONFIG: Record<DocumentType, TypeConfig> = {
  pdf: { label: 'PDF', icon: FileText, color: 'text-red-500' },
  word: { label: 'Word', icon: FileText, color: 'text-blue-500' },
  text: { label: 'Text', icon: File, color: 'text-gray-500' },
  spreadsheet: { label: 'Spreadsheet', icon: FileSpreadsheet, color: 'text-green-500' },
  presentation: { label: 'Presentation', icon: FileImage, color: 'text-orange-500' },
  web: { label: 'Web Page', icon: Globe, color: 'text-purple-500' },
  audio: { label: 'Audio', icon: Mic, color: 'text-pink-500' },
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
