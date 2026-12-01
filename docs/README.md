### strapi-plugin-ssoについて

strapi-plugin-ssoはGoogleアカウント、AWS Cognitoユーザープール、Azure AD、OIDCプロバイダなどを利用し、シングルサインオンによってStrapiの管理画面にログインすることができます。

このプラグインはシングルサインオンを使用したいが、ゴールドプランに加入するのが困難な組織、あるいは個人に向けて開発されました。

プラグインの利用にあたり幾つかの注意事項もあるので下記の資料をご一読下さい。

[Googleアカウントのシングルサインオン セットアップ](ja/google/setup.md)

[Googleアカウントのシングルサインオン 動作仕様](ja/google/admin.md)

[Cognitoアカウントのシングルサインオン セットアップ](ja/cognito/setup.md)

[Cognitoアカウントのシングルサインオン 動作仕様](ja/cognito/admin.md)

[Azure AD のシングルサインオン セットアップ](ja/azuread/setup.md)

[OIDC プロバイダのシングルサインオン セットアップ](ja/oidc/setup.md)

[ホワイトリスト](whitelist.md)

### セキュリティに関する注意（OIDC・Azure AD）

管理ユーザーの照合にはメールアドレスを使用します。**OIDC を利用する場合**は、プロバイダが `email_verified` を返すこと（または設定で明示的に例外を認めること）を確認して下さい。詳細は [OIDC のセットアップ](ja/oidc/setup.md) を参照して下さい。

**Azure AD を利用する場合**は、`AZUREAD_TENANT_ID` に自組織のテナント ID を指定することを推奨します。`common` などのマルチテナント用の値については [Azure AD のセットアップ](ja/azuread/setup.md) を参照して下さい。

Google・Cognito についても、初回ログイン時はプロバイダ側で検証済みのメールアドレスのみ受け付けるようになっています（Cognito は従来どおりです）。

プラグインは一人のソフトウェアエンジニアがメンテナンスしています。