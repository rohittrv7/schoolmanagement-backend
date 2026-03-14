import { ValueTransformer } from 'typeorm';
import * as crypto from 'crypto';

const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16;

export class EncryptionTransformer implements ValueTransformer {
  // Ye naya getter key ko hamesha exactly 32-bytes ka banayega
  private get key(): Buffer {
    const rawKey = process.env.ENCRYPTION_KEY || 'default_secret_key';
    // sha256 hash hamesha exactly 32 bytes ka output deta hai, jo AES-256 ko chahiye
    return crypto.createHash('sha256').update(rawKey).digest();
  }

  // Ye function DB me save hone se pehle chalega (Encrypt)
  to(value: string): string {
    if (!value) return value;

    const iv = crypto.randomBytes(IV_LENGTH);
    // Yahan Buffer.from(this.key) hatakar direct this.key use kiya hai
    const cipher = crypto.createCipheriv(ALGORITHM, this.key, iv);

    let encrypted = cipher.update(value, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    return `${iv.toString('hex')}:${encrypted}`;
  }

  // Ye function DB se read karte waqt chalega (Decrypt)
  from(value: string): string {
    if (!value) return value;

    const textParts = value.split(':');
    const ivHex = textParts.shift();
    if (!ivHex) return value; // Fallback

    const iv = Buffer.from(ivHex, 'hex');
    const encryptedText = Buffer.from(textParts.join(':'), 'hex');

    try {
      const decipher = crypto.createDecipheriv(ALGORITHM, this.key, iv);
      let decrypted = decipher.update(encryptedText, undefined, 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted;
    } catch (error) {
      console.error('Decryption failed', error);
      return '';
    }
  }
}
