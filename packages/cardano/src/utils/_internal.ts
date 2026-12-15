import {
  Address,
  BaseAddress,
  EnterpriseAddress,
  PointerAddress,
  PublicKey,
  RewardAddress,
} from '@emurgo/cardano-serialization-lib-nodejs';
import { BigNum, type COSEKey, type COSESign1, Int, Label } from '@emurgo/cardano-message-signing-nodejs';
import { Buffer } from 'buffer';

const COSE_KTY_OKP = 1;
const COSE_ALG_EDDSA = -8;
const COSE_CRV_ED25519 = 6;

export function _parseHex(hex: string, label = 'hex string'): Buffer {
  if (typeof hex !== 'string' || hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error(`Invalid ${label}`);
  }
  return Buffer.from(hex, 'hex');
}

export function _bytesEqualConstantTime(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function _isEd25519CoseSign1(decoded: COSESign1): boolean {
  const headermap = decoded.headers().protected().deserialized_headers();
  return headermap.algorithm_id()?.as_int()?.as_i32() === COSE_ALG_EDDSA;
}

export function _extractEd25519PublicKey(coseKey: COSEKey): PublicKey | null {
  if (coseKey.key_type()?.as_int()?.as_i32() !== COSE_KTY_OKP) {
    return null;
  }
  const alg = coseKey.algorithm_id();
  if (alg !== undefined && alg.as_int()?.as_i32() !== COSE_ALG_EDDSA) {
    return null;
  }
  const crv = coseKey.header(Label.new_int(Int.new_negative(BigNum.from_str('1'))))?.as_int()?.as_i32();
  if (crv !== COSE_CRV_ED25519) {
    return null;
  }
  const pubKeyBytes = coseKey.header(Label.new_int(Int.new_negative(BigNum.from_str('2'))))?.as_bytes();
  if (!pubKeyBytes || pubKeyBytes.length !== 32) {
    return null;
  }
  return PublicKey.from_bytes(pubKeyBytes);
}

export function _extractProtectedAddress(decoded: COSESign1): Address | null {
  const headermap = decoded.headers().protected().deserialized_headers();
  const addressHeader = headermap.header(Label.new_text('address'));
  const addressBytes = addressHeader?.as_bytes();
  if (!addressBytes) {
    return null;
  }
  return Address.from_bytes(addressBytes);
}

/**
 * Per CIP-30 signData specification:
 * - Base, Enterprise, and Pointer addresses sign with the payment key.
 * - Reward (stake) addresses sign with the staking key.
 */
export function _doesPublicKeyMatchAddress(publicKey: PublicKey, addr: Address): boolean {
  const keyHashBytes = publicKey.hash().to_bytes();

  const rewardAddr = RewardAddress.from_address(addr);
  if (rewardAddr) {
    const stakeKeyHash = rewardAddr.payment_cred().to_keyhash();
    return stakeKeyHash !== undefined && _bytesEqualConstantTime(stakeKeyHash.to_bytes(), keyHashBytes);
  }

  const baseAddr = BaseAddress.from_address(addr);
  if (baseAddr) {
    const paymentKeyHash = baseAddr.payment_cred().to_keyhash();
    return paymentKeyHash !== undefined && _bytesEqualConstantTime(paymentKeyHash.to_bytes(), keyHashBytes);
  }

  const enterpriseAddr = EnterpriseAddress.from_address(addr);
  if (enterpriseAddr) {
    const paymentKeyHash = enterpriseAddr.payment_cred().to_keyhash();
    return paymentKeyHash !== undefined && _bytesEqualConstantTime(paymentKeyHash.to_bytes(), keyHashBytes);
  }

  const pointerAddr = PointerAddress.from_address(addr);
  if (pointerAddr) {
    const paymentKeyHash = pointerAddr.payment_cred().to_keyhash();
    return paymentKeyHash !== undefined && _bytesEqualConstantTime(paymentKeyHash.to_bytes(), keyHashBytes);
  }

  return false;
}

export function _message2Hex(message: string) {
  let messageHex = '';
  for (let i = 0, l = message.length; i < l; i++) {
    const charHex = message.charCodeAt(i).toString(16);
    messageHex += charHex;
  }
  return messageHex;
}
