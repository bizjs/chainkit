import { Buffer } from 'buffer';

export function _getPublicKeyBuffer(publicKey: string): Buffer {
  if (typeof publicKey !== 'string') {
    throw new Error('bad public key size');
  }
  const normalized = publicKey.startsWith('0x') || publicKey.startsWith('0X') ? publicKey.slice(2) : publicKey;
  if (normalized.length !== 64 || !/^[0-9a-fA-F]{64}$/.test(normalized)) {
    throw new Error('bad public key size');
  }
  return Buffer.from(normalized, 'hex');
}

export function _getSignatureBuffer(signature: string): Buffer {
  if (typeof signature !== 'string') {
    throw new Error('bad signature size');
  }
  const normalized = signature.startsWith('0x') || signature.startsWith('0X') ? signature.slice(2) : signature;
  if (normalized.length !== 128 || !/^[0-9a-fA-F]{128}$/.test(normalized)) {
    throw new Error('bad signature size');
  }
  return Buffer.from(normalized, 'hex');
}
