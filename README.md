# oauth-demo · XYZ 演示站

「统一账号」(auth.w60.net) 的第三方接入演示站，部署在 Cloudflare Workers：https://demo.apigogogo.xyz

- 落地页只有一个「使用统一账号登录」按钮，走标准 OAuth2 授权码流程
- 登录成功后展示从 /userinfo 拿到的头像、昵称、账号、邮箱
- 无数据库，会话是 HMAC 签名的 Cookie；CLIENT_SECRET / SESSION_SECRET 走 Worker 密钥，不在代码里
