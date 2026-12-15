import { describe, expect, test } from 'vitest';
import { getAddress, getNativeAddress, verifyBIP322Message, verifyEcdsaMessage, verifyUnisatMessage } from '../src';

describe('bitcoin-chain', () => {
  const testDataForBip322 = {
    message:
      '{\n  "statement": "Welcome to EthSign",\n  "chainId": "",\n  "address": "bc1qqwz92srtn5fvprtcdcj2myrq2wegf0r8h5rdh8",\n  "issuedAt": "1689299676446",\n  "domain": "localhost",\n  "version": "1",\n  "nonce": "ko5pq-4mrYVkAb4QbdDnO"\n}',
    publicKey: '024847a027df62344df48bff8ff1fb1c48c153263ae3517ac1b19f352223b24e88',
    signature:
      'AkcwRAIgdn9UYUPU/8mUovNnlrQDgdYh+4l7cIDVf/UoDkSea1ACIDeXbhaV28VWadikFYr0VKS/8GAFvSa4ul+2XYJSuVPQASECSEegJ99iNE30i/+P8fscSMFTJjrjUXrBsZ81IiOyTog=',
    nativeAddress: 'bc1qqwz92srtn5fvprtcdcj2myrq2wegf0r8h5rdh8',
    taprootAddress: 'bc1pc9nm2astdy36s3n6pf2q0247wlwr8jcm3gk8z4sn32c7vwjaqkzqnh52yy',
  };

  const testDataForUnisat = {
    message:
      '{\n  "statement": "Welcome to EthSign",\n  "chainId": 1,\n  "address": "bc1qnn44n5fkc6pwqrtk4fezx7sx5apmqwk2nxnzcq",\n  "issuedAt": "2023-12-18T09:53:14.752Z",\n  "domain": "localhost:3001",\n  "uri": "http://localhost:3001",\n  "version": "1",\n  "nonce": "7ew7r3f2za"\n}',
    publicKey: '03ec82db8e23b48c45808d382d9ee9fb4d9d13a8b707f3b31508891f0bdc8f056b',
    signature: 'HMtSGcOEgoaJuvStNPfYWIU0Wvujphx+HZSUb0EBNKV+Ap0z6lLRXqcoj00EeIxgGaOiUvila51pvQCEXpZgR/A=',
    nativeAddress: 'bc1qnn44n5fkc6pwqrtk4fezx7sx5apmqwk2nxnzcq',
  };

  const testDataForEcdsa = {
    message:
      '{\n  "statement": "Welcome to EthSign",\n  "chainId": 1,\n  "address": "bc1p46edm45gtpnlazdqwqyfrjwfjqh44gxz7xqlffzxjkw5pq6jnckqh6u4mu",\n  "issuedAt": "2023-12-20T08:00:22.127Z",\n  "domain": "localhost:3001",\n  "uri": "http://localhost:3001",\n  "version": "1",\n  "nonce": "xv4bq55iyg"\n}',
    publicKey: '024129ead5f832cb59879b8518a52df76954e1ae08462146d0320a51d42a1d751a',
    signature: 'IJpn2IS8m7oefliAXAx+1p04xpH1ySvhrvR2q56m9lxeah4QIRI/bvxOkV2WiMR39kbR3yv+UBpoVRlUmMh/8R4=',
    address: 'bc1p46edm45gtpnlazdqwqyfrjwfjqh44gxz7xqlffzxjkw5pq6jnckqh6u4mu',
  };

  // Synthetic test fixtures for BIP-322 negative and security regression cases
  const otherSignerFixture = {
    publicKey: '02c3260b29258e1c4e93da4b222569f835466d0b735a8cf9a0f2898893b15bce0b',
    uncompressedPublicKey:
      '04c3260b29258e1c4e93da4b222569f835466d0b735a8cf9a0f2898893b15bce0ba956943b5ae9a1ab1fbee029d9cda923c60117f7a3a8eec6db898a2a1186f028',
    // Witness signed for testDataForBip322's (publicKey, message) toSpend, but using otherSignerFixture's keypair in witness[1]
    mismatchedWitnessPubkeySignature:
      'AkcwRAIgbFj4t9fpw6qIJXWfjGYLoHVV80YJ8r5qk44aQZNGHvQCIENOnU6TPRlyoidCjAoYKcnRB4SGmVMjFnUFad+hVSzfASECwyYLKSWOHE6T2ksiJWn4NUZtC3NajPmg8omIk7Fbzgs=',
    // Witness signed by otherSignerFixture for its own toSpend, but with SIGHASH_NONE (0x02) instead of SIGHASH_ALL (0x01)
    sighashNoneSignature:
      'AkcwRAIgGFNzUuajPLwIdh7pemslnWD8i0NhWzlfiRoFdYcXMI4CIFwmVZA4LeCXXbvAH6RX+So2gb3/XUBvmwgEcnryMlRkAiECwyYLKSWOHE6T2ksiJWn4NUZtC3NajPmg8omIk7Fbzgs=',
  };

  describe('getAddress & getNativeAddress', () => {
    test('should derive segwit_native and segwit_taproot addresses accurately', async () => {
      await expect(getAddress(testDataForBip322.publicKey, 'segwit_native')).resolves.toBe(
        testDataForBip322.nativeAddress,
      );
      await expect(getAddress(testDataForBip322.publicKey, 'segwit_taproot')).resolves.toBe(
        testDataForBip322.taprootAddress,
      );
      // default addressType is segwit_taproot
      await expect(getAddress(testDataForEcdsa.publicKey)).resolves.toBe(testDataForEcdsa.address);
    });

    test('should derive native P2WPKH address synchronously via getNativeAddress', () => {
      expect(getNativeAddress(testDataForBip322.publicKey)).toBe(testDataForBip322.nativeAddress);
      expect(getNativeAddress(testDataForUnisat.publicKey)).toBe(testDataForUnisat.nativeAddress);
    });

    test('should throw or reject on invalid addressType or malformed publicKey', async () => {
      expect(() => getAddress(testDataForBip322.publicKey, 'invalid' as any)).toThrow('Invalid addressType');
      await expect(getAddress('0xpublic')).rejects.toBeDefined();

      expect(() => getNativeAddress('0xpublic')).toThrow();
      expect(() => getNativeAddress(`${testDataForBip322.publicKey}ZZZZ`)).toThrow();
      expect(() => getNativeAddress(otherSignerFixture.uncompressedPublicKey)).toThrow();
    });
  });

  describe('verifyUnisatMessage', () => {
    test('should return true for valid UniSat ECDSA signature', async () => {
      const verified = await verifyUnisatMessage(
        testDataForUnisat.publicKey,
        testDataForUnisat.message,
        testDataForUnisat.signature,
      );
      expect(verified).toBe(true);
    });

    test('should return false when message or publicKey does not match', async () => {
      await expect(
        verifyUnisatMessage(testDataForUnisat.publicKey, 'tampered message', testDataForUnisat.signature),
      ).resolves.toBe(false);
      await expect(
        verifyUnisatMessage(testDataForEcdsa.publicKey, testDataForUnisat.message, testDataForUnisat.signature),
      ).resolves.toBe(false);
    });

    test('should reject when signature format is malformed', async () => {
      await expect(
        verifyUnisatMessage(testDataForUnisat.publicKey, testDataForUnisat.message, '11111'),
      ).rejects.toThrow();
    });
  });

  describe('verifyEcdsaMessage', () => {
    test('should return true for valid ECDSA signature', async () => {
      const verified = await verifyEcdsaMessage(
        testDataForEcdsa.publicKey,
        testDataForEcdsa.message,
        testDataForEcdsa.signature,
      );
      expect(verified).toBe(true);
    });

    test('should return false when message or publicKey does not match', async () => {
      await expect(
        verifyEcdsaMessage(testDataForEcdsa.publicKey, 'tampered message', testDataForEcdsa.signature),
      ).resolves.toBe(false);
      await expect(
        verifyEcdsaMessage(testDataForUnisat.publicKey, testDataForEcdsa.message, testDataForEcdsa.signature),
      ).resolves.toBe(false);
    });

    test('should reject when signature format is malformed', async () => {
      await expect(verifyEcdsaMessage(testDataForEcdsa.publicKey, testDataForEcdsa.message, '11111')).rejects.toBeDefined();
    });
  });

  describe('verifyBIP322Message', () => {
    test('should return true for valid BIP-322 P2WPKH signature (case-insensitive hex publicKey)', async () => {
      await expect(
        verifyBIP322Message(testDataForBip322.publicKey, testDataForBip322.message, testDataForBip322.signature),
      ).resolves.toBe(true);

      await expect(
        verifyBIP322Message(
          testDataForBip322.publicKey.toUpperCase(),
          testDataForBip322.message,
          testDataForBip322.signature,
        ),
      ).resolves.toBe(true);
    });

    test('should return false when message or target publicKey does not match', async () => {
      await expect(
        verifyBIP322Message(testDataForBip322.publicKey, 'tampered message', testDataForBip322.signature),
      ).resolves.toBe(false);

      await expect(
        verifyBIP322Message(otherSignerFixture.publicKey, testDataForBip322.message, testDataForBip322.signature),
      ).resolves.toBe(false);
    });

    test('[CK-CRIT-01] should return false when witness public key does not match target publicKey', async () => {
      const verified = await verifyBIP322Message(
        testDataForBip322.publicKey,
        testDataForBip322.message,
        otherSignerFixture.mismatchedWitnessPubkeySignature,
      );
      expect(verified).toBe(false);
    });

    test('should return false when witness signature does not use SIGHASH_ALL', async () => {
      const verified = await verifyBIP322Message(
        otherSignerFixture.publicKey,
        testDataForBip322.message,
        otherSignerFixture.sighashNoneSignature,
      );
      expect(verified).toBe(false);
    });

    test('should reject on invalid publicKey format (non-hex, trailing garbage, or uncompressed key)', async () => {
      await expect(
        verifyBIP322Message('0xpublic', testDataForBip322.message, testDataForBip322.signature),
      ).rejects.toThrow();

      await expect(
        verifyBIP322Message(`${testDataForBip322.publicKey}ZZZZ`, testDataForBip322.message, testDataForBip322.signature),
      ).rejects.toThrow();

      await expect(
        verifyBIP322Message(
          otherSignerFixture.uncompressedPublicKey,
          testDataForBip322.message,
          testDataForBip322.signature,
        ),
      ).rejects.toThrow();
    });

    test('should reject on legacy 65-byte, empty, truncated, or trailing-byte malformed witness signatures', async () => {
      const legacy65ByteSig = Buffer.alloc(65, 1).toString('base64');
      await expect(
        verifyBIP322Message(testDataForBip322.publicKey, testDataForBip322.message, legacy65ByteSig),
      ).rejects.toThrow('Legacy signatures can be handled with bitcoinjs-message');

      await expect(verifyBIP322Message(testDataForBip322.publicKey, testDataForBip322.message, '')).rejects.toThrow();

      await expect(
        verifyBIP322Message(testDataForBip322.publicKey, testDataForBip322.message, '11111'),
      ).rejects.toThrow();

      await expect(
        verifyBIP322Message(
          testDataForBip322.publicKey,
          testDataForBip322.message,
          `${testDataForBip322.signature}=`,
        ),
      ).rejects.toThrow();

      // Valid witness buffer with 1 extra trailing garbage byte appended
      const validBuf = Buffer.from(testDataForBip322.signature, 'base64');
      const trailingGarbageSig = Buffer.concat([validBuf, Buffer.from([0x00])]).toString('base64');
      await expect(
        verifyBIP322Message(testDataForBip322.publicKey, testDataForBip322.message, trailingGarbageSig),
      ).rejects.toThrow();

      // Witness stack claiming only 1 item instead of 2
      const singleItemWitness = Buffer.concat([Buffer.from([0x01, 0x02, 0xaa, 0xbb])]).toString('base64');
      await expect(
        verifyBIP322Message(testDataForBip322.publicKey, testDataForBip322.message, singleItemWitness),
      ).rejects.toThrow();
    });
  });
});
