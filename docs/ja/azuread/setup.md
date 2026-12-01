## Azure AD を使ったシングルサインオンについて

本ドキュメントは、Azure AD（Microsoft Entra ID）をSSOプロバイダとして連携する手順を説明します。流れは [Google のセットアップ](../google/setup.md) と似ています。

### 前提
まずREADME.mdの手順に従い、Strapiに本プラグインを導入してください。

## セットアップ

1. Azureポータルでアプリケーションを登録し、Azure AD連携用に設定します。
2. OAuth2のクライアント ID とクライアントシークレットを作成します。
3. 必要な設定値を`config/plugins.js`に記述します。

## 設定値の一覧

| キー | 必須 | デフォルト値 |
| --------------------------- | -------- | -------------------------------------------------------- |
| AZUREAD_OAUTH_CLIENT_ID | ○ | - |
| AZUREAD_OAUTH_CLIENT_SECRET | ○ | - |
| AZUREAD_TENANT_ID | ○ | - |
| AZUREAD_OAUTH_REDIRECT_URI | - | http://localhost:1337/strapi-plugin-sso/azuread/callback |
| AZUREAD_SCOPE | - | user.read |
| AZUREAD_ALLOW_MULTI_TENANT | - | false |

### config/plugins.js の編集

プロジェクトルートの`config/plugins.js`に下記を追記します。（当該ファイルが無ければ作成して下さい）

```javascript
module.exports = ({env}) => ({
  'strapi-plugin-sso': {
    enabled: true,
    config: {
      AZUREAD_OAUTH_CLIENT_ID: 'Azure AD のアプリケーション (クライアント) ID',
      AZUREAD_OAUTH_CLIENT_SECRET: 'Azure AD のクライアントシークレット',
      AZUREAD_TENANT_ID: 'Azure AD のテナント ID（ディレクトリ ID）',
      AZUREAD_OAUTH_REDIRECT_URI: 'http://localhost:1337/strapi-plugin-sso/azuread/callback',
      AZUREAD_SCOPE: 'user.read',
      // false のままが推奨（下記「テナント ID について」を参照）
      AZUREAD_ALLOW_MULTI_TENANT: false,
    }
  }
})
```

各項目の意味は次のとおりです。

1. `AZUREAD_OAUTH_CLIENT_ID`: Azure ADで作成したアプリケーション(クライアント)ID
2. `AZUREAD_OAUTH_CLIENT_SECRET`: Azure ADで作成したクライアントシークレット
3. `AZUREAD_TENANT_ID`: Azure ADのテナントID（ディレクトリIDのGUIDなど）。**自組織のテナントを指定することを推奨します。**
4. `AZUREAD_OAUTH_REDIRECT_URI`: 認証後にAzure ADがリダイレクトするURL。未設定時は上記デフォルトURLです。
5. `AZUREAD_SCOPE`: 要求するスコープ。デフォルトは`user.read`です。詳細は[Microsoft Graph の権限リファレンス](https://learn.microsoft.com/ja-jp/graph/permissions-reference)を参照して下さい。
6. `AZUREAD_ALLOW_MULTI_TENANT`: デフォルトは`false`です。`AZUREAD_TENANT_ID`に`common`・`organizations`・`consumers`を指定した場合、他テナントのユーザーまで受け入れる設定になるため、プラグインはデフォルトでログインを拒否します。リスクを理解したうえでマルチテナントを許可する場合のみ`true`にして下さい。

### テナントIDについて

本プラグインは、Microsoft Graphのuserinfoから返るメールアドレスで既存の管理ユーザーと突き合わせてログインします。Graphのuserinfoにはメール検証用のクレームがありません。

そのため**`AZUREAD_TENANT_ID`には、自組織のテナントID（GUID）を指定する運用を推奨**します。ログインURLもそのテナントに限定されます。

一方、`common`・`organizations`・`consumers`はMicrosoftが用意するマルチテナント用の値です。これらを指定すると任意のテナントのユーザーがログインでき、他テナントの管理者がユーザーのメールを任意に設定できた場合、メール一致によって既存のStrapi管理ユーザーとしてログインされる恐れがあります。デフォルトではこの設定を拒否します。

通常のシングルテナント構成（READMEどおりテナントIDをGUIDで指定）であれば、追加の設定変更は不要なことが多いです。

## ログインの確認

```
http://localhost:1337/strapi-plugin-sso/azuread
```

Web ブラウザで上記にアクセスし、Azure ADで認証したあと管理画面にログインできれば完了です。

※初回導入時は`strapi build`のあと`strapi develop`を実行して下さい。