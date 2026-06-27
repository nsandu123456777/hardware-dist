# File Upload and MIME Type Validation Research

**Researched:** 2026-01-20
**Domain:** File upload security for internal messaging and external inbox
**Confidence:** HIGH

## Summary

After comprehensive research of industry-standard approaches from Slack, Microsoft Teams, Discord, and OWASP security guidelines, a clear pattern emerges: **internal collaboration tools take a permissive approach with defense-in-depth security**, while **external-facing channels require strict validation**. The CSV MIME type inconsistency problem is well-documented across browsers and should be solved through MIME type normalization, not restriction.

**Key Findings:**
- Major platforms (Slack, Teams, Discord) allow virtually any file type for internal team communication
- Security is achieved through defense-in-depth: antivirus scanning, malware detection, extension blocking (not MIME whitelisting)
- Browser MIME type inconsistencies for CSV files are a known issue (different on Windows vs macOS)
- MIME type validation alone is insufficient - must be combined with extension validation and magic byte verification
- Internal vs external contexts warrant different security policies

**Primary Recommendation:**
- **Internal channels (team chat):** Allow all file types (`*/*`) with dangerous executable extension blocking
- **External channels (inbox):** Use strict MIME type whitelisting with normalization for known aliases
- **Both contexts:** Implement defense-in-depth with extension validation, file size limits, and antivirus scanning

## 1. How Major Platforms Handle File Uploads

### Slack

**Approach:** Permissive with content-based security

- **File type policy:** Accepts virtually all file types for internal workspace uploads
- **Validation method:** Automatic type detection based on file content, not just extension/MIME type
- **Security measures:**
  - Malware scanning before files are made available in workspace
  - Files scanned based on content analysis
  - Larger files take longer to scan before availability
- **MIME type handling:**
  - Filetype parameter can override automatic detection
  - System validates actual content against declared type
  - Known issue: "No matter what is used as filetype, it will always parse the file based on its actual content"
- **2025 changes:** Files.upload API deprecated, moved to multi-step upload process with scanning
- **Temporary URLs:** New uploads use authenticated, time-limited CDN URLs to prevent abuse

**Key Insight:** Slack prioritizes user experience over strict MIME whitelisting, relying on content scanning and malware detection for security.

**Sources:**
- [Slack files.upload method documentation](https://api.slack.com/methods/files.upload)
- [Slack file type definitions](https://api.slack.com/types/file)
- [Discord CDN security improvements](https://www.bitdefender.com/en-us/blog/hotforsecurity/discord-tightens-security-with-temporary-file-links)

### Microsoft Teams

**Approach:** Extension-based blocking with enterprise DLP integration

- **File type policy:** Allows all file types EXCEPT known dangerous executables
- **Blocked extensions (as of January 2026):** ace, ani, apk, app, appx, arj, bat, cab, cmd, com, deb, dex, dll, docm, elf, exe, hta, img, iso, jar, jnlp, kext, lha, lib, library, lnk, lzh, macho, msc, msi, msix, msp, mst, pif, ppa, ppam, reg, rev, scf, scr, sct, sys, uif, vb, vbe, vbs, vxd, wsc, wsf, wsh, xll, xz, z
- **Validation method:** Pre-delivery extension checking (blocks entire message if dangerous attachment found)
- **Security measures:**
  - Weaponizable file protection (enabled by default January 12, 2026)
  - Malicious URL detection in real-time
  - Integration with Microsoft Defender for Office 365 Safe Attachments
  - DLP (Data Loss Prevention) policies
  - Sensitivity labels and conditional access
- **File storage:** All files stored in SharePoint with enterprise security controls
- **Internal vs External:**
  - Internal: Broad permissions with SharePoint controls
  - External: File sharing disabled by default, requires admin enablement
  - External files tagged with "External" label for visibility

**Key Insight:** Teams uses a denylist approach (block dangerous extensions) rather than allowlist (permit only specific MIME types), focusing on preventing executable malware while allowing business files.

**Sources:**
- [Microsoft Teams Weaponizable file protection](https://learn.microsoft.com/en-us/microsoftteams/weaponizable-file-protection-teams)
- [Microsoft Teams Security Update Activates January 12, 2026](https://erp.today/microsoft-teams-security-update-activates-january-12-2026/)
- [Teams file protection implementation](https://wolkenman.wordpress.com/2025/09/22/file-protection-in-microsoft-teams/)
- [Configure Teams with three tiers of file sharing security](https://learn.microsoft.com/en-us/microsoft-365/solutions/configure-teams-three-tiers-protection?view=o365-worldwide)

### Discord

**Approach:** Permissive with CDN security hardening

- **File type policy:** Allows all file types (previously exploited by malware distributors)
- **2025 security changes:**
  - Introduced authenticated, expiring CDN URLs (prevents indefinite file hosting)
  - Added unique signatures and expiration timestamps to URLs
  - Files can no longer be used for long-term malware hosting
- **Validation method:** Not publicly documented, but historically permissive
- **Security focus:** Infrastructure-level controls rather than file type restrictions

**Key Insight:** Discord learned that unrestricted file hosting was exploited by threat actors, so they added infrastructure security (expiring links) rather than file type restrictions.

**Sources:**
- [Discord Tightens Security with Temporary File Links](https://www.bitdefender.com/en-us/blog/hotforsecurity/discord-tightens-security-with-temporary-file-links)
- [Discord Best Practices for security](https://itssc.rpi.edu/hc/en-us/articles/32018134944013-Discord-Best-Practices-Guidelines-on-how-to-keep-Discord-safe-and-secure)

### Pattern Analysis

All three major platforms share these characteristics:

1. **Permissive file type policies** - Don't restrict by MIME type whitelist
2. **Extension-based blocking** - Block known dangerous executables/scripts
3. **Content scanning** - Antivirus/malware detection before availability
4. **Infrastructure security** - Authenticated URLs, time-limited access
5. **Internal vs External distinction** - External sharing may have stricter controls

## 2. Security Considerations for Internal File Sharing

### Risk Assessment: Internal vs External

**Internal Team Channels (Low Risk):**
- Users are authenticated team members
- Files shared within organization's trust boundary
- Primary risk: Accidental malware introduction from compromised accounts
- Secondary risk: Internal data exfiltration (mitigated by access controls)
- **Recommendation:** Permissive approach with executable blocking

**External Inbox (Higher Risk):**
- Unknown/untrusted senders
- Potential for phishing, malware delivery, social engineering
- Must validate both content and intent
- **Recommendation:** Strict whitelist with comprehensive validation

### Common Attack Vectors to Prevent

**1. Executable Malware (Highest Risk)**
- File types: .exe, .bat, .cmd, .com, .dll, .msi, .scr, .vbs, .js
- Attack: Direct code execution on victim machine
- **Mitigation:** Block all executable extensions (Microsoft's 70+ extension blocklist)

**2. Macro-based Attacks**
- File types: .docm, .xlsm, .pptm, .dotm
- Attack: Malicious macros in Office documents
- **Mitigation:** Consider blocking macro-enabled documents or scanning with antivirus

**3. Archive-based Obfuscation**
- File types: .zip, .rar, .7z containing executables
- Attack: Bypass filters by compressing malicious files
- **Mitigation:**
  - Scan archive contents before extraction
  - Validate compression levels (zip bombs)
  - Check nested archive depth

**4. Polyglot Files**
- Technique: Files with valid headers for multiple formats (e.g., JPEG + ZIP)
- Attack: Bypass magic byte validation
- **Mitigation:** Multi-layer validation (extension + MIME + magic bytes + content parsing)

**5. Double Extension Bypass**
- Examples: `document.pdf.exe`, `image.jpg.vbs`
- Attack: Trick users with fake safe extension
- **Mitigation:** Validate full filename, block multiple extensions

**6. Null Byte Injection**
- Example: `malware.exe%00.jpg`
- Attack: Null byte truncates filename in some parsers
- **Mitigation:** Sanitize filenames, reject null bytes

### Defense-in-Depth Strategy (OWASP Recommended)

**Layer 1: Frontend Validation (UX, not security)**
- Quick feedback for file size/type
- Accept MIME type discrepancies gracefully
- Display clear error messages

**Layer 2: Extension Validation**
- Validate AFTER decoding/sanitizing filename
- Use denylist for dangerous extensions (executables)
- Use allowlist for strict contexts (external inbox)

**Layer 3: MIME Type Validation**
- Treat as untrusted (easily spoofed)
- Normalize known aliases (CSV variations)
- Use as sanity check, not security boundary

**Layer 4: Magic Byte Verification**
- Check file signature against declared type
- Detect polyglot attacks
- Don't rely solely on this (can be spoofed)

**Layer 5: Content Validation**
- Parse file to verify it's well-formed
- Image files: Re-encode to strip embedded payloads
- Documents: Parse and validate structure

**Layer 6: Antivirus Scanning**
- Scan all uploads in temporary location
- Block until scan completes
- Integrate with enterprise AV solutions

**Layer 7: Storage Security**
- Store outside webroot (prevent direct execution)
- Randomize filenames (prevent enumeration)
- Set restrictive permissions
- Use signed URLs for access

**Sources:**
- [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
- [File Upload Vulnerabilities and Security Best Practices](https://www.vaadata.com/blog/file-upload-vulnerabilities-and-security-best-practices/)
- [Securing File Uploads: Risks and Strategies](https://grsee.com/resources/pentesting/securing-file-uploads-risks-and-strategies-to-consider/)

## 3. MIME Type Handling Best Practices

### The CSV MIME Type Problem (Well-Documented Issue)

**Root Cause:** Operating system file associations override browser defaults

**Platform-Specific Behavior:**
- **macOS:** CSV files sent as `text/csv` (RFC 4180 standard)
- **Windows:** CSV files sent as `application/vnd.ms-excel` (Excel association)
- **Browser variation:** Some browsers send `application/csv`, `text/comma-separated-values`, or `application/octet-stream`

**Known MIME types for CSV:**
- `text/csv` (RFC 4180 official standard)
- `application/csv`
- `application/vnd.ms-excel` (Windows with Excel installed)
- `text/comma-separated-values`
- `text/x-comma-separated-values`
- `application/octet-stream` (when browser can't detect type)

**Real-World Example:**
GitHub issue from Moodle O365 plugin: "CSV file upload issue with MIME type validation... Different browsers send different MIME types when uploading CSV files, causing errors in the file upload process."

**Expert Recommendation:**
"Client JavaScript and server-side upload processing logic should be very skeptical of the MIME type contained in the file.type attribute or Content-Type header, as the MIME value reported could easily be incorrect by accident (or malice!)" - Microsoft Security Research

**Sources:**
- [CSV file upload issue with MIME type validation in Moodle](https://github.com/microsoft/o365-moodle/issues/2282)
- [MIME type issues when uploading CSV file](https://ask.gibbonedu.org/t/mime-type-issues-when-uploading-csv-file-through-data-admin/1799)
- [Be skeptical of client-reported MIME Content-Types](https://textslashplain.com/2018/07/26/be-skeptical-of-client-reported-mime-content-types/)
- [RFC 4180 - CSV MIME Type Standard](https://tools.ietf.org/html/rfc4180)

### MIME Type Normalization Strategy

**Server-Side Normalization (Recommended):**

```typescript
// MIME type aliases that should be treated as equivalent
const MIME_TYPE_ALIASES: Record<string, string> = {
  // CSV normalization
  'application/csv': 'text/csv',
  'application/vnd.ms-excel': 'text/csv', // Only for .csv files
  'text/comma-separated-values': 'text/csv',
  'text/x-comma-separated-values': 'text/csv',
  'application/octet-stream': 'text/csv', // Only if extension is .csv

  // Image normalization
  'image/jpg': 'image/jpeg',

  // Video normalization
  'video/quicktime': 'video/mp4',
}

function normalizeMimeType(mimeType: string, extension: string): string {
  // Special case: application/octet-stream requires extension check
  if (mimeType === 'application/octet-stream') {
    if (extension === '.csv') return 'text/csv'
    // Add other extension-based normalizations as needed
  }

  // Special case: application/vnd.ms-excel could be XLS or CSV
  if (mimeType === 'application/vnd.ms-excel') {
    if (extension === '.csv') return 'text/csv'
    if (extension === '.xls') return 'application/vnd.ms-excel' // Keep original
  }

  return MIME_TYPE_ALIASES[mimeType] || mimeType
}
```

**Validation Order:**

1. **Extension extraction:** Get file extension from filename
2. **MIME normalization:** Normalize browser-provided MIME type
3. **Cross-validation:** Ensure extension matches normalized MIME type
4. **Magic byte check:** Verify file signature for binary formats
5. **Allowlist check:** Validate against permitted types for context

### Extension vs MIME vs Magic Bytes

**Extension Validation:**
- **Pros:** Simple, fast, user-understandable
- **Cons:** Easily spoofed (rename file)
- **Use case:** Quick sanity check, user feedback
- **Recommendation:** Use as first layer, not security boundary

**MIME Type Validation:**
- **Pros:** Provided by browser, standardized
- **Cons:** Easily spoofed, platform inconsistencies (CSV problem)
- **Use case:** Normalization and sanity checking
- **Recommendation:** Normalize aliases, cross-validate with extension

**Magic Byte Validation:**
- **Pros:** Based on file content, harder to spoof
- **Cons:**
  - Doesn't work for text formats (CSV, TXT, JSON)
  - Can be spoofed (polyglot files)
  - Requires reading file content
- **Use case:** Verify binary formats (images, documents, archives)
- **Recommendation:** Required for strict security contexts

**Combined Approach (Best Practice):**

```typescript
async function validateFile(
  file: Buffer,
  filename: string,
  mimeType: string,
  context: 'internal' | 'external'
): Promise<{ valid: boolean; normalizedMimeType: string; errors: string[] }> {
  const errors: string[] = []
  const extension = path.extname(filename).toLowerCase()

  // 1. Extension validation
  if (isDangerousExtension(extension)) {
    errors.push(`Dangerous file extension: ${extension}`)
  }

  // 2. MIME type normalization
  const normalizedMime = normalizeMimeType(mimeType, extension)

  // 3. Extension-MIME consistency check
  if (!isExtensionMimeConsistent(extension, normalizedMime)) {
    errors.push(`Extension ${extension} doesn't match MIME type ${normalizedMime}`)
  }

  // 4. Magic byte validation (for binary formats)
  if (isBinaryFormat(normalizedMime)) {
    const detectedType = await detectFileType(file) // Using file-type package
    if (detectedType && detectedType.mime !== normalizedMime) {
      errors.push(`File signature mismatch: expected ${normalizedMime}, got ${detectedType.mime}`)
    }
  }

  // 5. Context-specific allowlist
  if (context === 'external' && !isAllowedForExternal(normalizedMime)) {
    errors.push(`File type not allowed for external uploads: ${normalizedMime}`)
  }

  return {
    valid: errors.length === 0,
    normalizedMimeType: normalizedMime,
    errors
  }
}
```

**Sources:**
- [How to Validate File Type Using Magic Bytes and MIME Type](https://pye.hashnode.dev/how-to-validate-javascript-file-types-with-magic-bytes-and-mime-type)
- [Secure API file uploads with magic numbers](https://transloadit.com/devtips/secure-api-file-uploads-with-magic-numbers/)
- [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)

## 4. File Validation Architecture

### Validation Responsibilities by Layer

**Frontend Validation (User Experience)**
- **Purpose:** Quick feedback, reduce server load
- **Validation:**
  - File size limits
  - File count limits
  - Extension quick-check (permissive, not security)
  - Display helpful error messages
- **Implementation:**
  - Use `accept` attribute for file input (UX hint, not security)
  - For internal channels: Accept `*/*` or broad categories
  - For external channels: Specific MIME types
  - Always perform actual validation server-side

**Backend Validation (Security Boundary)**
- **Purpose:** Actual security enforcement
- **Validation:**
  - Extension denylist (dangerous executables)
  - MIME type normalization and validation
  - Magic byte verification (binary formats)
  - File size enforcement
  - Content structure validation
  - Antivirus scanning
- **Implementation:**
  - Never trust client-provided MIME type
  - Validate in temporary, isolated location
  - Generate random filenames
  - Store outside webroot

### Context-Specific Validation Rules

**Internal Team Channels:**
```typescript
const INTERNAL_VALIDATION = {
  approach: 'permissive with executable blocking',
  allowedTypes: ['*/*'], // Accept all file types
  blockedExtensions: MICROSOFT_DANGEROUS_EXTENSIONS, // 70+ executables
  maxSize: 50 * 1024 * 1024, // 50MB
  maxFiles: 10,
  validationLayers: [
    'extension_denylist',
    'mime_normalization',
    'file_size',
    // Optional: 'antivirus_scan'
  ]
}
```

**External Inbox (Email, Web Forms):**
```typescript
const EXTERNAL_VALIDATION = {
  approach: 'strict whitelist with normalization',
  allowedTypes: [
    // Images
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    // Documents
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // xlsx
    // Text
    'text/plain', 'text/csv', 'text/markdown',
    // Archives
    'application/zip',
  ],
  mimeNormalization: true, // Normalize CSV, JPEG aliases
  blockedExtensions: MICROSOFT_DANGEROUS_EXTENSIONS,
  maxSize: 25 * 1024 * 1024, // 25MB
  maxFiles: 10,
  validationLayers: [
    'extension_allowlist',
    'mime_normalization',
    'mime_allowlist',
    'magic_byte_verification',
    'file_size',
    'antivirus_scan', // Required for external
  ]
}
```

**WhatsApp/Social Media Channels:**
```typescript
const WHATSAPP_VALIDATION = {
  approach: 'platform-specific allowlist',
  allowedTypes: [
    // Match WhatsApp's own restrictions
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'video/mp4', 'video/3gpp',
    'audio/aac', 'audio/mp4', 'audio/mpeg', 'audio/amr', 'audio/ogg',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.*', // Office docs
  ],
  maxSize: 16 * 1024 * 1024, // 16MB (WhatsApp limit)
  maxFiles: 1, // WhatsApp only allows 1 attachment
  validationLayers: [
    'extension_allowlist',
    'mime_allowlist',
    'file_size',
  ]
}
```

### Technology Recommendations

**NPM Packages for Magic Byte Detection:**

1. **file-type** (Most Popular - 11M+ weekly downloads)
   - Pure ESM package (requires ESM project)
   - Detects 200+ file types by magic bytes
   - Works with Buffers, Uint8Array, ReadableStream
   - **Limitation:** Binary formats only (no CSV, TXT, SVG)
   - **Best for:** Images, documents, archives, videos

2. **magic-bytes.js**
   - Works in browser and Node.js
   - Can validate with only first 100 bytes (efficient for large files)
   - Based on Wikipedia file signatures list
   - **Best for:** Lightweight validation, browser usage

3. **file-type-checker**
   - Checks first 64 bytes by default (configurable)
   - Security-focused
   - **Best for:** Quick security checks

**Recommendation for Zorah CRM:**
- Use **file-type** for backend magic byte validation (battle-tested, maintained)
- Use **mime-types** NPM package for extension-to-MIME lookups and vice versa
- Implement custom CSV normalization logic (file-type doesn't handle text formats)

**Sources:**
- [file-type npm package](https://www.npmjs.com/package/file-type)
- [magic-bytes.js npm package](https://www.npmjs.com/package/magic-bytes.js)
- [mime-types npm package](https://www.npmjs.com/package/mime-types)
- [File Validations Using Magic Numbers In NodeJS](https://medium.com/@sridhar_be/file-validations-using-magic-numbers-in-nodejs-express-server-d8fbb31a97e7)

## 5. Recommended Approach for Zorah CRM

### Current Implementation Analysis

**Frontend (channelConfig.ts):**
- Internal `chat` channel: Allows `*/*` (any file type) ✅
- External `email`: Allows `*/*` ✅
- External `whatsapp`: Strict allowlist ✅
- **Issue:** No MIME normalization for CSV variations

**Backend (storage.service.ts):**
- Strict MIME type whitelist
- Includes `text/csv` only (missing aliases)
- **Issue:** Rejects `application/csv`, `application/vnd.ms-excel` for CSV files
- No extension-based dangerous file blocking
- No magic byte verification

### Recommended Changes

#### 1. Add MIME Type Normalization (High Priority)

**File:** `backend/src/services/storage.service.ts`

**Add MIME type aliases:**
```typescript
/**
 * MIME type aliases for handling browser/platform inconsistencies
 */
const MIME_TYPE_ALIASES: Record<string, string> = {
  // CSV variations (Windows sends application/vnd.ms-excel for .csv files)
  'application/csv': 'text/csv',
  'text/comma-separated-values': 'text/csv',
  'text/x-comma-separated-values': 'text/csv',

  // Image variations
  'image/jpg': 'image/jpeg',

  // Fallback for unknown types - requires extension check
  'application/octet-stream': null, // Will be handled by extension mapping
}

/**
 * Extension to MIME type mapping for handling application/octet-stream
 */
const EXTENSION_TO_MIME: Record<string, string> = {
  '.csv': 'text/csv',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
}

/**
 * Normalize MIME type to handle browser/platform inconsistencies
 */
function normalizeMimeType(mimeType: string, filename: string): string {
  const extension = path.extname(filename).toLowerCase()

  // Handle application/octet-stream by extension
  if (mimeType === 'application/octet-stream') {
    const mappedMime = EXTENSION_TO_MIME[extension]
    if (mappedMime) return mappedMime
  }

  // Handle application/vnd.ms-excel (could be .xls or .csv)
  if (mimeType === 'application/vnd.ms-excel' && extension === '.csv') {
    return 'text/csv'
  }

  // Apply known aliases
  return MIME_TYPE_ALIASES[mimeType] || mimeType
}
```

**Update validation functions:**
```typescript
export function isAllowedContentType(contentType: string, filename?: string): boolean {
  const normalized = filename ? normalizeMimeType(contentType, filename) : contentType
  return getAllowedContentTypes().includes(normalized)
}
```

#### 2. Add Dangerous Extension Blocking (High Priority)

**File:** `backend/src/services/storage.service.ts`

**Add Microsoft Teams dangerous extensions list:**
```typescript
/**
 * Dangerous file extensions that should never be allowed
 * Based on Microsoft Teams weaponizable file types (2026)
 */
const DANGEROUS_EXTENSIONS = [
  // Executables
  '.exe', '.com', '.bat', '.cmd', '.msi', '.msp', '.scr',

  // Scripts
  '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh', '.ps1',

  // Libraries and system files
  '.dll', '.sys', '.drv', '.ocx',

  // Shortcuts and links
  '.lnk', '.pif', '.scf', '.url',

  // Web executable formats
  '.hta', '.jar', '.app', '.application',

  // Archives with executables
  '.exe', '.msi', '.appx', '.msix',

  // Other dangerous formats
  '.reg', '.inf', '.iso', '.img', '.vxd',

  // Mobile executables
  '.apk', '.dex',

  // Unix/Linux executables
  '.elf', '.bin', '.sh', '.csh', '.ksh',

  // macOS executables
  '.macho', '.kext', '.library', '.dylib',

  // Office macros (optional - may want to allow with scanning)
  '.docm', '.xlsm', '.pptm', '.dotm', '.xltm', '.potm',
]

/**
 * Check if file extension is dangerous
 */
export function isDangerousExtension(filename: string): boolean {
  const extension = path.extname(filename).toLowerCase()
  return DANGEROUS_EXTENSIONS.includes(extension)
}
```

**Update upload validation:**
```typescript
export async function uploadFile(
  buffer: Buffer,
  filename: string,
  contentType: string,
  folder: string = 'uploads'
): Promise<UploadResult> {
  // 1. Block dangerous extensions
  if (isDangerousExtension(filename)) {
    throw new Error(`File type not allowed: Executable and script files are blocked for security`)
  }

  // 2. Normalize MIME type
  const normalizedMimeType = normalizeMimeType(contentType, filename)

  // 3. Validate against allowed types
  if (!isAllowedContentType(normalizedMimeType)) {
    throw new Error(`File type not allowed: ${normalizedMimeType}`)
  }

  // ... rest of upload logic
}
```

#### 3. Context-Specific Validation (Medium Priority)

**File:** `backend/src/services/storage.service.ts`

**Add context parameter:**
```typescript
export interface UploadContext {
  type: 'internal' | 'external' // internal = team channels, external = inbox
  channel?: string // whatsapp, email, etc.
}

/**
 * Get allowed content types based on context
 */
export function getAllowedContentTypes(context?: UploadContext): string[] {
  if (!context || context.type === 'internal') {
    // Internal: Permissive, all types except dangerous extensions
    return ['*/*']
  }

  if (context.channel === 'whatsapp') {
    // WhatsApp: Strict platform-specific limits
    return [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'video/mp4', 'video/3gpp',
      'audio/aac', 'audio/mp4', 'audio/mpeg', 'audio/amr', 'audio/ogg',
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ]
  }

  // External inbox: Moderate restrictions
  return [
    ...ALLOWED_FILE_TYPES.images,
    ...ALLOWED_FILE_TYPES.documents,
    ...ALLOWED_FILE_TYPES.text,
    ...ALLOWED_FILE_TYPES.archives,
  ]
}
```

#### 4. Add Magic Byte Validation (Optional - Future Enhancement)

**Install dependencies:**
```bash
npm install file-type@19 # Use v19 for CJS, v20+ is ESM only
```

**File:** `backend/src/services/storage.service.ts`

```typescript
import { fileTypeFromBuffer } from 'file-type'

/**
 * Verify file signature matches declared MIME type
 * Only validates binary formats (images, documents, archives)
 */
async function verifyFileSignature(
  buffer: Buffer,
  declaredMimeType: string
): Promise<{ valid: boolean; detectedType?: string; error?: string }> {
  // Skip magic byte validation for text formats
  const textFormats = ['text/plain', 'text/csv', 'text/markdown', 'application/json']
  if (textFormats.includes(declaredMimeType)) {
    return { valid: true }
  }

  try {
    const detected = await fileTypeFromBuffer(buffer)

    if (!detected) {
      // File type couldn't be detected (might be text format or unknown binary)
      return {
        valid: true, // Don't reject if we can't detect
        error: 'File type could not be detected from signature'
      }
    }

    if (detected.mime !== declaredMimeType) {
      return {
        valid: false,
        detectedType: detected.mime,
        error: `File signature mismatch: declared ${declaredMimeType}, detected ${detected.mime}`
      }
    }

    return { valid: true, detectedType: detected.mime }
  } catch (error) {
    // Don't fail upload on verification error, just log
    console.error('File signature verification error:', error)
    return { valid: true, error: 'Verification failed' }
  }
}
```

### Implementation Priority

**Phase 1 (Immediate - Fixes CSV issue):**
1. Add MIME type normalization with CSV aliases
2. Update `isAllowedContentType` to accept filename parameter
3. Test CSV upload from Windows and macOS

**Phase 2 (Short-term - Improves security):**
1. Add dangerous extension blocking
2. Add extension validation to upload flow
3. Update error messages to be user-friendly

**Phase 3 (Medium-term - Context awareness):**
1. Add `UploadContext` parameter to upload functions
2. Implement context-specific validation rules
3. Update frontend to pass context information

**Phase 4 (Future - Enhanced security):**
1. Integrate file-type package for magic byte validation
2. Add antivirus scanning integration (if needed)
3. Implement content-specific validation (image re-encoding, document parsing)

### Testing Checklist

**CSV Upload Tests:**
- [ ] Upload CSV from macOS Chrome (should send `text/csv`)
- [ ] Upload CSV from Windows Chrome (may send `application/vnd.ms-excel`)
- [ ] Upload CSV from Windows Firefox (may send `application/csv`)
- [ ] Upload CSV when Excel installed vs not installed
- [ ] Verify all variations are accepted after normalization

**Security Tests:**
- [ ] Attempt to upload `.exe` file (should be blocked)
- [ ] Attempt to upload `.bat` file (should be blocked)
- [ ] Attempt to upload `.docm` file with macros (should be blocked or scanned)
- [ ] Upload legitimate PDF, DOCX, XLSX (should succeed)
- [ ] Upload file with double extension `file.pdf.exe` (should be blocked)

**Context Tests:**
- [ ] Upload any file type to internal team channel (should succeed if not dangerous)
- [ ] Upload video to WhatsApp channel (should succeed only for .mp4/.3gpp)
- [ ] Upload archive to WhatsApp channel (should fail - not in allowlist)
- [ ] Upload all document types to external inbox (should succeed)

## 6. Specific MIME Types to Add/Handle

### Current Backend Allowlist (storage.service.ts)

**Already Supported:**
- Images: `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `image/svg+xml`
- Documents: `application/pdf`, MS Word/Excel/PowerPoint (both legacy and OpenXML formats)
- Text: `text/plain`, `text/csv`, `text/markdown`, `application/json`
- Archives: `application/zip`, `application/x-rar-compressed`, `application/x-7z-compressed`

### Recommended Additions

**CSV Aliases (Critical):**
```typescript
// Add to normalization function, not to allowlist
MIME_TYPE_ALIASES = {
  'application/csv': 'text/csv',
  'application/vnd.ms-excel': 'text/csv', // Only for .csv extension
  'text/comma-separated-values': 'text/csv',
  'text/x-comma-separated-values': 'text/csv',
}
```

**Additional Document Formats (Optional):**
```typescript
documents: [
  // ... existing formats
  'application/rtf', // Rich Text Format
  'text/rtf', // Alternative RTF MIME type
  'application/vnd.oasis.opendocument.text', // ODT (OpenOffice)
  'application/vnd.oasis.opendocument.spreadsheet', // ODS
  'application/vnd.oasis.opendocument.presentation', // ODP
]
```

**Video Formats (Optional - for media-heavy use cases):**
```typescript
videos: [
  'video/mp4',
  'video/quicktime', // .mov files
  'video/x-msvideo', // .avi files
  'video/webm',
  'video/3gpp', // WhatsApp video
]
```

**Audio Formats (Optional - for voice notes, podcasts):**
```typescript
audio: [
  'audio/mpeg', // MP3
  'audio/mp4', // M4A
  'audio/ogg', // OGG
  'audio/wav',
  'audio/webm',
  'audio/aac', // WhatsApp audio
  'audio/amr', // WhatsApp voice notes
]
```

### What NOT to Add to Allowlist

**Never Allow (Security Risk):**
- Executable formats: `application/x-msdownload`, `application/x-executable`
- Script formats: `application/javascript`, `text/javascript`, `application/x-sh`
- System files: `application/x-dosexec`, `application/x-elf`
- Macro-enabled documents: Consider blocking or requiring AV scan
  - `application/vnd.ms-word.document.macroEnabled.12` (DOCM)
  - `application/vnd.ms-excel.sheet.macroEnabled.12` (XLSM)

**Questionable (Evaluate by use case):**
- HTML files: `text/html` (can contain scripts, XSS risk)
- SVG files: `image/svg+xml` (can contain scripts, already in allowlist - consider removing)
- ZIP files: `application/zip` (can contain executables - require scanning)

### MIME Type Hierarchy

**Trust Level: HIGH (Safe for all contexts)**
- Plain images: JPEG, PNG, GIF, WebP
- PDF documents (without JavaScript enabled)
- Plain text files

**Trust Level: MEDIUM (Safe with validation)**
- Office documents (DOCX, XLSX, PPTX) - scan for macros
- Archives (ZIP, RAR) - scan contents
- Markdown, JSON - validate structure

**Trust Level: LOW (Requires strict validation)**
- SVG (can contain JavaScript)
- HTML (can contain scripts)
- XML (XXE injection risk)

**Trust Level: NEVER**
- Executables (.exe, .dll, .bat, .sh, etc.)
- Scripts (.js, .vbs, .ps1, etc.)
- System files

## Summary

### Key Takeaways

1. **The CSV MIME Type Problem is Real and Well-Documented**
   - Windows sends `application/vnd.ms-excel` for CSV files
   - macOS sends `text/csv`
   - Solution: Server-side MIME type normalization

2. **Major Platforms Use Permissive Approaches for Internal Communication**
   - Slack: Allows all files, scans for malware
   - Teams: Blocks dangerous extensions, allows everything else
   - Discord: Allows all files, uses expiring authenticated URLs

3. **Security Through Defense-in-Depth, Not MIME Whitelisting**
   - Extension blocking (executables)
   - MIME normalization (consistency)
   - Magic byte verification (content validation)
   - Antivirus scanning (malware detection)
   - Storage security (isolation, permissions)

4. **Context Matters: Internal vs External**
   - Internal channels: Permissive with executable blocking
   - External channels: Strict whitelist with comprehensive validation
   - Platform channels (WhatsApp): Follow platform restrictions

5. **Don't Trust Client-Provided MIME Types**
   - Browser MIME types are unreliable
   - Operating system associations override standards
   - Always validate and normalize server-side

### Recommended Immediate Actions for Zorah CRM

1. **Add MIME type normalization** to handle CSV variations (fixes current issue)
2. **Add dangerous extension blocking** for security (prevents executable uploads)
3. **Update error messages** to guide users on file type issues
4. **Document context-specific policies** (internal vs external validation)
5. **Plan for magic byte validation** as future enhancement

### Long-Term Recommendations

1. **Integrate antivirus scanning** for external uploads
2. **Implement content-specific validation** (image re-encoding, document parsing)
3. **Add telemetry** to track blocked file types and validation failures
4. **Regular review** of dangerous extensions list (quarterly)
5. **Security audit** of file storage and access patterns

---

## Research Metadata

**Confidence Breakdown:**
- Platform approaches (Slack, Teams, Discord): HIGH - Official documentation and recent announcements
- OWASP security guidelines: HIGH - Authoritative source
- CSV MIME type variations: HIGH - Multiple verified sources, GitHub issues, RFC 4180
- Magic byte validation: HIGH - Multiple NPM packages, technical documentation
- Recommended approach: HIGH - Based on industry patterns and security best practices

**Research Date:** 2026-01-20
**Valid Until:** 2026-04-20 (90 days - security landscape evolves)

**Key Sources:**
- Microsoft Teams Security Documentation (2025-2026)
- OWASP File Upload Cheat Sheet
- RFC 4180 (CSV MIME Type Standard)
- Slack API Documentation
- file-type, magic-bytes.js NPM packages
- Multiple security research articles and blog posts

**Gaps and Unknowns:**
- Supabase Storage's built-in malware scanning capabilities (not documented)
- Actual file type restrictions enforced by Chatwoot channels
- Performance impact of magic byte validation on large files (needs benchmarking)
- Antivirus integration options compatible with Node.js/Supabase Stack

**Recommended Follow-Up Research:**
- Supabase Storage security features and scanning capabilities
- Antivirus integration patterns for Node.js applications
- Performance benchmarking of file-type package with 50MB files
- Chatwoot API file upload restrictions per channel type
