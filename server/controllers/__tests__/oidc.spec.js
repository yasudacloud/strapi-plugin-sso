'use strict';
/* global describe, test, expect, jest, beforeEach, afterEach */

// The token and userinfo requests are stubbed, so each test controls exactly what the
// identity provider returns. pkce-challenge is ESM-only, which Jest does not load from
// node_modules, and the callback never uses it, so it is replaced with a stub.
// Unusual claim values (null, 1, "TRUE") are covered in utils/__tests__.
jest.mock('../../utils/http.js', () => ({postForm: jest.fn(), getJson: jest.fn()}))
jest.mock('pkce-challenge', () => ({__esModule: true, default: jest.fn()}))

const {postForm, getJson} = require('../../utils/http.js')
const oidc = require('../oidc').default

const ADMIN = {id: 1, email: 'admin@example.com'}

const baseConfig = {
  OIDC_CLIENT_ID: 'client-id',
  OIDC_CLIENT_SECRET: 'client-secret',
  OIDC_REDIRECT_URI: 'http://localhost:1337/strapi-plugin-sso/oidc/callback',
  OIDC_SCOPES: 'openid email profile',
  OIDC_TOKEN_ENDPOINT: 'https://idp.example.com/token',
  OIDC_USER_INFO_ENDPOINT: 'https://idp.example.com/userinfo',
  OIDC_AUTHORIZATION_ENDPOINT: 'https://idp.example.com/authorize',
  OIDC_GRANT_TYPE: 'authorization_code',
  OIDC_FAMILY_NAME_FIELD: 'family_name',
  OIDC_GIVEN_NAME_FIELD: 'given_name',
}

let services

function installStrapi(config) {
  const userService = {
    findOneByEmail: jest.fn(async (email) => (email === ADMIN.email ? ADMIN : null)),
  }
  const oauthService = {
    generateToken: jest.fn(async (user) => `token-for-${user.id}`),
    createUser: jest.fn(async (email) => ({id: 2, email})),
    triggerWebHook: jest.fn(async () => {}),
    triggerSignInSuccess: jest.fn(),
    localeFindByHeader: jest.fn(() => 'en'),
    renderSignUpSuccess: jest.fn(() => 'signed-in'),
    renderSignUpError: jest.fn((message) => `error: ${message}`),
  }
  const pluginServices = {
    oauth: oauthService,
    role: {oidcRoles: jest.fn(async () => ({roles: []}))},
    whitelist: {checkWhitelistForEmail: jest.fn(async () => {})},
  }
  global.strapi = {
    config: {get: () => config},
    service: () => userService,
    plugin: () => ({service: (name) => pluginServices[name]}),
  }
  services = {userService, oauthService}
}

async function signIn(userinfo, extraConfig = {}) {
  installStrapi({...baseConfig, ...extraConfig})
  postForm.mockResolvedValue({access_token: 'access-token'})
  getJson.mockResolvedValue(userinfo)
  const ctx = {
    query: {code: 'code', state: 'state'},
    session: {oidcState: 'state', codeVerifier: 'verifier'},
    request: {headers: {}},
    set: jest.fn(),
    send: jest.fn(),
  }
  await oidc.oidcSignInCallback(ctx)
  return ctx
}

function expectSignedInAs(ctx, user) {
  expect(services.oauthService.generateToken).toHaveBeenCalledTimes(1)
  expect(services.oauthService.generateToken.mock.calls[0][0]).toBe(user)
  expect(ctx.send).toHaveBeenCalledWith('signed-in')
}

function expectRejected(ctx, message) {
  expect(services.userService.findOneByEmail).not.toHaveBeenCalled()
  expect(services.oauthService.generateToken).not.toHaveBeenCalled()
  expect(services.oauthService.createUser).not.toHaveBeenCalled()
  expect(ctx.send).toHaveBeenCalledWith(expect.stringContaining(message))
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  console.error.mockRestore()
  delete global.strapi
})

describe('oidcSignInCallback', () => {
  describe('an unverified email does not sign in as the admin with that email', () => {
    test.each([
      ['missing', {}],
      ['false', {email_verified: false}],
      ['"false"', {email_verified: 'false'}],
    ])('email_verified %s', async (_, claim) => {
      const ctx = await signIn({sub: 'someone-else', email: ADMIN.email, ...claim})
      expectRejected(ctx, 'not been verified')
    })
  })

  test.each([
    ['true', true],
    ['"true"', 'true'],
  ])('a verified email (%s) signs in as the matching admin', async (_, value) => {
    const ctx = await signIn({sub: 'admin', email: ADMIN.email, email_verified: value})
    expectSignedInAs(ctx, ADMIN)
  })

  test('a verified email with no matching admin creates a new user', async () => {
    const ctx = await signIn({sub: 'new', email: 'new@example.com', email_verified: true})
    expect(services.oauthService.createUser).toHaveBeenCalledWith('new@example.com', undefined, undefined, 'en', [])
    expectSignedInAs(ctx, await services.oauthService.createUser.mock.results[0].value)
  })

  test('an unverified email with no matching admin does not create a user', async () => {
    const ctx = await signIn({sub: 'new', email: 'new@example.com', email_verified: false})
    expectRejected(ctx, 'not been verified')
  })

  test.each([
    ['true', true],
    ['"true"', 'true'],
  ])('setting OIDC_REQUIRE_EMAIL_VERIFIED to %s keeps the check on', async (_, value) => {
    const ctx = await signIn({sub: 'someone-else', email: ADMIN.email}, {OIDC_REQUIRE_EMAIL_VERIFIED: value})
    expectRejected(ctx, 'not been verified')
  })

  test.each([
    ['false', false],
    ['"false"', 'false'],
  ])('setting OIDC_REQUIRE_EMAIL_VERIFIED to %s turns the check off', async (_, value) => {
    const ctx = await signIn({sub: 'admin', email: ADMIN.email}, {OIDC_REQUIRE_EMAIL_VERIFIED: value})
    expectSignedInAs(ctx, ADMIN)
  })

  test('a response without an email is rejected even with the check turned off', async () => {
    const ctx = await signIn({sub: 'someone', email_verified: true}, {OIDC_REQUIRE_EMAIL_VERIFIED: false})
    expectRejected(ctx, 'not provided')
  })
})
