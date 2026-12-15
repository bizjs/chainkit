import { COSESign1, COSEKey } from '@emurgo/cardano-message-signing-nodejs';
import {
  Ed25519Signature,
  EnterpriseAddress,
  NetworkInfo,
  Credential,
  RewardAddress,
} from '@emurgo/cardano-serialization-lib-nodejs';
import { Buffer } from 'buffer';
import {
  _doesPublicKeyMatchAddress,
  _extractEd25519PublicKey,
  _extractProtectedAddress,
  _isEd25519CoseSign1,
  _message2Hex,
  _parseHex,
} from './_internal';

/**
 * Verify message with signature
 * https://developers.cardano.org/docs/integrate-cardano/user-wallet-authentication#back-end
 * @param key
 * @param message
 * @param signature
 * @returns
 */
export function verifyMessage(key: string, message: string, signature: string): boolean {
  const decoded = COSESign1.from_bytes(_parseHex(signature, 'signature'));
  const keyBytes = COSEKey.from_bytes(_parseHex(key, 'COSE_Key'));

  if (!_isEd25519CoseSign1(decoded)) {
    return false;
  }

  // verify message match
  const payload = decoded.payload();
  if (!payload) {
    return false;
  }
  const actualMessageHex = Buffer.from(payload).toString('hex');
  const expectMessageHex = _message2Hex(message);
  if (actualMessageHex !== expectMessageHex) {
    return false;
  }

  // extract and validate Ed25519 public key from COSE_Key
  const publicKey = _extractEd25519PublicKey(keyBytes);
  if (!publicKey) {
    return false;
  }

  // verify protected header address binds to COSE_Key public key
  const headerAddress = _extractProtectedAddress(decoded);
  if (!headerAddress || !_doesPublicKeyMatchAddress(publicKey, headerAddress)) {
    return false;
  }

  // verify cryptographic signature
  const sig = Ed25519Signature.from_bytes(decoded.signature());
  const receivedData = decoded.signed_data().to_bytes();
  return publicKey.verify(receivedData, sig);
}

/**
 * Get stake address from signature (and optionally verify cryptographic binding against COSE_Key)
 * @param signature
 * @param key optional COSE_Key hex to verify cryptographic binding
 * @returns
 */
export function getStakeAddress(signature: string, key?: string): string {
  const decoded = COSESign1.from_bytes(_parseHex(signature, 'signature'));
  const headerAddress = _extractProtectedAddress(decoded);
  if (!headerAddress) {
    throw new Error('Missing address in signature protected header');
  }

  const rewardAddr = RewardAddress.from_address(headerAddress);
  if (!rewardAddr || !rewardAddr.payment_cred().to_keyhash()) {
    throw new Error('Signature protected header address is not a stake address');
  }

  if (key !== undefined) {
    if (!_isEd25519CoseSign1(decoded)) {
      throw new Error('Invalid COSE_Sign1 algorithm');
    }
    const keyBytes = COSEKey.from_bytes(_parseHex(key, 'COSE_Key'));
    const publicKey = _extractEd25519PublicKey(keyBytes);
    if (!publicKey) {
      throw new Error('Invalid Ed25519 COSE_Key');
    }
    const sig = Ed25519Signature.from_bytes(decoded.signature());
    const isVerified = publicKey.verify(decoded.signed_data().to_bytes(), sig);
    if (!isVerified || !_doesPublicKeyMatchAddress(publicKey, headerAddress)) {
      throw new Error('COSE_Key or signature does not match stake address');
    }
  }

  return rewardAddr.to_address().to_bech32();
}

/**
 * Get address from public key
 * @param key
 * @param addressFormat
 * @returns
 */
export function getAddress(key: string, addressFormat: 'mainnet' | 'testnet' = 'mainnet'): string {
  const keyBytes = COSEKey.from_bytes(_parseHex(key, 'COSE_Key'));
  const pubKey = _extractEd25519PublicKey(keyBytes);
  if (!pubKey) {
    throw new Error('Invalid Ed25519 COSE_Key');
  }

  let enterpriseAddress: EnterpriseAddress;
  if (addressFormat === 'mainnet') {
    enterpriseAddress = EnterpriseAddress.new(
      NetworkInfo.mainnet().network_id(),
      Credential.from_keyhash(pubKey.hash()),
    );
  } else if (addressFormat === 'testnet') {
    enterpriseAddress = EnterpriseAddress.new(
      NetworkInfo.testnet_preprod().network_id(),
      Credential.from_keyhash(pubKey.hash()),
    );
  } else {
    throw new Error('Invalid address format');
  }

  return enterpriseAddress.to_address().to_bech32();
}
