export {
  renderTemplate,
  renderAndLogRecruitmentEmail,
  sendRecruitmentEmailQuiet,
  type RenderResult,
  type SendEmailInput,
} from './recruitment-emails.service.js'
export {
  appendRecruitmentConversationMessage,
  recruitmentThreadKey,
  recruitmentCandidateThreadSubject,
  type AppendRecruitmentMessageInput,
} from './recruitment-conversations.service.js'
export { scheduleRangeAutoResponse } from './range-auto-response.js'
export {
  ALL_TEMPLATES,
  TEMPLATE_BY_KEY,
  RECRUITMENT_REJECTION,
  RECRUITMENT_CALL_IN,
  RECRUITMENT_CLEARED,
  RANGE_BOOKING_REQUEST,
  RANGE_BOOKING_CONFIRMATION,
  ASSESSMENT_SCHEDULED,
  ASSESSMENT_FAILED,
  ASSESSMENT_PASSED,
  RECRUITMENT_REJECTION_CRIMINAL,
  type EmailTemplate,
} from './templates/index.js'
