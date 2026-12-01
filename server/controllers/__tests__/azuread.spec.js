'use strict';
/* global describe, test, expect, jest, beforeEach, afterEach */

// The token and userinfo requests are stubbed, so each test controls exactly what
// Microsoft returns. pkce-challenge is ESM-only, which Jest does not load from
// node_modules, and the callback never uses it, so it is replaced with a stub.
// Spelling variants of the tenant ID ("Common", spaces) are covered in utils/__tests__.
jest.mock('../../utils/http.js', () => ({postForm: jest.fn(), getJson: jest.fn()}))
jest.mock('pkce-challenge', () => ({__esModule: true, default: jest.fn()}))

const {postForm, getJson} = require('../../utils/http.js')
const azuread = require('../azuread').default

const ADMIN = {id: 1, email: 'admin@example.com'}
const TENANT_GUID = '72f988bf-86f1-41af-91ab-2d7cd011db47'

const baseConfig = {
  AZUREAD_OAUTH_CLIENT_ID: 'client-id',
  AZUREAD_OAUTH_CLIENT_SECRET: 'client-secret',
  AZUREAD_OAUTH_REDIRECT_URI: 'http://localhost:1337/strapi-plugin-sso/azuread/callback',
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
    role: {azureAdRoles: jest.fn(async () => ({roles: []}))},
    whitelist: {checkWhitelistForEmail: jest.fn(async () => {})},
  }
  global.strapi = {
    config: {get: () => config},
    service: () => userService,
    plugin: () => ({service: (name) => pluginServices[name]}),
  }
  services = {userService, oauthService}
}

// Graph's /oidc/userinfo has no email verification claim, so the tenant setting is
// what decides whether the email can be trusted.
async function signIn(tenantConfig, userinfo = {sub: 'someone', email: ADMIN.email}) {
  installStrapi({...baseConfig, ...tenantConfig})
  postForm.mockResolvedValue({access_token: 'access-token'})
  getJson.mockResolvedValue(userinfo)
  const ctx = {
    query: {code: 'code', state: 'state'},
    session: {oidcState: 'state', codeVerifier: 'verifier'},
    request: {headers: {}},
    set: jest.fn(),
    send: jest.fn(),
  }
  await azuread.azureAdSignInCallback(ctx)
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

describe('azureAdSignInCallback', () => {
  describe('a multi-tenant authority is refused before any token exchange', () => {
    test.each([
      'common',
      'organizations',
      'consumers',
    ])('AZUREAD_TENANT_ID %p', async (tenantId) => {
      const ctx = await signIn({AZUREAD_TENANT_ID: tenantId})
      expect(postForm).not.toHaveBeenCalled()
      expect(getJson).not.toHaveBeenCalled()
      expectRejected(ctx, 'accepts users from any tenant')
    })
  })

  test.each([
    ['true', true],
    ['"true"', 'true'],
  ])('a multi-tenant authority signs in when AZUREAD_ALLOW_MULTI_TENANT is %s', async (_, value) => {
    const ctx = await signIn({AZUREAD_TENANT_ID: 'common', AZUREAD_ALLOW_MULTI_TENANT: value})
    expectSignedInAs(ctx, ADMIN)
  })

  test('AZUREAD_ALLOW_MULTI_TENANT false keeps a multi-tenant authority refused', async () => {
    const ctx = await signIn({AZUREAD_TENANT_ID: 'common', AZUREAD_ALLOW_MULTI_TENANT: false})
    expectRejected(ctx, 'accepts users from any tenant')
  })

  test.each([
    ['tenant GUID', TENANT_GUID],
    ['tenant domain', 'contoso.onmicrosoft.com'],
  ])('a single tenant (%s) signs in as the matching admin', async (_, tenantId) => {
    const ctx = await signIn({AZUREAD_TENANT_ID: tenantId})
    expectSignedInAs(ctx, ADMIN)
  })

  test('a single tenant with no matching admin creates a new user', async () => {
    const ctx = await signIn({AZUREAD_TENANT_ID: TENANT_GUID}, {sub: 'new', email: 'new@example.com'})
    expect(services.oauthService.createUser).toHaveBeenCalledTimes(1)
    expectSignedInAs(ctx, await services.oauthService.createUser.mock.results[0].value)
  })

  test('a response without an email is rejected', async () => {
    const ctx = await signIn({AZUREAD_TENANT_ID: TENANT_GUID}, {sub: 'someone'})
    expectRejected(ctx, 'Email address is not set')
  })
})
