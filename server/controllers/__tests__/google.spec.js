'use strict';
/* global describe, test, expect, jest, beforeEach, afterEach */

// The token and userinfo requests are stubbed, so each test controls exactly what Google
// returns. pkce-challenge is ESM-only, which Jest does not load from node_modules, and
// the callback never uses it, so it is replaced with a stub.
jest.mock('../../utils/http.js', () => ({postForm: jest.fn(), getJson: jest.fn()}))
jest.mock('pkce-challenge', () => ({__esModule: true, default: jest.fn()}))

const {postForm, getJson} = require('../../utils/http.js')
const google = require('../google').default

const ADMIN = {id: 1, email: 'admin@example.com'}

const baseConfig = {
  GOOGLE_OAUTH_CLIENT_ID: 'client-id',
  GOOGLE_OAUTH_CLIENT_SECRET: 'client-secret',
  GOOGLE_OAUTH_REDIRECT_URI: 'http://localhost:1337/strapi-plugin-sso/google/callback',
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
    addGmailAlias: jest.fn((email) => email),
    renderSignUpSuccess: jest.fn(() => 'signed-in'),
    renderSignUpError: jest.fn((message) => `error: ${message}`),
  }
  const pluginServices = {
    oauth: oauthService,
    role: {googleRoles: jest.fn(async () => ({roles: []}))},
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
  await google.googleSignInCallback(ctx)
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

describe('googleSignInCallback', () => {
  describe('an unverified email does not sign in as the admin with that email', () => {
    test.each([
      ['verified_email false', {verified_email: false}],
      ['verified_email "false"', {verified_email: 'false'}],
      ['no verification field', {}],
      ['email_verified false', {email_verified: false}],
    ])('%s', async (_, claim) => {
      const ctx = await signIn({id: 'someone-else', email: ADMIN.email, ...claim})
      expectRejected(ctx, 'not been verified by Google')
    })
  })

  test.each([
    ['verified_email true (v1 userinfo)', {verified_email: true}],
    ['email_verified true (OIDC userinfo)', {email_verified: true}],
  ])('%s signs in as the matching admin', async (_, claim) => {
    const ctx = await signIn({id: 'admin', email: ADMIN.email, ...claim})
    expectSignedInAs(ctx, ADMIN)
  })

  test('a verified email with no matching admin creates a new user', async () => {
    const ctx = await signIn({id: 'new', email: 'new@example.com', verified_email: true})
    expect(services.oauthService.createUser).toHaveBeenCalledTimes(1)
    expectSignedInAs(ctx, await services.oauthService.createUser.mock.results[0].value)
  })

  test('a response without an email is rejected', async () => {
    const ctx = await signIn({id: 'someone', verified_email: true})
    expectRejected(ctx, 'not provided by Google')
  })
})
