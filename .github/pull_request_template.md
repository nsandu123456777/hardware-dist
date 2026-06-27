## Summary
<!-- Brief description of what this PR does -->

## Type of Change
- [ ] Bug fix (non-breaking change fixing an issue)
- [ ] New feature (non-breaking change adding functionality)
- [ ] Breaking change (fix or feature causing existing functionality to change)
- [ ] Refactoring (no functional changes)
- [ ] Documentation update

## Checklist

### Code Quality
- [ ] My code follows the project's style guidelines (ran `npm run format && npm run lint:fix`)
- [ ] I have performed a self-review of my code
- [ ] I have commented my code in hard-to-understand areas
- [ ] My changes generate no new warnings

### Testing
- [ ] I have added tests that prove my fix/feature works
- [ ] New and existing unit tests pass locally (`npm run test`)
- [ ] I have checked the test coverage impact

### Security (if applicable)
- [ ] I have checked for security implications (OWASP Top 10)
- [ ] Input validation is implemented (Zod schemas)
- [ ] Tenant isolation is maintained in queries
- [ ] No sensitive data is logged or exposed

### Database (if applicable)
- [ ] Migration files are included
- [ ] Rollback script (`down.sql`) is provided
- [ ] Indexes are added for new query patterns
- [ ] Data migration is backwards compatible

### Documentation
- [ ] I have updated relevant documentation
- [ ] API changes are reflected in OpenAPI/Swagger
- [ ] Breaking changes are clearly documented

## Testing Instructions
<!-- How can reviewers test this change? -->

1.
2.
3.

## Screenshots (if applicable)
<!-- Add screenshots for UI changes -->

## Related Issues
<!-- Link to related issues: Fixes #123, Relates to #456 -->

---
<details>
<summary>Reviewer Guidelines</summary>

### What to Check
- [ ] Code correctness and edge cases
- [ ] Test coverage and quality
- [ ] Security considerations
- [ ] Performance implications
- [ ] Adherence to project patterns

### Approval Criteria
- All CI checks must pass
- At least one approval from code owner
- No unresolved conversations
</details>
