import { prisma } from '../../config/database.js'
import * as storageService from '../../services/storage.service.js'

const RETENTION_DAYS = 7

/**
 * Clean up expired export jobs and their storage files
 */
export async function cleanupExpiredExports(): Promise<{ deleted: number }> {
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - RETENTION_DAYS)

  // Find expired jobs
  const expiredJobs = await prisma.exportJob.findMany({
    where: {
      OR: [{ expiresAt: { lt: new Date() } }, { createdAt: { lt: cutoffDate } }],
    },
  })

  let deleted = 0

  for (const job of expiredJobs) {
    try {
      // Delete from storage if file exists
      if (job.fileUrl) {
        const filename = extractFilenameFromUrl(job.fileUrl)
        if (filename) {
          await storageService.deleteFile(filename).catch(() => {
            // Ignore deletion errors (file may already be deleted)
          })
        }
      }

      // Delete job record
      await prisma.exportJob.delete({ where: { id: job.id } })
      deleted++
    } catch (error) {
      console.error(`Failed to cleanup export ${job.id}:`, error)
    }
  }

  return { deleted }
}

/**
 * Extract storage file path from signed URL
 */
function extractFilenameFromUrl(url: string): string | null {
  try {
    const urlObj = new URL(url)
    // Supabase signed URLs have the path structure: /storage/v1/object/sign/{bucket}/{path}
    // We need to extract the key after the bucket name
    const pathParts = urlObj.pathname.split('/')
    // Remove empty first element and navigate to the key
    pathParts.shift() // Remove ''
    pathParts.shift() // Remove 'storage'
    pathParts.shift() // Remove 'v1'
    pathParts.shift() // Remove 'object'
    pathParts.shift() // Remove 'sign' or 'public'
    pathParts.shift() // Remove bucket name
    return pathParts.join('/')
  } catch (error) {
    console.error('Failed to extract filename from URL:', url, error)
    return null
  }
}

/**
 * Start the export cleanup scheduler
 * Runs daily at 3 AM UTC
 */
export function startExportCleanupScheduler(): void {
  // Calculate next 3 AM UTC
  const now = new Date()
  const next3AM = new Date()
  next3AM.setUTCHours(3, 0, 0, 0)

  // If we're past 3 AM today, schedule for tomorrow
  if (now.getUTCHours() >= 3) {
    next3AM.setUTCDate(next3AM.getUTCDate() + 1)
  }

  const msUntil3AM = next3AM.getTime() - now.getTime()

  // Initial delay until 3 AM, then run every 24 hours
  setTimeout(async () => {
    console.log('Running export cleanup...')
    try {
      const result = await cleanupExpiredExports()
      console.log(`Cleaned up ${result.deleted} expired exports`)
    } catch (error) {
      console.error('Export cleanup failed:', error)
    }

    // Schedule daily runs
    setInterval(
      async () => {
        console.log('Running export cleanup...')
        try {
          const result = await cleanupExpiredExports()
          console.log(`Cleaned up ${result.deleted} expired exports`)
        } catch (error) {
          console.error('Export cleanup failed:', error)
        }
      },
      24 * 60 * 60 * 1000
    ) // Every 24 hours
  }, msUntil3AM)

  console.log(`Export cleanup scheduled for ${next3AM.toISOString()}`)
}
