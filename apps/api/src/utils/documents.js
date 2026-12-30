import crypto from "node:crypto";

// ID documents are encrypted before they reach the database (AES-256-GCM), so a
// leaked backup doesn't expose them. Changing DOCUMENT_KEY makes the documents
// already stored unreadable.
const getKey = () =>
  crypto
    .createHash("sha256")
    .update(process.env.DOCUMENT_KEY || process.env.JWT_SECRET || "dev_fallback_secret_change_in_prod")
    .digest();

const IV_BYTES = 12;
const TAG_BYTES = 16;

// Stored as: iv, auth tag, encrypted content.
export function encryptDocument(content) {
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(content), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
}

export function decryptDocument(stored) {
  const data = Buffer.from(stored);
  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), data.subarray(0, IV_BYTES));
  decipher.setAuthTag(data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([decipher.update(data.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]);
}

const SIGNATURES = [
  ["application/pdf", Buffer.from("%PDF-")],
  ["image/jpeg", Buffer.from([0xff, 0xd8, 0xff])],
  ["image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])]
];

// Goes by the file's first bytes, not by the type the browser claims.
export function documentType(content) {
  if (!Buffer.isBuffer(content)) return null;
  const match = SIGNATURES.find(([, bytes]) => content.subarray(0, bytes.length).equals(bytes));
  return match ? match[0] : null;
}
