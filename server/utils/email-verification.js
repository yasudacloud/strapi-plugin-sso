/**
 * Checks that decide whether an identity provider's email can be trusted
 * to select an existing Strapi admin account.
 *
 * The sign-in callbacks look up the admin user by email. If the provider
 * did not verify that the user owns the address, anyone who can set that
 * email at the provider would be signed in as the matching admin.
 */

const AZUREAD_MULTI_TENANT_AUTHORITIES = ['common', 'organizations', 'consumers']

const isTrue = (value) => value === true || value === 'true'

const isExplicitlyDisabled = (value) => value === false || value === 'false'

/**
 * Generic OIDC: require the standard `email_verified` claim.
 * A missing claim is treated as unverified. Operators whose provider never
 * sends the claim can opt out with OIDC_REQUIRE_EMAIL_VERIFIED: false.
 */
const assertOidcEmailVerified = (userResponse, config) => {
  if (!userResponse || !userResponse.email) {
    throw new Error('Email address is not provided by the identity provider.')
  }
  if (isExplicitlyDisabled(config['OIDC_REQUIRE_EMAIL_VERIFIED'])) {
    return
  }
  if (!isTrue(userResponse.email_verified)) {
    throw new Error('Your email address has not been verified by the identity provider.')
  }
}

/**
 * Google: the v1 userinfo endpoint returns `verified_email`,
 * the OIDC userinfo endpoint returns `email_verified`. Accept either.
 */
const assertGoogleEmailVerified = (userResponse) => {
  if (!userResponse || !userResponse.email) {
    throw new Error('Email address is not provided by Google.')
  }
  if (!isTrue(userResponse.verified_email) && !isTrue(userResponse.email_verified)) {
    throw new Error('Your email address has not been verified by Google.')
  }
}

/**
 * Azure AD: Microsoft Graph userinfo has no email verification claim, and in a
 * multi-tenant setup the admin of any other tenant can set a user's email to
 * any value. Only a single, specific tenant is accepted unless the operator
 * explicitly opts in with AZUREAD_ALLOW_MULTI_TENANT: true.
 */
const assertAzureAdSingleTenant = (config) => {
  const tenantId = String(config['AZUREAD_TENANT_ID'] || '').trim().toLowerCase()
  if (AZUREAD_MULTI_TENANT_AUTHORITIES.includes(tenantId) && !isTrue(config['AZUREAD_ALLOW_MULTI_TENANT'])) {
    throw new Error(
      `AZUREAD_TENANT_ID "${tenantId}" accepts users from any tenant, whose email addresses cannot be trusted. ` +
      'Set AZUREAD_TENANT_ID to your tenant ID, or set AZUREAD_ALLOW_MULTI_TENANT to true to accept this risk.'
    )
  }
}

export {
  assertOidcEmailVerified,
  assertGoogleEmailVerified,
  assertAzureAdSingleTenant,
}
