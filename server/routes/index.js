export default [
  {
    method: 'GET',
    path: '/google',
    handler: 'google.googleSignIn',
    config: {
      auth: false,
    },
  },
  {
    method: 'GET',
    path: '/google/callback',
    handler: 'google.googleSignInCallback',
    config: {
      auth: false,
    },
  },
  {
    method: 'GET',
    path: '/cognito',
    handler: 'cognito.cognitoSignIn',
    config: {
      auth: false,
    },
  },
  {
    method: 'GET',
    path: '/cognito/callback',
    handler: 'cognito.cognitoSignInCallback',
    config: {
      auth: false,
    },
  },
  {
    method: 'GET',
    path: '/azuread',
    handler: 'azuread.azureAdSignIn',
    config: {
      auth: false,
    },
  },
  {
    method: 'GET',
    path: '/azuread/callback',
    handler: 'azuread.azureAdSignInCallback',
    config: {
      auth: false,
    },
  },
  {
    method: 'GET',
    path: '/sso-roles',
    handler: 'role.find',
    config: {
      policies: [
        {
          name: 'admin::hasPermissions',
          config: {
            actions: ['plugin::strapi-plugin-sso.read'],
          },
        },
      ],
    },
  },
  {
    method: 'PUT',
    path: '/sso-roles',
    handler: 'role.update',
    config: {
      policies: [
        {
          name: 'admin::hasPermissions',
          config: {
            actions: ['plugin::strapi-plugin-sso.update'],
          },
        },
      ],
    },
  },
  {
    method: 'GET',
    path: '/oidc',
    handler: 'oidc.oidcSignIn',
    config: {
      auth: false,
    },
  },
  {
    method: 'GET',
    path: '/oidc/callback',
    handler: 'oidc.oidcSignInCallback',
    config: {
      auth: false,
    },
  },
  {
    method: 'GET',
    path: '/whitelist',
    handler: 'whitelist.info',
    config: {
      policies: [
        {
          name: 'admin::hasPermissions',
          config: {
            actions: ['plugin::strapi-plugin-sso.read'],
          },
        },
      ],
    },
  },
  {
    method: 'POST',
    path: '/whitelist',
    handler: 'whitelist.register',
    config: {
      policies: [
        {
          name: 'admin::hasPermissions',
          config: {
            actions: ['plugin::strapi-plugin-sso.update'],
          },
        },
      ],
    },
  },
  {
    method: 'DELETE',
    path: '/whitelist/:id',
    handler: 'whitelist.removeEmail',
    config: {
      policies: [
        {
          name: 'admin::hasPermissions',
          config: {
            actions: ['plugin::strapi-plugin-sso.update'],
          },
        },
      ],
    },
  }
];
