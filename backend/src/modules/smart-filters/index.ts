export {
  FilterRuleSchema,
  FilterGroupSchema,
  SmartFolderFilterSchema,
  FilterOperatorSchema,
  ConversationFilterFields,
  validateFilterFields,
} from './filter.schema.js'

export type {
  FilterRule,
  FilterGroup,
  SmartFolderFilter,
  FilterOperator,
  ConversationFilterField,
} from './filter.schema.js'

export { SmartFilterService } from './filter.service.js'
