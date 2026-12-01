## OIDCプロバイダを使ったシングルサインオンについて

### 前提
まずREADME.mdの手順に従い、Strapiに本プラグインを導入してください。

OIDCプロバイダごとに必要な設定は異なります。以下はローカル環境を想定した一般的な手順です。

## 1. OIDCプロバイダの設定

利用するプロバイダの管理画面で、クライアントID・シークレット、コールバックURL、userinfoエンドポイントなどを用意してください。

## 2. プラグインの設定

| キー | 必須 | デフォルト値 |
| --- | -- | ---- |
| OIDC_REDIRECT_URI | - | http://localhost:1337/strapi-plugin-sso/oidc/callback |
| OIDC_CLIENT_ID | ○ | - |
| OIDC_CLIENT_SECRET | ○ | - |
| OIDC_SCOPES | - | openid profile email |
| OIDC_AUTHORIZATION_ENDPOINT | ○ | - |
| OIDC_TOKEN_ENDPOINT | ○ | - |
| OIDC_USER_INFO_ENDPOINT | ○ | - |
| OIDC_USER_INFO_ENDPOINT_WITH_AUTH_HEADER | - | false |
| OIDC_GRANT_TYPE | - | authorization_code |
| OIDC_FAMILY_NAME_FIELD | - | family_name |
| OIDC_GIVEN_NAME_FIELD | - | given_name |
| OIDC_REQUIRE_EMAIL_VERIFIED | - | true |

### config/plugins.jsの編集

プロジェクトルートの`config/plugins.js`に下記を追記します。（当該ファイルが無ければ作成して下さい）

```javascript
module.exports = ({env}) => ({
  'strapi-plugin-sso': {
    enabled: true,
    config: {
      // OpenID Connect
      OIDC_REDIRECT_URI: 'http://localhost:1337/strapi-plugin-sso/oidc/callback',
      OIDC_CLIENT_ID: 'OIDCプロバイダのクライアント ID',
      OIDC_CLIENT_SECRET: 'OIDCプロバイダのクライアントシークレット',

      OIDC_SCOPES: 'openid profile email',
      OIDC_AUTHORIZATION_ENDPOINT: '認可エンドポイントの URL',
      OIDC_TOKEN_ENDPOINT: 'トークンエンドポイントの URL',
      OIDC_USER_INFO_ENDPOINT: 'UserInfo エンドポイントの URL',
      OIDC_USER_INFO_ENDPOINT_WITH_AUTH_HEADER: false,
      OIDC_GRANT_TYPE: 'authorization_code',
      OIDC_FAMILY_NAME_FIELD: 'family_name',
      OIDC_GIVEN_NAME_FIELD: 'given_name',
      // プロバイダが email_verified: true を返すまでログインを拒否する（推奨）
      OIDC_REQUIRE_EMAIL_VERIFIED: true,
    }
  }
})
```

### メールアドレスの検証について

本プラグインは、プロバイダが返した`email`と同じメールアドレスを持つStrapi管理ユーザーとしてログインします。プロバイダ側でそのメールの所有者が確認されていない場合、既存の管理アカウントに乗っ取られる恐れがあります。

そのためデフォルトでは、userinfoに`email_verified`が`true`（または`"true"`）で含まれることを要求します。クレームが無い場合も未検証とみなします。

`OIDC_REQUIRE_EMAIL_VERIFIED: false`にするのは、プロバイダが`email_verified`を返さない**かつ**、各アカウントのメールが必ず本人のものであることを保証できる場合に限ってください（例: ユーザーが自分でメールを変更できない単一テナントの社内IdP）。

## 3. OIDCアカウントでログインする

```
http://localhost:1337/strapi-plugin-sso/oidc
```

Webブラウザで上記にアクセスし、OIDCプロバイダの認証画面が表示されたあと管理画面にログインできれば完了です。

※初回導入時は`strapi build`のあと`strapi develop`を実行して下さい。