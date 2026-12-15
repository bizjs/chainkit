import { describe, expect, test } from 'vitest';
import { getDerivedAddress, verifyMessage } from '../src';

describe('aptos-chain', () => {
  const testData = {
    message: 'APTOS\nmessage: Welcome to EthSign\nnonce: 1689144313707',
    publicKey: '0x708dd8a25e7b70ef50091637dfb19d1ef2517b83f491e892e14033ac5d645c73',
    signature:
      '123791f4ea82fed4dad0df716736da9c11a65051d3183b6d85d6b893c0da9087cb96a5ceb5b8b59ffbf4af0067e0c915a94ae4efd5876edf9b537fb60820020e',
    address: '0x6b1c036aa3bcb0a58b79a07c6d161f703bb2c8e14c78cbde2fcf06e954d632fa',
  };

  test('should verify message and get derived address', () => {
    const verified = verifyMessage(testData.publicKey, testData.message, testData.signature);
    expect(verified).toBe(true);

    const actualAddress = getDerivedAddress(testData.publicKey);
    expect(actualAddress).toBe(testData.address);
  });

  test('[CK-HIGH-01] should support unprefixed, 0x/0X-prefixed 32-byte Ed25519 keys and 0x-prefixed signatures', () => {
    const rawKey = testData.publicKey.slice(2);
    expect(getDerivedAddress(rawKey)).toBe(testData.address);
    expect(getDerivedAddress(`0X${rawKey.toUpperCase()}`)).toBe(testData.address);

    expect(verifyMessage(rawKey, testData.message, testData.signature)).toBe(true);
    expect(verifyMessage(`0X${rawKey.toUpperCase()}`, testData.message, `0x${testData.signature}`)).toBe(true);
    expect(verifyMessage(testData.publicKey, testData.message, `0X${testData.signature.toUpperCase()}`)).toBe(true);
  });

  test('[CK-HIGH-01] should throw instead of silently truncating overlong 0x keys or trailing non-hex characters', () => {
    const rawKey = testData.publicKey.slice(2);
    // AIP-55 SingleKey / AnyPublicKey serialized prefixes (33/34 bytes) must not silently derive a legacy Ed25519 burn address
    expect(() => getDerivedAddress(`0x00${rawKey}`)).toThrow();
    expect(() => getDerivedAddress(`0x0020${rawKey}`)).toThrow();
    expect(() => getDerivedAddress(`${testData.publicKey}aa`)).toThrow();
    expect(() => getDerivedAddress(`${testData.publicKey}ZZZZ`)).toThrow();

    expect(() => verifyMessage(`0x00${rawKey}`, testData.message, testData.signature)).toThrow();
    expect(() => verifyMessage(`${testData.publicKey}ZZZZ`, testData.message, testData.signature)).toThrow();
    expect(() => verifyMessage(testData.publicKey, testData.message, `${testData.signature}ZZZZ`)).toThrow();
  });

  test('should throw error if data invalid', () => {
    expect(() => verifyMessage('0xpublic', testData.message, testData.signature)).toThrow('bad public key size');
    expect(() => verifyMessage(testData.publicKey, testData.message, '11111')).toThrow('bad signature size');
    expect(verifyMessage(testData.publicKey, 'xxxx', testData.signature)).toBe(false);
  });
});
