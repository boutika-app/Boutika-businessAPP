import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

type EncryptedLicenseKey = {
  keyEncrypted: string;
  keyEncryptionIv: string;
  keyEncryptionTag: string;
};

function encryptionKey() {
  const configured = process.env.DTECH_LICENSE_ENCRYPTION_KEY;
  if (!configured) throw new Error("License key encryption is not configured.");
  const key = Buffer.from(configured, "base64");
  if (key.length !== 32) throw new Error("License key encryption key must be 32 bytes.");
  return key;
}

export function encryptLicenseKey(value: string): EncryptedLicenseKey {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return {
    keyEncrypted: encrypted.toString("base64"),
    keyEncryptionIv: iv.toString("base64"),
    keyEncryptionTag: cipher.getAuthTag().toString("base64")
  };
}

export function decryptLicenseKey(value: EncryptedLicenseKey): string {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(value.keyEncryptionIv, "base64")
  );
  decipher.setAuthTag(Buffer.from(value.keyEncryptionTag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(value.keyEncrypted, "base64")),
    decipher.final()
  ]);
  return decrypted.toString("utf8");
}
