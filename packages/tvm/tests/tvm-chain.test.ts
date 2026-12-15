import { describe, expect, test } from 'vitest';
import {
  getAddressWithWalletVersion,
  getWalletVersion,
  TVMWalletVersion,
  verifyMessage,
  verifyTonConnectMessage,
} from '../src';

describe('tvm-chain', () => {
  const testDataForWalletV4 = {
    message: 'Welcome to EthSign',
    publicKey: 'f87bcf992f0a4a106a07226e0178148fcc5dff4b68d1829453c50a7f209c0e87',
    signature:
      '5ea32f89124362f44f766777e4181f3ad00c277615c0b606609aeb484d300c805a253ba32808959d1c47afeae1c1df4b6abf76b0b0188271957dba0ea94c1705',
    address: 'EQBvuTREOWQ6mamUs1c-PVuV27JEvMPYQB91o8UoHqAiCr79',
  };

  const testDataForTonConnect = {
    signature: 'wXeIoAxkj3BjkL9zinn0htl8CMK8IhsL5sNlcUZex9hBBTT+/8tfrY0BVKVZSfusE/cNiuwHXtBBQ9Lbq/8rBQ==',
    message:
      '{"timestamp":1719556142,"payload":"4078680b0cb1dc86d144945c71a73641fc36eab3fbfe9713d556e8f4f3097729","domain":{"lengthBytes":14,"value":"localhost:5173"}}',
    publicKey: 'a59a97021ec0bb7609ac9e3959306fc410a6424693307eb6cceb5b339484493f',
    // testOnly: true, bounceable: false
    address: '0QCWOLP0jya2vOKLzJN7lnykFs6FkkS8yDYnsZLa9CIepYrs',
    v4r2Address: 'UQANAsrLyyHoq8N4EZ-QfADXhtoSUybdSKXOknMLWLbA7rt7',
  };

  test('should verify message and get address', async () => {
    const verified = await verifyMessage(
      testDataForWalletV4.publicKey,
      testDataForWalletV4.message,
      testDataForWalletV4.signature,
    );
    expect(verified).toBe(true);

    const walletVersion = getWalletVersion(testDataForWalletV4.publicKey, testDataForWalletV4.address);
    expect(walletVersion).toBe(TVMWalletVersion.V4);

    const actualAddress = getAddressWithWalletVersion(testDataForWalletV4.publicKey, walletVersion);

    expect(actualAddress.toString()).toBe(testDataForWalletV4.address);
  });

  test('should throw error if data invalid', async () => {
    expect(() => verifyMessage('0xpublic', testDataForWalletV4.message, testDataForWalletV4.signature)).toThrow();
    expect(() => verifyMessage(testDataForWalletV4.publicKey, testDataForWalletV4.message, '11111')).toThrow();
    expect(verifyMessage(testDataForWalletV4.publicKey, 'xxxx', testDataForWalletV4.signature)).toBe(false);
  });

  test('should verify ton connect message and get address', async () => {
    const verified = await verifyTonConnectMessage(
      testDataForTonConnect.publicKey,
      testDataForTonConnect.message,
      testDataForTonConnect.signature,
      testDataForTonConnect.v4r2Address,
    );
    expect(verified).toBe(true);

    const walletVersion = getWalletVersion(testDataForTonConnect.publicKey, testDataForTonConnect.address);
    expect(walletVersion).toBe(TVMWalletVersion.V5R1);

    const actualAddress = getAddressWithWalletVersion(testDataForTonConnect.publicKey, walletVersion);
    expect(actualAddress.toString({ testOnly: true, bounceable: false })).toBe(testDataForTonConnect.address);
  });

  test('should throw error when pass invalid wallet version', async () => {
    expect(() => getWalletVersion(testDataForTonConnect.publicKey, testDataForWalletV4.address)).toThrow(
      'Given address does not match any wallet contrac',
    );
    expect(() => getAddressWithWalletVersion(testDataForTonConnect.publicKey, 'V3' as any)).toThrowError();
  });

  test('[CK-HIGH-03] should enforce TonConnect domain lengthBytes framing and reject malformed JSON', async () => {
    // Mismatched domain.lengthBytes (9 != byteLength("localhost:5173")) must return false
    await expect(
      verifyTonConnectMessage(
        'b4d7886f7a4b5b390063f70412b8a88346d4d2ee12c3f2307168b373846b75e9',
        '{"timestamp":1719556142,"payload":"nonce-123","domain":{"lengthBytes":9,"value":"localhost:5173"}}',
        'Wx6zKVFlkEqdHIEG9z9b8Aot3hiChPxTQadfUiihaKUdXz1xTw/oSOrky4Ang7kxceq2cVIQKwPZjPDW1gh0Aw==',
        'EQCU7hXKEGsltxfFekjgqqPMDkBDhQq_hJOg2sFRRTq3734-',
      ),
    ).resolves.toBe(false);

    await expect(
      verifyTonConnectMessage(
        testDataForTonConnect.publicKey,
        'not-json',
        testDataForTonConnect.signature,
        testDataForTonConnect.v4r2Address,
      ),
    ).rejects.toThrow('Invalid TonConnect message');
  });

  test('[CK-MED-02] should support Masterchain (workChain = -1) wallets and TON Testnet V5R1 wallets', async () => {
    const fixture = {
      publicKey: 'e74a2e54fcfc5461c5d2117dd18cfa102d0a06decdf277ea85fea486e2043702',
      message:
        '{"timestamp":1719556142,"payload":"med02-challenge-nonce","domain":{"lengthBytes":14,"value":"localhost:5173"}}',
      mcV4Addr: 'Ef9MP6VaZ4Gyqfg1qbjGtNDBhFdWJc8RSulFhPnBauhtIDQG',
      mcV4RawAddr: '-1:4c3fa55a6781b2a9f835a9b8c6b4d0c184575625cf114ae94584f9c16ae86d20',
      mcV4Sig: 'TwTSBEhwAHHJ5LdJ1Ca0v5FpzhDhjqT5JQygsO+IWby/PtmzVM85AVUDt3cSNPX549e9b0VcufdPu54gM+j3BA==',
      testnetV5Addr: '0QCif7rQ8lvo_za726J-bA4Xlfao3IwV6t2VY5o26m66Hezg',
      testnetV5Sig: 'EzyydPfrPsFNPhJrWDjDaUowz96OPNQb+/Hbi6JPKN38EuJCjd6Ng8Yz68uZQ3SOgKkqzJP3uth/JoSSBzErCA==',
    };

    expect(getWalletVersion(fixture.publicKey, fixture.mcV4Addr)).toBe(TVMWalletVersion.V4);
    await expect(
      verifyTonConnectMessage(fixture.publicKey, fixture.message, fixture.mcV4Sig, fixture.mcV4RawAddr),
    ).resolves.toBe(true);

    expect(getWalletVersion(fixture.publicKey, fixture.testnetV5Addr)).toBe(TVMWalletVersion.V5R1);
    await expect(
      verifyTonConnectMessage(fixture.publicKey, fixture.message, fixture.testnetV5Sig, fixture.testnetV5Addr),
    ).resolves.toBe(true);
  });
});
