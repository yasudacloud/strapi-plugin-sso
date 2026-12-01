'use strict';
/* global describe, test, expect */
const config = require('../index').default

// The controllers fail closed when these keys are missing, but these defaults are what
// most installs actually run with, so changing them should be a deliberate decision.
describe('plugin config defaults', () => {
  test('OIDC requires a verified email by default', () => {
    expect(config.default.OIDC_REQUIRE_EMAIL_VERIFIED).toBe(true)
  })

  test('Azure AD refuses multi-tenant authorities by default', () => {
    expect(config.default.AZUREAD_ALLOW_MULTI_TENANT).toBe(false)
  })
})
