---
id: tests
name: Test review rules
paths:
  - 'tests/**/*'
---

# Test Specific Guidelines

1. Magic Numbers / Hardcoded Literals: Do not suggest extracting hardcoded numbers or strings into separate constant files. Assertions, mocks, and fixtures should use inline literals to maximize test readability and isolation (DAMP over DRY).
