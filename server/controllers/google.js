import {Buffer} from 'buffer';
import { getJson, postForm } from '../utils/http.js';
import { assertGoogleEmailVerified } from '../utils/email-verification.js';
import {randomUUID, getRandomValues} from 'node:crypto';
import pkceChallenge from "pkce-challenge";

const configValidation = () => {
  const config = strapi.config.get('plugin::strapi-plugin-sso')
  if (config['GOOGLE_OAUTH_CLIENT_ID'] && config['GOOGLE_OAUTH_CLIENT_SECRET']) {
    return config
  }
  throw new Error('GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET are required')
}

/**
 * Common constants
 */
const OAUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/auth'
const OAUTH_TOKEN_ENDPOINT = 'https://accounts.google.com/o/oauth2/token'
const OAUTH_USER_INFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v1/userinfo'
const OAUTH_GRANT_TYPE = 'authorization_code'
const OAUTH_RESPONSE_TYPE = 'code'
const OAUTH_SCOPE = 'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile'

/**
 * Redirect to Google
 * @param ctx
 * @return {Promise<*>}
 */
async function googleSignIn(ctx) {
  const config = configValidation()

  // Generate code verifier and code challenge
  const { code_verifier: codeVerifier, code_challenge: codeChallenge } =
    await pkceChallenge();

  // Store the code verifier in the session
  ctx.session.codeVerifier = codeVerifier;

  const state = getRandomValues(Buffer.alloc(32)).toString('base64url');
  ctx.session.oidcState = state;

  const params = new URLSearchParams();
  params.append('client_id', config['GOOGLE_OAUTH_CLIENT_ID']);
  params.append('redirect_uri', config['GOOGLE_OAUTH_REDIRECT_URI']);
  params.append('scope', OAUTH_SCOPE);
  params.append('response_type', OAUTH_RESPONSE_TYPE);
  params.append('code_challenge', codeChallenge);
  params.append('code_challenge_method', 'S256');
  params.append('state', state);
  const url = `${OAUTH_ENDPOINT}?${params.toString()}`;
  ctx.set('Location', url);
  return ctx.send({}, 302);
}

/**
 * Verify the token and if there is no account, create one and then log in
 * @param ctx
 * @return {Promise<*>}
 */
async function googleSignInCallback(ctx) {
  const config = configValidation()

  const userService = strapi.service('admin::user')
  const oauthService = strapi.plugin('strapi-plugin-sso').service('oauth')
  const roleService = strapi.plugin('strapi-plugin-sso').service('role')
  const whitelistService = strapi.plugin('strapi-plugin-sso').service('whitelist')

  if (!ctx.query.code) {
    return ctx.send(oauthService.renderSignUpError(`code Not Found`))
  }
  if (!ctx.query.state || ctx.query.state !== ctx.session.oidcState) {
    return ctx.send(oauthService.renderSignUpError(`Invalid state`))
  }

  const params = new URLSearchParams();
  params.append('code', ctx.query.code);
  params.append('client_id', config['GOOGLE_OAUTH_CLIENT_ID']);
  params.append('client_secret', config['GOOGLE_OAUTH_CLIENT_SECRET']);
  params.append('redirect_uri', config['GOOGLE_OAUTH_REDIRECT_URI']);
  params.append('grant_type', OAUTH_GRANT_TYPE);

  // Include the code verifier from the session
  params.append("code_verifier", ctx.session.codeVerifier);

  try {
    const response = await postForm(OAUTH_TOKEN_ENDPOINT, params)
    const userInfoEndpoint = `${OAUTH_USER_INFO_ENDPOINT}?access_token=${response.access_token}`
    const userResponse = await getJson(userInfoEndpoint)

    // Only trust an email Google has verified before using it to select an admin account
    assertGoogleEmailVerified(userResponse)

    // for GSuite
    if (config['GOOGLE_GSUITE_HD']) {
      if (userResponse.hd !== config['GOOGLE_GSUITE_HD']) {
        throw new Error('Unauthorized email address')
      }
    }

    const email = config['GOOGLE_ALIAS'] ? oauthService.addGmailAlias(userResponse.email, config['GOOGLE_ALIAS']) : userResponse.email

    // whitelist check
    await whitelistService.checkWhitelistForEmail(email)

    const dbUser = await userService.findOneByEmail(email)
    let activateUser;
    let jwtToken;

    if (dbUser) {
      // Already registered
      activateUser = dbUser;
      jwtToken = await oauthService.generateToken(dbUser, ctx)
    } else {
      // Register a new account
      const googleRoles = await roleService.googleRoles()
      const roles = googleRoles && googleRoles['roles'] ? googleRoles['roles'].map(role => ({
        id: role
      })) : []

      const defaultLocale = oauthService.localeFindByHeader(ctx.request.headers)
      activateUser = await oauthService.createUser(
        email,
        userResponse.family_name,
        userResponse.given_name,
        defaultLocale,
        roles
      )
      jwtToken = await oauthService.generateToken(activateUser, ctx)

      // Trigger webhook
      await oauthService.triggerWebHook(activateUser)
    }
    // Login Event Call
    oauthService.triggerSignInSuccess(activateUser)

    // Client-side authentication persistence and redirection
    const nonce = randomUUID()
    const html = oauthService.renderSignUpSuccess(jwtToken, activateUser, nonce)
    ctx.set('Content-Security-Policy', `script-src 'nonce-${nonce}'`)
    ctx.send(html);
  } catch (e) {
    console.error(e)
    ctx.send(oauthService.renderSignUpError(e.message))
  }
}

export default {
  googleSignIn,
  googleSignInCallback
}
