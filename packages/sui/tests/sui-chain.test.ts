import { describe, expect, test } from 'vitest';
import { getDerivedAddress, verifyMessage, verifyMessageWithAddress } from '../src';

describe('sui-chain', () => {
  const testData = {
    signature:
      'AC2hlMl11V0QJ6bSA+u7dCuNxPpDQ9S460XV4GGtM3p2Nb3vnm45nDPEvvTfzafvvjxKRR7B9AAPgj6tMnlIOgWqa+iS3CBYM7hlWG1cszjL2grBu9Sknw6xTiiTBbiZOw==',
    message:
      '{\n  "statement": "Welcome to TokenTable!",\n  "chainId": 1,\n  "address": "0x6af820c7e764a5ee8b60104d066c8824f969442a85c1ba7377bf94cda18042c7",\n  "issuedAt": "2025-08-08T02:28:01.227Z",\n  "domain": "localhost:5174",\n  "uri": "http://localhost:5174",\n  "version": "1",\n  "nonce": "jvgse12dsb"\n}',
    key: '00aa6be892dc205833b865586d5cb338cbda0ac1bbd4a49f0eb14e289305b8993b',
    chainType: 'sui',
    address: '0x6af820c7e764a5ee8b60104d066c8824f969442a85c1ba7377bf94cda18042c7',
  };
  const testDataFanton = {
    signature:
      'ABWM5Nh0RmNym9re+RyQS2eJyT0of7AAvp/MB8T3dkRBoaRVraBLVX84vIs33QL5FwG2OsMEkuXyn94cvBVJxwV8noQvMsXtCFB4ocRwhAImkdv19PVO48LzvMKbT2bH+Q==',
    message:
      '{\n  "statement": "Welcome to TokenTable!",\n  "chainId": 1,\n  "address": "0x74e108129df1a7d4abd58eda0c3983530433f2877069aaf7f25006721246d756",\n  "issuedAt": "2025-08-08T03:09:23.365Z",\n  "domain": "localhost:5174",\n  "uri": "http://localhost:5174",\n  "version": "1",\n  "nonce": "smhtrvzjn4"\n}',
    key: 'd35db8d79f35df6e3be74d7def6dfbf3cd35db4d7ad75f7ad75db5df6db7f35e39db5f76e39db8e36e39efcdb6ef5f78db8df5f3cd7de35e79efdd74db5f7ddb8f',
    chainType: 'sui',
    address: '0x74e108129df1a7d4abd58eda0c3983530433f2877069aaf7f25006721246d756',
  };
  const testDataOkx = {
    signature:
      'ABI9b/yLBXUDu31BO9zl+3DR7NtlehIAUOLm7eyD/EtSfyqCk6K4avBIMrdm42fLEHpT5vliNGgKrF5uiUJMAA0o/bKb15MtvWy6cdOLi61aw9isWs5Vxe+vWTZ7XkmZPQ==',
    message:
      '{\n  "statement": "Welcome to TokenTable!",\n  "chainId": 1,\n  "address": "0xb2e3c1057554e5d0c49b8c820ba71b671e07f2e62b4127e9b4a16eee5d7c40bf",\n  "issuedAt": "2025-08-08T03:09:52.307Z",\n  "domain": "localhost:5174",\n  "uri": "http://localhost:5174",\n  "version": "1",\n  "nonce": "onh34p4fub"\n}',
    key: '4b5032796d3965544c623173756e485469347574577350597246724f5663587672316b326531354a6d54303d',
    chainType: 'sui',
    address: '0xb2e3c1057554e5d0c49b8c820ba71b671e07f2e62b4127e9b4a16eee5d7c40bf',
  };

  const leadingZeroEd25519Fixture = {
    message: 'Welcome to ChainKit Sui Test',
    rawKey: '008d53f2bab3faf4c9b7f92d3bb88ee4d340d862e380c42ed4dbd0fb3e915d16',
    flaggedKey: '00008d53f2bab3faf4c9b7f92d3bb88ee4d340d862e380c42ed4dbd0fb3e915d16',
    address: '0xc1f1484781e10e5eeb671bf80e1d2d7f830e335f9b22349f8b33029fcf08933b',
    signature: 'ANXfRKCtH4hQ4wCbC6Q6LKoObCNGpVtZeGdKyXV561VzlHLEi4cZru6uXGFgEo0zPRATbwAqGFKnZfpLQAAoMwQAjVPyurP69Mm3+S07uI7k00DYYuOAxC7U29D7PpFdFg==',
  };

  const secp256k1Fixture = {
    message: 'Welcome to ChainKit Sui Test',
    unflaggedCompressedKey: '03d0aa7134948066bd6798aa79699269910a7e361e084a2c0beedc22fadff0f9e1',
    flaggedKey: '0103d0aa7134948066bd6798aa79699269910a7e361e084a2c0beedc22fadff0f9e1',
    address: '0x88ffb472d5b100f0ebe5ecb2bec4bad6c274de8a85a760f81ef31febe08bfce9',
    signature: 'ARQnqnklcPlbo4p3wTsmY3DQjRuv1wYRwHC53LCKqoKhLytqum2duZfKcgtRk9DGEjruMapwnRcigtGFB9GNmloD0KpxNJSAZr1nmKp5aZJpkQp+Nh4ISiwL7twi+t/w+eE=',
  };

  test('should verify message and get derived address', async () => {
    const verified = await verifyMessage(testData.key, testData.message, testData.signature);
    expect(verified).toBe(true);

    const actualAddress = getDerivedAddress(testData.key);
    expect(actualAddress).toBe(testData.address);
  });

  test('should verify message with address', async () => {
    // fanton
    const verified = await verifyMessageWithAddress(
      testDataFanton.address,
      testDataFanton.message,
      testDataFanton.signature,
    );
    expect(verified).toBe(true);

    // okx
    const verifiedOkx = await verifyMessageWithAddress(testDataOkx.address, testDataOkx.message, testDataOkx.signature);
    expect(verifiedOkx).toBe(true);

    // default
    const verifiedDefault = await verifyMessageWithAddress(testData.address, testData.message, testData.signature);
    expect(verifiedDefault).toBe(true);
  });

  test('should get derived address', () => {
    const actualAddress = getDerivedAddress(testData.key);
    expect(actualAddress).toBe(testData.address);
  });

  test('[CK-HIGH-01] should derive identical address for 0x-prefixed flagged Ed25519 keys and raw 32-byte keys', async () => {
    const rawKey = testData.key.slice(2);
    expect(getDerivedAddress(rawKey)).toBe(testData.address);
    expect(getDerivedAddress(`0x${rawKey}`)).toBe(testData.address);
    expect(getDerivedAddress(`0x${testData.key}`)).toBe(testData.address);
    expect(getDerivedAddress(`0X${testData.key.toUpperCase()}`)).toBe(testData.address);

    await expect(verifyMessage(`0x${testData.key}`, testData.message, testData.signature)).resolves.toBe(true);
  });

  test('[CK-HIGH-01] should handle raw 32-byte Ed25519 public keys starting with 0x00 first byte', async () => {
    expect(getDerivedAddress(leadingZeroEd25519Fixture.rawKey)).toBe(leadingZeroEd25519Fixture.address);
    expect(getDerivedAddress(`0x${leadingZeroEd25519Fixture.rawKey}`)).toBe(leadingZeroEd25519Fixture.address);
    expect(getDerivedAddress(leadingZeroEd25519Fixture.flaggedKey)).toBe(leadingZeroEd25519Fixture.address);
    expect(getDerivedAddress(`0x${leadingZeroEd25519Fixture.flaggedKey}`)).toBe(leadingZeroEd25519Fixture.address);

    await expect(
      verifyMessage(
        leadingZeroEd25519Fixture.rawKey,
        leadingZeroEd25519Fixture.message,
        leadingZeroEd25519Fixture.signature,
      ),
    ).resolves.toBe(true);
  });

  test('[CK-HIGH-01] should support Sui-flagged Secp256k1 keys and reject unflagged compressed, overlong, or trailing-garbage keys', async () => {
    expect(getDerivedAddress(secp256k1Fixture.flaggedKey)).toBe(secp256k1Fixture.address);
    expect(getDerivedAddress(`0x${secp256k1Fixture.flaggedKey}`)).toBe(secp256k1Fixture.address);
    await expect(
      verifyMessage(`0x${secp256k1Fixture.flaggedKey}`, secp256k1Fixture.message, secp256k1Fixture.signature),
    ).resolves.toBe(true);

    // Must throw rather than silently truncating into a wrong burn address
    expect(() => getDerivedAddress(`0x${secp256k1Fixture.unflaggedCompressedKey}`)).toThrow();
    expect(() => getDerivedAddress(secp256k1Fixture.unflaggedCompressedKey)).toThrow();
    expect(() => getDerivedAddress(`0x${testData.key}aa`)).toThrow();
    expect(() => getDerivedAddress(`${testData.key}ZZZZ`)).toThrow();
  });

  test('should throw error if data invalid', async () => {
    await expect(verifyMessage('0xpublic', testData.message, testData.signature)).rejects.toThrow();
    await expect(verifyMessage(testData.key, testData.message, '11111')).rejects.toThrow(
      'The string to be decoded is not correctly encoded.',
    );
    await expect(verifyMessage(testData.key, 'xxxx', testData.signature)).rejects.toThrow(
      'Signature is not valid for the provided message',
    );
  });
});
