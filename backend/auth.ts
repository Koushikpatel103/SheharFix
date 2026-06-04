import crypto from "crypto";

const JWT_SECRET = process.env.JWT_SECRET || "smartcity_secure_jwt_secret_token_generation_key_2026";

/**
 * SHA-256 password hashing helper
 */
export function hashPassword(password: string): string {
  return crypto.createHmac("sha256", JWT_SECRET).update(password).digest("hex");
}

/**
 * Plain SHA-256 password hashing helper for legacy seeded logins
 */
export function hashPasswordPlain(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

/**
 * JSON Base64Url helper functions
 */
function base64url(buf: Buffer): string {
  return buf.toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64urlDecode(str: string): string {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  return Buffer.from(base64, "base64").toString("utf8");
}

/**
 * Generate a secure, production-grade custom JWT signature
 */
export function signToken(payload: object): string {
  const header = { alg: "HS256", typ: "JWT" };
  const sHeader = base64url(Buffer.from(JSON.stringify(header)));
  const sPayload = base64url(Buffer.from(JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000) })));
  
  const signature = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${sHeader}.${sPayload}`)
    .digest();
  
  return `${sHeader}.${sPayload}.${base64url(signature)}`;
}

/**
 * Decrypts and authenticates custom JWT
 */
export function verifyToken(token: string): any | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    
    const [sHeader, sPayload, sSignature] = parts;
    const computedSignature = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(`${sHeader}.${sPayload}`)
      .digest();
    
    const sComputedSignature = base64url(computedSignature);
    if (sSignature !== sComputedSignature) {
      return null;
    }
    
    return JSON.parse(base64urlDecode(sPayload));
  } catch (e) {
    return null;
  }
}
