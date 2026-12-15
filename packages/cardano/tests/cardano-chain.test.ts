import { describe, expect, test } from 'vitest';
import { getAddress, getStakeAddress, verifyMessage } from '../src';

describe('cardano-chain', () => {
  // Canonical CIP-8 / CIP-30 UTF-8 payload test vector (contains 5 newlines + UTF-8 Chinese characters)
  const testData = {
    message:
      '{\n  "statement": "Welcome to EthSign (Cardano UTF-8 验证)",\n  "domain": "localhost:3001",\n  "uri": "http://localhost:3001",\n  "nonce": "xmjx2jkyjl"\n}',
    publicKey: 'a40101032720062158206552218eba8c122e672c4a39109d881376d56dc5361dceedc44d08f8b4df4d08',
    signature:
      '84582aa201276761646472657373581de11328a9668f796e122086be0d1e9c3539554f33669097ed155d901284a166686173686564f458977b0a20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e202843617264616e6f205554462d3820e9aa8ce8af8129222c0a202022646f6d61696e223a20226c6f63616c686f73743a33303031222c0a202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222c0a2020226e6f6e6365223a2022786d6a78326a6b796a6c220a7d584048e02d940584b29cfa0d75610065d50a096d48400dc71bd6b2c1d36da69a571f1de2cdbb098127afee1afe7a3da5d63eb9f5b92f590f19e2f96ad6e298b42409',
    address: 'addr1vyfj32tx3aukuy3qs6lq685ux5u42nenv6gf0mg4tkgp9pq44cpj9',
    stakeAddress: 'stake1uyfj32tx3aukuy3qs6lq685ux5u42nenv6gf0mg4tkgp9pqflc8wh',
    testnetAddress: 'addr_test1vqfj32tx3aukuy3qs6lq685ux5u42nenv6gf0mg4tkgp9pqwavaaq',
    // Signed UTF-8 payload for '\n\x0b' (bytes [0x0a, 0x0b])
    controlCharsSignature:
      '84582aa201276761646472657373581de11328a9668f796e122086be0d1e9c3539554f33669097ed155d901284a166686173686564f4420a0b584076092a6c890f5841d72b398228c3a0bd6270062b569de45e4875ba89974442beb8d06140bfdae4a46834bd695bd1c2c881f60de21bf62e5e72e299ea85da650f',
  };

  test('should verify UTF-8 message (including odd newline count and non-ASCII chars) and get address', () => {
    const verified = verifyMessage(testData.publicKey, testData.message, testData.signature);
    expect(verified).toBe(true);

    const actualAddress = getAddress(testData.publicKey);
    expect(actualAddress).toBe(testData.address);

    const actualTestnetAddress = getAddress(testData.publicKey, 'testnet');
    expect(actualTestnetAddress).toBe(testData.testnetAddress);

    const actualStakeAddress = getStakeAddress(testData.signature);
    expect(actualStakeAddress).toBe(testData.stakeAddress);
  });

  test('[CK-MED-01] should encode control characters with leading zero and prevent hex concatenation collisions', () => {
    expect(verifyMessage(testData.publicKey, '\n\x0b', testData.controlCharsSignature)).toBe(true);
    expect(verifyMessage(testData.publicKey, '\u00ab', testData.controlCharsSignature)).toBe(false);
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
      '84582aa201276761646472657373581de11328a9668f796e122086be0d1e9c3539554f33669097ed155d901284a166686173686564f458977b0a20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e202843617264616e6f205554462d3820e9aa8ce8af8129222c0a202022646f6d61696e223a20226c6f63616c686f73743a33303031222c0a202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222c0a2020226e6f6e6365223a2022786d6a78326a6b796a6c220a7d584049f6dbb673138d9ba7acd2db16c2d306932a3a497b48745b7744cb7c5788b0bbdef20a521195e8e754451668bc7c34d1c7f21d9a7acb0ed1ab80a9daec74360f',
    missingAddressSignature:
      '8443a10127a166686173686564f458977b0a20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e202843617264616e6f205554462d3820e9aa8ce8af8129222c0a202022646f6d61696e223a20226c6f63616c686f73743a33303031222c0a202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222c0a2020226e6f6e6365223a2022786d6a78326a6b796a6c220a7d5840c0d188d46603307a24d38827a456391803f1fc5c61e228db1ae12b933ed4a5173a65f79b165db0094922dd33ffe54f05caa2405387a09f46836eb6dddd8c560a',
    frankenBaseSignature:
      '845846a2012767616464726573735839012c15385ea97df51d3fb1bb765f26dedaec8dcc5b6adc07eedd37891a1328a9668f796e122086be0d1e9c3539554f33669097ed155d901284a166686173686564f458977b0a20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e202843617264616e6f205554462d3820e9aa8ce8af8129222c0a202022646f6d61696e223a20226c6f63616c686f73743a33303031222c0a202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222c0a2020226e6f6e6365223a2022786d6a78326a6b796a6c220a7d5840529ed2f5f2a3e1d3c20e6bd3477dc06d2a7f3830a29d642f14039a259357eee3212ed1155be93d94dd3fec4031082011525aa5a689c4ab69a2e02d5bb1ecd00e',
    reverseBaseSignature:
      '845846a2012767616464726573735839011328a9668f796e122086be0d1e9c3539554f33669097ed155d9012842c15385ea97df51d3fb1bb765f26dedaec8dcc5b6adc07eedd37891aa166686173686564f458977b0a20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e202843617264616e6f205554462d3820e9aa8ce8af8129222c0a202022646f6d61696e223a20226c6f63616c686f73743a33303031222c0a202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222c0a2020226e6f6e6365223a2022786d6a78326a6b796a6c220a7d58405311686331f059afa0354550d70120d13c7cbc74078de077cc497e8539388c591e3688a43cacf4961df8455f721291c0067c6ad8225126d265e43e3cc141600e',
    coseKeyWrongAlg: 'a4010103262006215820f69b444d67cad0caa154195bcb0df98c895713ec553cd5789b8489d0d900f733',
    wrongSignAlgSignature:
      '84582aa201266761646472657373581de12c15385ea97df51d3fb1bb765f26dedaec8dcc5b6adc07eedd37891aa166686173686564f458977b0a20202273746174656d656e74223a202257656c636f6d6520746f204574685369676e202843617264616e6f205554462d3820e9aa8ce8af8129222c0a202022646f6d61696e223a20226c6f63616c686f73743a33303031222c0a202022757269223a2022687474703a2f2f6c6f63616c686f73743a33303031222c0a2020226e6f6e6365223a2022786d6a78326a6b796a6c220a7d5840b71cc89f31cf5c0c626dac652d4d09022f89eeec231478858f13133a5bc9835c17d41616778d77d5a36031179a32b83195d35d259907add1e7ee149bdc2b9c0b',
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
