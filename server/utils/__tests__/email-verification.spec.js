'use strict';
/* global describe, test, expect */
const {
  assertOidcEmailVerified,
  assertGoogleEmailVerified,
  assertAzureAdSingleTenant,
} = require('../email-verification');

const email = 'user@example.com';

describe('assertOidcEmailVerified', () => {
  describe('rejects a claim that is not exactly true or "true"', () => {
    test.each([
      ['missing', {email}],
      ['false', {email, email_verified: false}],
      ['"false"', {email, email_verified: 'false'}],
      ['null', {email, email_verified: null}],
      ['1', {email, email_verified: 1}],
      ['"TRUE"', {email, email_verified: 'TRUE'}],
      ['"yes"', {email, email_verified: 'yes'}],
    ])('email_verified %s', (_, userResponse) => {
      expect(() => assertOidcEmailVerified(userResponse, {})).toThrow('not been verified')
    })
  })

  test.each([
    ['true', true],
    ['"true"', 'true'],
  ])('accepts email_verified %s', (_, value) => {
    expect(() => assertOidcEmailVerified({email, email_verified: value}, {})).not.toThrow()
  })

  test.each([
    ['not set', {}],
    ['undefined', {OIDC_REQUIRE_EMAIL_VERIFIED: undefined}],
    ['true', {OIDC_REQUIRE_EMAIL_VERIFIED: true}],
    ['"true"', {OIDC_REQUIRE_EMAIL_VERIFIED: 'true'}],
  ])('enforces the check when OIDC_REQUIRE_EMAIL_VERIFIED is %s', (_, config) => {
    expect(() => assertOidcEmailVerified({email}, config)).toThrow('not been verified')
  })

  test.each([
    ['false', false],
    ['"false"', 'false'],
  ])('skips the check when OIDC_REQUIRE_EMAIL_VERIFIED is %s', (_, value) => {
    expect(() => assertOidcEmailVerified({email}, {OIDC_REQUIRE_EMAIL_VERIFIED: value})).not.toThrow()
  })

  // Only false and "false" turn the check off. Anything else, such as an empty or
  // mistyped environment variable, leaves it on.
  test.each([
    ['"FALSE"', 'FALSE'],
    ['0', 0],
    ['"0"', '0'],
    ['""', ''],
    ['null', null],
    ['"no"', 'no'],
  ])('keeps the check on when OIDC_REQUIRE_EMAIL_VERIFIED is %s', (_, value) => {
    expect(() => assertOidcEmailVerified({email}, {OIDC_REQUIRE_EMAIL_VERIFIED: value})).toThrow('not been verified')
  })

  test('still requires an email when the check is turned off', () => {
    expect(() => assertOidcEmailVerified({}, {OIDC_REQUIRE_EMAIL_VERIFIED: false})).toThrow('not provided')
    expect(() => assertOidcEmailVerified(undefined, {OIDC_REQUIRE_EMAIL_VERIFIED: false})).toThrow('not provided')
  })
})

describe('assertGoogleEmailVerified', () => {
  test.each([
    ['verified_email false', {email, verified_email: false}],
    ['verified_email "false"', {email, verified_email: 'false'}],
    ['no verification field', {email}],
    ['email_verified false', {email, email_verified: false}],
  ])('rejects %s', (_, userResponse) => {
    expect(() => assertGoogleEmailVerified(userResponse)).toThrow('not been verified by Google')
  })

  test.each([
    ['verified_email true (v1 userinfo)', {email, verified_email: true}],
    ['email_verified true (OIDC userinfo)', {email, email_verified: true}],
    ['verified_email "true"', {email, verified_email: 'true'}],
  ])('accepts %s', (_, userResponse) => {
    expect(() => assertGoogleEmailVerified(userResponse)).not.toThrow()
  })

  test('rejects a response with no email', () => {
    expect(() => assertGoogleEmailVerified({verified_email: true})).toThrow('not provided by Google')
  })
})

describe('assertAzureAdSingleTenant', () => {
  test.each([
    'common',
    'organizations',
    'consumers',
    'Common',
    ' Organizations ',
  ])('rejects the multi-tenant authority %p', (tenantId) => {
    expect(() => assertAzureAdSingleTenant({AZUREAD_TENANT_ID: tenantId})).toThrow('accepts users from any tenant')
  })

  test.each([
    ['true', true],
    ['"true"', 'true'],
  ])('allows a multi-tenant authority when AZUREAD_ALLOW_MULTI_TENANT is %s', (_, value) => {
    expect(() => assertAzureAdSingleTenant({AZUREAD_TENANT_ID: 'common', AZUREAD_ALLOW_MULTI_TENANT: value})).not.toThrow()
  })

  test.each([
    ['false', false],
    ['"TRUE"', 'TRUE'],
    ['"yes"', 'yes'],
    ['1', 1],
  ])('does not treat AZUREAD_ALLOW_MULTI_TENANT %s as an opt-in', (_, value) => {
    expect(() => assertAzureAdSingleTenant({AZUREAD_TENANT_ID: 'common', AZUREAD_ALLOW_MULTI_TENANT: value})).toThrow()
  })

  test.each([
    '72f988bf-86f1-41af-91ab-2d7cd011db47',
    'contoso.onmicrosoft.com',
  ])('accepts the single tenant %p', (tenantId) => {
    expect(() => assertAzureAdSingleTenant({AZUREAD_TENANT_ID: tenantId})).not.toThrow()
  })
})
