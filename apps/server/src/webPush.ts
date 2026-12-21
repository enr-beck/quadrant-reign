/**
 * Web Push ohne Zusatzpaket (Phase 158): VAPID-Anmeldung beim Push-Dienst (RFC 8292, ES256) und Verschlüsselung des
 * Inhalts (RFC 8291, `aes128gcm`, RFC 8188) mit `node:crypto`, Versand per `fetch`.
 *
 * Ablauf je Meldung: frisches ECDH-Schlüsselpaar und Salz, gemeinsames Geheimnis mit dem Schlüssel des Browsers
 * (`p256dh`), daraus über HKDF mit dem `auth`-Geheimnis Inhaltsschlüssel und Nonce; ein einziger Datensatz mit dem
 * Trennzeichen 0x02. Der Push-Dienst sieht nur den verschlüsselten Inhalt.
 */
import { createECDH, createPrivateKey, createCipheriv, generateKeyPairSync, hkdfSync, randomBytes, sign, type JsonWebKey } from 'node:crypto';

/** VAPID-Schlüsselpaar: öffentlicher Schlüssel unkomprimiert (65 Byte) als base64url, privater als JWK (P-256). */
export interface VapidKeys {
  publicKey: string;
  privateJwk: JsonWebKey;
}

export interface PushTarget {
  endpoint: string;
  /** öffentlicher Schlüssel des Browsers, base64url (65 Byte unkomprimiert) */
  p256dh: string;
  /** Authentifizierungsgeheimnis des Browsers, base64url (16 Byte) */
  auth: string;
}

export interface PushOptions {
  /** so lange hält der Push-Dienst die Meldung für ein Gerät ohne Verbindung (Sekunden) */
  ttlSeconds: number;
  urgency: 'very-low' | 'low' | 'normal' | 'high';
  /** gleiche Topic ersetzt eine noch nicht zugestellte Meldung beim Push-Dienst (höchstens 32 Zeichen base64url) */
  topic?: string;
}

/** Ergebnis eines Versands: zugestellt, Abo ungültig (löschen) oder anderer Fehler (Abo behalten). */
export type PushOutcome = { kind: 'sent' } | { kind: 'gone'; status: number } | { kind: 'failed'; status: number | null; detail: string };

/** Versendet eine Meldung; im Server `createPushSender`, in Tests eine Attrappe. */
export type PushSender = (target: PushTarget, payload: string, options: PushOptions) => Promise<PushOutcome>;

/** Gültigkeit des VAPID-Tokens (höchstens 24 h laut RFC 8292) */
const VAPID_TOKEN_SECONDS = 12 * 60 * 60;
/** Datensatzgröße im Kopf der Verschlüsselung (RFC 8188); ein Datensatz genügt für unsere kurzen Meldungen */
const RECORD_SIZE = 4096;

export function base64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url');
}

export function fromBase64url(text: string): Buffer {
  return Buffer.from(text, 'base64url');
}

/** Neues VAPID-Schlüsselpaar (P-256). */
export function generateVapidKeys(): VapidKeys {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = publicKey.export({ format: 'jwk' });
  return { publicKey: base64url(rawPublicKey(jwk)), privateJwk: privateKey.export({ format: 'jwk' }) };
}

/** Unkomprimierter öffentlicher Punkt 0x04 || x || y aus einem JWK. */
function rawPublicKey(jwk: JsonWebKey): Buffer {
  if (typeof jwk.x !== 'string' || typeof jwk.y !== 'string') throw new Error('JWK ohne x/y');
  return Buffer.concat([Buffer.from([4]), fromBase64url(jwk.x), fromBase64url(jwk.y)]);
}

/** Prüft, ob ein gespeichertes Schlüsselpaar vollständig ist und zusammenpasst. */
export function isValidVapidKeys(keys: VapidKeys): boolean {
  try {
    createPrivateKey({ key: keys.privateJwk, format: 'jwk' });
    return base64url(rawPublicKey(keys.privateJwk)) === keys.publicKey && fromBase64url(keys.publicKey).length === 65;
  } catch {
    return false;
  }
}

/** VAPID-Token (JWT, ES256) für den Ursprung des Push-Dienstes. */
export function vapidToken(keys: VapidKeys, audience: string, subject: string, nowMs: number): string {
  const header = base64url(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = base64url(Buffer.from(JSON.stringify({ aud: audience, exp: Math.floor(nowMs / 1000) + VAPID_TOKEN_SECONDS, sub: subject })));
  const data = `${header}.${claims}`;
  const signature = sign('sha256', Buffer.from(data), { key: createPrivateKey({ key: keys.privateJwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  return `${data}.${base64url(signature)}`;
}

/** Wert des Authorization-Kopfs (RFC 8292, Schema „vapid“). */
export function vapidAuthorization(keys: VapidKeys, endpoint: string, subject: string, nowMs: number): string {
  return `vapid t=${vapidToken(keys, new URL(endpoint).origin, subject, nowMs)}, k=${keys.publicKey}`;
}

/** Zufall für die Verschlüsselung; Tests geben feste Werte vor. */
export interface EncryptRandom {
  salt?: Buffer;
  /** privater ECDH-Schlüssel des Servers für diese Meldung (32 Byte) */
  privateKey?: Buffer;
}

/** Verschlüsselt den Inhalt für ein Abo (RFC 8291). Ergebnis ist der vollständige Rumpf der Anfrage. */
export function encryptPayload(target: Pick<PushTarget, 'p256dh' | 'auth'>, payload: string, random: EncryptRandom = {}): Buffer {
  const uaPublic = fromBase64url(target.p256dh);
  const authSecret = fromBase64url(target.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 4) throw new Error('p256dh ist kein unkomprimierter P-256-Schlüssel');
  if (authSecret.length < 16) throw new Error('auth zu kurz');
  const ecdh = createECDH('prime256v1');
  if (random.privateKey) ecdh.setPrivateKey(random.privateKey);
  else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const ecdhSecret = ecdh.computeSecret(uaPublic);
  const salt = random.salt ?? randomBytes(16);
  // IKM = HKDF(auth, ecdh_secret, "WebPush: info" 0x00 ua_public as_public, 32)
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = Buffer.from(hkdfSync('sha256', ecdhSecret, authSecret, keyInfo, 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  // letzter (einziger) Datensatz: Inhalt, dann Trennzeichen 0x02, keine Auffüllung
  const encrypted = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(payload, 'utf8'), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const header = Buffer.alloc(16 + 4 + 1);
  salt.copy(header, 0);
  header.writeUInt32BE(RECORD_SIZE, 16);
  header.writeUInt8(asPublic.length, 20);
  return Buffer.concat([header, asPublic, encrypted]);
}


export interface PushSenderOptions {
  keys: VapidKeys;
  /** `sub` im VAPID-Token: `mailto:` oder https-Adresse des Betreibers */
  subject: string;
  now?: () => number;
  /** Abbruch, wenn der Push-Dienst nicht antwortet */
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/** Versand per HTTP an den Push-Dienst (RFC 8030). */
export function createPushSender(options: PushSenderOptions): PushSender {
  const now = options.now ?? Date.now;
  const fetchImpl = options.fetchImpl ?? fetch;
  return async (target, payload, push) => {
    let body: Buffer;
    try {
      body = encryptPayload(target, payload);
    } catch {
      return { kind: 'gone', status: 0 }; // Schlüssel des Abos unbrauchbar: Abo löschen
    }
    const headers: Record<string, string> = {
      Authorization: vapidAuthorization(options.keys, target.endpoint, options.subject, now()),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(push.ttlSeconds),
      Urgency: push.urgency,
    };
    if (push.topic) headers.Topic = push.topic;
    try {
      const response = await fetchImpl(target.endpoint, { method: 'POST', headers, body, signal: AbortSignal.timeout(options.timeoutMs ?? 10_000) });
      if (response.ok) return { kind: 'sent' };
      if (response.status === 404 || response.status === 410) return { kind: 'gone', status: response.status };
      const detail = (await response.text().catch(() => '')).slice(0, 200);
      return { kind: 'failed', status: response.status, detail };
    } catch (error) {
      return { kind: 'failed', status: null, detail: String(error).slice(0, 200) };
    }
  };
}
