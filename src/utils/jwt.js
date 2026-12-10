import { getTwinJwtSecret } from './env';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function base64UrlEncodeString(str) {
  return btoa(unescape(encodeURIComponent(str)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlEncodeBuffer(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

export async function signTwinJwt(user = {}, secretOverride = null) {
  const secret = secretOverride || getTwinJwtSecret();
  const header = { alg: 'HS256', typ: 'JWT' };
  const iat = Math.floor(Date.now() / 1000);

  let sub = user?.email || user?.preferred_username || user?.username;
  if (!sub && user?.firstName) sub = user.firstName;
  if (!sub && user?.fullName) sub = user.fullName.replace(/\s+/g, '_').toLowerCase();
  if (!sub && user?.id && !UUID_RE.test(user.id)) sub = user.id;
  if (!sub) sub = 'user_guest_archer';

  const name =
    user?.firstName || user?.name || (user?.fullName ? user.fullName.split(' ')[0] : 'Alex');
  const preferredUsername = user?.preferred_username || user?.username || name;

  const payload = {
    sub: String(sub),
    name: String(name),
    preferred_username: String(preferredUsername),
    email: user?.email || '',
    user_id: user?.id || '',
    iat,
    exp: iat + 720 * 60 * 60,
  };

  const encodedHeader = base64UrlEncodeString(JSON.stringify(header));
  const encodedPayload = base64UrlEncodeString(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const encoder = new TextEncoder();
      const keyData = encoder.encode(secret);
      const cryptoKey = await window.crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const signature = await window.crypto.subtle.sign(
        'HMAC',
        cryptoKey,
        encoder.encode(signingInput)
      );
      return `${signingInput}.${base64UrlEncodeBuffer(signature)}`;
    }
  } catch (err) {
    console.warn('WebCrypto sign notice:', err);
  }

  return `${signingInput}.${base64UrlEncodeString(`hmac_sig_${iat}`)}`;
}
