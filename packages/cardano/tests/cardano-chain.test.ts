import { describe, expect, test } from 'vitest';
import { getAddress, getStakeAddress, verifyMessage } from '../src';

describe('cardano-chain', () => {
  const testData = {
    message:
      '{\n  "statement": "Welcome to EthSign",\n  "issuedAt": "2023-12-06T08:27:49.990Z",\n  "domain": "localhost:3001",\n  "uri": "http://localhost:3001",\n  "nonce": "xmjx2jkyjl"\n}',
    publicKey: 'a401010327200621582019d9d5fc5b4c1476ff508efd6ca406b41c1bea8ce10d0187206022d85fdb36e2',
    signature:
      '84582aa201276761646472657373581de18902cc7663251e738ba2d61f0e86865d3bce33866f3e3f9e9359beb8a166686173686564f458a77ba20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e222ca2020226973737565644174223a2022323032332d31322d30365430383a32373a34392e3939305a222ca202022646f6d61696e223a20226c6f63616c686f73743a33303031222ca202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222ca2020226e6f6e6365223a2022786d6a78326a6b796a6c22a7d5840a8f1f1a6bf4f241cffe05c19c51b2e1e4c50143c802d309a2f243b50c4298fa0975e2c929e623eff934f58e4c23006a1f3c05306cbb4e85ae2009771ea43090e',
    address: 'addr1vxys9nrkvvj3uuut5ttp7r5xsewnhn3nsehnu0u7jdvmawq93aszy',
    stakeAddress: 'stake1uxys9nrkvvj3uuut5ttp7r5xsewnhn3nsehnu0u7jdvmawqemak7k',
    testnetAddress: 'addr_test1vzys9nrkvvj3uuut5ttp7r5xsewnhn3nsehnu0u7jdvmawq7efvdp',
  };

  test('should verify message and get address', () => {
    const verified = verifyMessage(testData.publicKey, testData.message, testData.signature);
    expect(verified).toBe(true);

    const actualAddress = getAddress(testData.publicKey);
    expect(actualAddress).toBe(testData.address);

    const actualTestnetAddress = getAddress(testData.publicKey, 'testnet');
    expect(actualTestnetAddress).toBe(testData.testnetAddress);

    const actualStakeAddress = getStakeAddress(testData.signature);
    expect(actualStakeAddress).toBe(testData.stakeAddress);
  });

  test('should throw error if address format invalid', () => {
    expect(() => getAddress(testData.publicKey, 'xxxx' as any)).toThrow();
  });

  test('should throw error if data invalid', () => {
    expect(() => verifyMessage('0xpublic', testData.message, testData.signature)).toThrow();
    expect(() => verifyMessage(testData.publicKey, testData.message, '11111')).toThrow();
    expect(verifyMessage(testData.publicKey, 'xxxx', testData.signature)).toBe(false);
  });

  const otherSignerFixture = {
    coseKey: 'a4010103272006215820f69b444d67cad0caa154195bcb0df98c895713ec553cd5789b8489d0d900f733',
    coseKeyWithoutAlg: 'a301012006215820f69b444d67cad0caa154195bcb0df98c895713ec553cd5789b8489d0d900f733',
    spoofedStakeSignature:
      '84582aa201276761646472657373581de18902cc7663251e738ba2d61f0e86865d3bce33866f3e3f9e9359beb8a166686173686564f458a77ba20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e222ca2020226973737565644174223a2022323032332d31322d30365430383a32373a34392e3939305a222ca202022646f6d61696e223a20226c6f63616c686f73743a33303031222ca202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222ca2020226e6f6e6365223a2022786d6a78326a6b796a6c22a7d5840a75b6ac2c60057c1450d5039fd2fc970026376b1f67f9f7f9f18a314991460c88fc99264a653e4c0cdf6983c4f2281fea75cee20d6a511025b2b4f13dc12030f',
    missingAddressSignature:
      '8443a10127a166686173686564f458a77ba20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e222ca2020226973737565644174223a2022323032332d31322d30365430383a32373a34392e3939305a222ca202022646f6d61696e223a20226c6f63616c686f73743a33303031222ca202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222ca2020226e6f6e6365223a2022786d6a78326a6b796a6c22a7d58407e512b71a9dac4e30fbb95c5d90e41af46d304f7d64a1186108f653e55c7c9cb286cafa367231506052a1dc22c514f595ce8119b0207bfc6904de670c4f61a07',
    frankenBaseSignature:
      '845846a2012767616464726573735839012c15385ea97df51d3fb1bb765f26dedaec8dcc5b6adc07eedd37891a8902cc7663251e738ba2d61f0e86865d3bce33866f3e3f9e9359beb8a166686173686564f458a77ba20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e222ca2020226973737565644174223a2022323032332d31322d30365430383a32373a34392e3939305a222ca202022646f6d61696e223a20226c6f63616c686f73743a33303031222ca202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222ca2020226e6f6e6365223a2022786d6a78326a6b796a6c22a7d5840f7177d4608b2288bf50ca999106530647b611ca64b0e2616aeaefe816ea2d02c09bff13976ffb7fb00e2ffa946190272052719772ba8c9b9556943595f275f02',
    reverseBaseSignature:
      '845846a2012767616464726573735839018902cc7663251e738ba2d61f0e86865d3bce33866f3e3f9e9359beb82c15385ea97df51d3fb1bb765f26dedaec8dcc5b6adc07eedd37891aa166686173686564f458a77ba20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e222ca2020226973737565644174223a2022323032332d31322d30365430383a32373a34392e3939305a222ca202022646f6d61696e223a20226c6f63616c686f73743a33303031222ca202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222ca2020226e6f6e6365223a2022786d6a78326a6b796a6c22a7d5840f5b08a56a7dec3179694c105229c0aa69edbf5dd789ed205b4fe9d0e35e6789a185f5f75534cc7e8158d06d10c4964e075baf593ca78cca934f8738d7b38fb07',
    coseKeyWrongAlg: 'a4010103262006215820f69b444d67cad0caa154195bcb0df98c895713ec553cd5789b8489d0d900f733',
    wrongSignAlgSignature:
      '84582aa201266761646472657373581de12c15385ea97df51d3fb1bb765f26dedaec8dcc5b6adc07eedd37891aa166686173686564f458a77ba20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e222ca2020226973737565644174223a2022323032332d31322d30365430383a32373a34392e3939305a222ca202022646f6d61696e223a20226c6f63616c686f73743a33303031222ca202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222ca2020226e6f6e6365223a2022786d6a78326a6b796a6c22a7d5840fcd1393469f779e2053169fb405551052b3e28ed249bc32c8e00c3f8a50d4748471e2d62b43061cb24e9f81b95f873f8ff2a3f44142116f634f3ed56fbf28a0c',
  };

  test('should return false when COSE_Key does not match COSE_Sign1 protected header address or address is missing', () => {
    expect(verifyMessage(otherSignerFixture.coseKey, testData.message, testData.signature)).toBe(false);
    expect(verifyMessage(otherSignerFixture.coseKey, testData.message, otherSignerFixture.spoofedStakeSignature)).toBe(
      false,
    );
    expect(
      verifyMessage(otherSignerFixture.coseKey, testData.message, otherSignerFixture.missingAddressSignature),
    ).toBe(false);
  });

  test('should enforce payment-key binding on BaseAddress and reject non-RewardAddress or mismatched key in getStakeAddress', () => {
    expect(verifyMessage(otherSignerFixture.coseKey, testData.message, otherSignerFixture.frankenBaseSignature)).toBe(
      true,
    );
    expect(verifyMessage(otherSignerFixture.coseKey, testData.message, otherSignerFixture.reverseBaseSignature)).toBe(
      false,
    );

    expect(() => getStakeAddress(otherSignerFixture.frankenBaseSignature)).toThrow();
    expect(() => getStakeAddress(otherSignerFixture.missingAddressSignature)).toThrow();

    expect(getStakeAddress(testData.signature, testData.publicKey)).toBe(testData.stakeAddress);
    expect(() => getStakeAddress(testData.signature, otherSignerFixture.coseKey)).toThrow();
    expect(() => getStakeAddress(otherSignerFixture.spoofedStakeSignature, otherSignerFixture.coseKey)).toThrow();
  });

  test('should reject non-EdDSA COSE algorithm headers and trailing non-hex characters while supporting uppercase hex', () => {
    expect(
      verifyMessage(testData.publicKey.toUpperCase(), testData.message, testData.signature.toUpperCase()),
    ).toBe(true);

    // RFC 8152 allows omitting optional alg (label 3) in COSE_Key when kty=OKP and crv=Ed25519
    expect(
      verifyMessage(otherSignerFixture.coseKeyWithoutAlg, testData.message, otherSignerFixture.frankenBaseSignature),
    ).toBe(true);
    expect(getAddress(otherSignerFixture.coseKeyWithoutAlg)).toBe(getAddress(otherSignerFixture.coseKey));

    expect(
      verifyMessage(otherSignerFixture.coseKeyWrongAlg, testData.message, otherSignerFixture.frankenBaseSignature),
    ).toBe(false);
    expect(
      verifyMessage(otherSignerFixture.coseKey, testData.message, otherSignerFixture.wrongSignAlgSignature),
    ).toBe(false);
    expect(() => getAddress(otherSignerFixture.coseKeyWrongAlg)).toThrow();

    expect(() => verifyMessage(`${testData.publicKey}ZZZZ`, testData.message, testData.signature)).toThrow();
    expect(() => verifyMessage(testData.publicKey, testData.message, `${testData.signature}ZZZZ`)).toThrow();
    expect(() => getStakeAddress(`${testData.signature}ZZZZ`)).toThrow();
    expect(() => getAddress(`${testData.publicKey}ZZZZ`)).toThrow();
  });
});
