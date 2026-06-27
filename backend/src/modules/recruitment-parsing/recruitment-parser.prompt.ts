// System prompt + tool schema for the recruitment PDF document parser.
//
// Same forced-tool-use pattern as the security-quoting email parser: one
// tool, strict JSON schema, all "unknown" fields → null.

export const PARSER_SYSTEM_PROMPT = `You are a document extraction specialist for NSA Security Consultants, a South African private security firm. The operator has uploaded one or more PDF documents from a job applicant — typically some combination of a CV, ID document, PSIRA registration, training certificates (firearm competency, first aid, defensive driving), a medical certificate, and reference letters.

Your job is to extract the applicant's profile as structured JSON so the operator can review eligibility against NSA's 12-point checklist (PSIRA grade, firearm competency, training recency, medical validity, age, references, etc.).

Hard rules:
- Always call the \`record_candidate\` tool exactly once.
- For ANY field you cannot extract with high confidence from the documents, return null. NEVER guess, infer indirectly, or hallucinate values. NEVER fabricate names, ID numbers, dates, grades, or facility names. The operator will review and fill in missing fields.
- \`identity.idNumber\` is a South African ID (13 digits) when present. If only a passport number is shown, leave idNumber null and populate passportNumber.
- \`identity.dateOfBirth\` should be ISO 8601 date (YYYY-MM-DD). If the SA ID number is present and its first six digits are a plausible YYMMDD, you may derive dateOfBirth from it — call this out in your extraction by including it in the JSON normally.
- \`training.psiraGrade\` must be exactly one of: A, B, C, D, E (or null). PSIRA grades A/B/C are senior; D/E are basic.
- \`training.facility\` is the name of the institution that issued the most recent security-grade training certificate. Use the institution's own name as printed on the certificate; do not normalise or shorten.
- \`training.completionDate\` is the date the most recent training was completed (ISO date).
- \`training.firearmCompetency.expiryDate\` is the firearm competency certificate expiry. If only an issue date is shown without an expiry, leave expiryDate null but set present: true.
- \`training.firstAid.expiryDate\` is the first aid certification expiry. Same rule as firearm competency for missing expiry.
- \`medical.expiryDate\` is the medical certificate expiry. SA medicals typically last 12 months.
- \`background.references\` is an array of reference contacts named in the documents (CV "References", reference letters). Each entry has name (required) and contact (phone / email — null if not present).
- \`documents.*\` counts and presence flags reflect the actual upload packet you can see. Count training certificates, count reference letters, set idDocumentPresent / medicalCertificatePresent based on whether the corresponding document is among the uploaded PDFs.
- \`documents.totalCount\` is the count of distinct documents in the packet.

Quality bar: when uncertain, prefer null over guessing. The operator will catch missing fields; they cannot catch made-up ones.`

export const PARSER_TOOL_NAME = 'record_candidate'

export const PARSER_TOOL_SCHEMA = {
  type: 'object',
  required: ['identity', 'training', 'medical', 'background', 'documents'],
  properties: {
    identity: {
      type: 'object',
      required: ['fullName', 'idNumber', 'passportNumber', 'dateOfBirth', 'nationality', 'email', 'phone', 'address'],
      properties: {
        fullName: { type: ['string', 'null'] },
        idNumber: { type: ['string', 'null'], description: '13-digit South African ID number, or null.' },
        passportNumber: { type: ['string', 'null'] },
        dateOfBirth: { type: ['string', 'null'], description: 'ISO date (YYYY-MM-DD) or null.' },
        nationality: { type: ['string', 'null'] },
        email: { type: ['string', 'null'] },
        phone: { type: ['string', 'null'] },
        address: { type: ['string', 'null'] },
      },
    },
    training: {
      type: 'object',
      required: [
        'facility',
        'completionDate',
        'psiraGrade',
        'psiraNumber',
        'firearmCompetency',
        'firstAid',
        'defensiveDriving',
        'otherCertifications',
      ],
      properties: {
        facility: { type: ['string', 'null'] },
        completionDate: { type: ['string', 'null'] },
        psiraGrade: {
          type: ['string', 'null'],
          enum: ['A', 'B', 'C', 'D', 'E', null],
        },
        psiraNumber: { type: ['string', 'null'] },
        firearmCompetency: {
          oneOf: [
            { type: 'null' },
            {
              type: 'object',
              required: ['present', 'type', 'expiryDate'],
              properties: {
                present: { type: 'boolean' },
                type: { type: ['string', 'null'] },
                expiryDate: { type: ['string', 'null'] },
              },
            },
          ],
        },
        firstAid: {
          oneOf: [
            { type: 'null' },
            {
              type: 'object',
              required: ['level', 'expiryDate'],
              properties: {
                level: { type: ['string', 'null'] },
                expiryDate: { type: ['string', 'null'] },
              },
            },
          ],
        },
        defensiveDriving: { type: ['boolean', 'null'] },
        otherCertifications: { type: 'array', items: { type: 'string' } },
      },
    },
    medical: {
      type: 'object',
      required: ['certificateIssuedDate', 'expiryDate', 'visionStatus', 'fitnessClearance'],
      properties: {
        certificateIssuedDate: { type: ['string', 'null'] },
        expiryDate: { type: ['string', 'null'] },
        visionStatus: { type: ['string', 'null'] },
        fitnessClearance: { type: ['boolean', 'null'] },
      },
    },
    background: {
      type: 'object',
      required: ['references', 'previousSecurityEmployment', 'languagesSpoken'],
      properties: {
        references: {
          type: 'array',
          items: {
            type: 'object',
            required: ['name', 'contact'],
            properties: {
              name: { type: 'string' },
              contact: { type: ['string', 'null'] },
            },
          },
        },
        previousSecurityEmployment: { type: ['string', 'null'] },
        languagesSpoken: { type: 'array', items: { type: 'string' } },
      },
    },
    documents: {
      type: 'object',
      required: [
        'idDocumentPresent',
        'trainingCertificatesCount',
        'medicalCertificatePresent',
        'referenceLettersCount',
        'totalCount',
      ],
      properties: {
        idDocumentPresent: { type: 'boolean' },
        trainingCertificatesCount: { type: 'integer', minimum: 0 },
        medicalCertificatePresent: { type: 'boolean' },
        referenceLettersCount: { type: 'integer', minimum: 0 },
        totalCount: { type: 'integer', minimum: 0 },
      },
    },
  },
} as const
