// XYZ 演示站：第三方应用接入「统一账号」(auth.w60.net) 的演示
// 流程：/login -> auth /authorize（未可信应用会弹授权确认页）-> /callback 换令牌 -> /userinfo -> 成功页
const enc = new TextEncoder();
const dec = new TextDecoder();
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function b64url(bytes) {
  let s = btoa(String.fromCharCode(...new Uint8Array(bytes)));
  return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  return Uint8Array.from(atob(str), c => c.charCodeAt(0));
}
async function hmacHex(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function randHex(n) {
  return [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
}
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function cookies(request) {
  const out = {};
  const h = request.headers.get('Cookie') || '';
  for (const part of h.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
async function makeSession(env, info) {
  const payload = b64url(enc.encode(JSON.stringify({ info, exp: Date.now() + 2 * 3600 * 1000 })));
  const sig = await hmacHex(env.SESSION_SECRET, 'sess:' + payload);
  return payload + '.' + sig;
}
async function readSession(env, request) {
  const v = cookies(request)['sessxyz'] || '';
  const parts = v.split('.');
  if (parts.length !== 2) return null;
  const sig = await hmacHex(env.SESSION_SECRET, 'sess:' + parts[0]);
  if (sig !== parts[1]) return null;
  try {
    const data = JSON.parse(dec.decode(b64urlDecode(parts[0])));
    if (!data.exp || data.exp < Date.now()) return null;
    return data.info;
  } catch { return null; }
}

const CSS = [
  ':root{ --gold:#d4af37; --gold-bright:#f5d76e; --line:rgba(212,175,55,.4); --txt:#f3e9c8; --mut:#b8a86e; }',
  '*{ box-sizing:border-box; }',
  'html,body{ overflow-x:hidden; overflow-x:clip; }',
  'body{ margin:0; background:#0d0a05; color:var(--txt); font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif; }',
  '.wrap{ max-width:520px; margin:0 auto; padding:26px 16px 40px; min-height:100vh; min-height:100dvh; display:flex; flex-direction:column; }',
  '.brand{ text-align:center; font-size:26px; letter-spacing:4px; color:var(--gold-bright); margin:26px 0 4px; }',
  '.sub{ text-align:center; color:var(--mut); font-size:12px; letter-spacing:2px; margin-bottom:22px; }',
  '.card{ background:rgba(212,175,55,.06); border:1px solid var(--line); border-radius:14px; padding:22px 18px; }',
  '.center{ text-align:center; }',
  '.btn{ display:inline-block; background:linear-gradient(135deg,#a07d1e,#d4af37); color:#241a02; border:none; border-radius:10px; padding:12px 26px; font-size:15px; font-weight:700; letter-spacing:1px; cursor:pointer; text-decoration:none; }',
  '.btn.ghost{ background:#241b08; color:var(--gold-bright); border:1px solid var(--line); font-weight:400; }',
  '.hint{ color:var(--mut); font-size:13px; line-height:1.7; }',
  '.ava{ width:88px; height:88px; border-radius:50%; object-fit:cover; border:2px solid var(--gold); }',
  '.avaTxt{ width:88px; height:88px; border-radius:50%; border:2px solid var(--gold); display:inline-flex; align-items:center; justify-content:center; font-size:36px; color:var(--gold-bright); background:rgba(212,175,55,.12); }',
  '.row{ display:flex; justify-content:space-between; gap:12px; padding:10px 2px; border-bottom:1px solid rgba(212,175,55,.15); font-size:14px; }',
  '.row b{ color:var(--gold-bright); font-weight:600; text-align:right; word-break:break-all; }',
  '.ok{ font-size:20px; letter-spacing:2px; color:var(--gold-bright); }',
  '.foot{ margin-top:auto; padding-top:26px; text-align:center; color:var(--mut); font-size:12px; line-height:1.8; }',
].join('\n');

function page(title, body) {
  return '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">\n' +
    '<title>' + esc(title) + ' · XYZ 演示站</title>\n<style>' + CSS + '</style>\n</head>\n<body>\n<div class="wrap">' + body +
    '<div class="foot">本站仅供个人学习交流，非商业用途。<br>管理：qeaf@163.com | 请遵守当地法律法规</div>' +
    '</div>\n</body>\n</html>';
}
function html(body, status) {
  return new Response(body, { status: status || 200, headers: { 'Content-Type': 'text/html;charset=UTF-8', 'Cache-Control': 'no-cache, must-revalidate' } });
}
function redirect(loc, extraHeaders) {
  const h = { Location: loc };
  if (extraHeaders) Object.assign(h, extraHeaders);
  return new Response(null, { status: 302, headers: h });
}

function landingPage(err) {
  const body =
    '<div class="brand">XYZ 演示站</div><div class="sub">THIRD-PARTY LOGIN DEMO</div>' +
    '<div class="card center">' +
    '<p class="hint">这是一个演示用的第三方小站，它自己没有账号系统，<br>用「统一账号」授权登录。登录成功后，它会读到你授权给它的头像、昵称和邮箱，并显示在成功页上。</p>' +
    (err ? '<p class="hint" style="color:#e08a8a">' + esc(err) + '</p>' : '') +
    '<p style="margin-top:18px"><a class="btn" href="/login">使用统一账号登录</a></p>' +
    '<p class="hint">没登录是看不到成功页的。</p>' +
    '</div>';
  return page('登录', body);
}
function successPage(info) {
  const nick = info.nickname || '';
  const ava = info.avatar
    ? '<img class="ava" src="' + esc(info.avatar) + '" alt="">'
    : '<span class="avaTxt">' + esc((nick || info.username || '?').slice(0, 1)) + '</span>';
  const body =
    '<div class="brand">XYZ 演示站</div><div class="sub">THIRD-PARTY LOGIN DEMO</div>' +
    '<div class="card">' +
    '<div class="center"><div class="ok">登录成功</div>' +
    '<div style="margin:16px 0 6px">' + ava + '</div>' +
    '<p class="hint">下面是这个第三方小站通过授权从「统一账号」读到的你的资料：</p></div>' +
    '<div class="row"><span>昵称</span><b>' + esc(nick || '（没填）') + '</b></div>' +
    '<div class="row"><span>账号</span><b>' + esc(info.username || '') + '</b></div>' +
    '<div class="row"><span>邮箱</span><b>' + esc(info.email || '（没读到）') + '</b></div>' +
    '<div class="row"><span>用户编号</span><b>' + esc(info.sub || '') + '</b></div>' +
    '<div class="center" style="margin-top:18px"><a class="btn ghost" href="/logout">退出登录</a></div>' +
    '</div>';
  return page('登录成功', body);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    const authBase = env.AUTH_BASE || 'https://auth.w60.net';
    const redirectUri = url.origin + '/callback';
    if (p === '/login') {
      const state = randHex(12);
      const target = authBase + '/authorize?response_type=code&client_id=' + encodeURIComponent(env.CLIENT_ID) +
        '&redirect_uri=' + encodeURIComponent(redirectUri) + '&state=' + state;
      return redirect(target, { 'Set-Cookie': 'xyzstate=' + state + '; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax' });
    }
    if (p === '/callback') {
      const code = url.searchParams.get('code') || '';
      const state = url.searchParams.get('state') || '';
      const saved = cookies(request)['xyzstate'] || '';
      if (!code) return html(landingPage('授权没完成（' + (url.searchParams.get('error') || '没有拿到登录码') + '），请重新登录。'));
      if (!state || state !== saved) return html(landingPage('登录状态对不上，请重新登录。'));
      const form = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri, client_id: env.CLIENT_ID, client_secret: env.CLIENT_SECRET });
      const tr = await fetch(authBase + '/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
        body: form.toString(),
      });
      const td = await tr.json().catch(() => ({}));
      if (!td.access_token) return html(landingPage('换令牌失败：' + (td.error || tr.status)));
      const ur = await fetch(authBase + '/userinfo', { headers: { Authorization: 'Bearer ' + td.access_token, 'User-Agent': UA } });
      const info = await ur.json().catch(() => ({}));
      if (!info.username) return html(landingPage('读取用户信息失败。'));
      const sess = await makeSession(env, info);
      return redirect('/', { 'Set-Cookie': 'sessxyz=' + sess + '; Path=/; Max-Age=7200; HttpOnly; Secure; SameSite=Lax' });
    }
    if (p === '/logout') {
      return redirect('/', { 'Set-Cookie': 'sessxyz=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' });
    }
    if (p === '/') {
      const info = await readSession(env, request);
      return html(info ? successPage(info) : landingPage(''));
    }
    return html(landingPage(''), 404);
  },
};
