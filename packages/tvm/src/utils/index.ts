import nacl from 'tweetnacl';
import { Address, WalletContractV3R1, WalletContractV3R2, WalletContractV4, WalletContractV5R1 } from '@ton/ton';
import { TVMWalletVersion } from '../constants';
import { _buildFullMessageForTonConnect, _tryGetTonWallet } from './_internal';

const naclVerify = nacl.sign.detached.verify;

export function verifyMessage(publicKey: string, message: string, signature: string): boolean {
  const finalMessage = Buffer.concat([
    Buffer.from([0xff, 0xff]),
    Buffer.from('ton-safe-sign-magic'),
    Buffer.from(message, 'utf8'),
  ]).toString('hex');

  return naclVerify(Buffer.from(finalMessage, 'hex'), Buffer.from(signature, 'hex'), Buffer.from(publicKey, 'hex'));
}

/**
 * Verify TonConnect signature offline against standard wallet stateInit (V3R1/V3R2/V4/V5R1).
 * Note: Domain/timestamp/payload checks and on-chain state checks (e.g. V5R1 disabled signature auth)
 * are the responsibility of the application layer.
 * @param publicKey
 * @param message
 * @param signature
 * @param address
 * @returns
 */
export async function verifyTonConnectMessage(
  publicKey: string,
  message: string,
  signature: string,
  address: string,
): Promise<boolean> {
  const publicKeyBuffer = Buffer.from(publicKey, 'hex');
  const wallet = _tryGetTonWallet(publicKeyBuffer, address);

  let parsed: any;
  try {
    parsed = JSON.parse(message);
  } catch {
    throw new Error('Invalid TonConnect message');
  }
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !Number.isInteger(parsed.timestamp) ||
    parsed.timestamp < 0 ||
    typeof parsed.payload !== 'string' ||
    typeof parsed.domain?.value !== 'string' ||
    !Number.isInteger(parsed.domain?.lengthBytes) ||
    parsed.domain.lengthBytes < 0
  ) {
    throw new Error('Invalid TonConnect message');
  }

  if (parsed.domain.lengthBytes !== Buffer.byteLength(parsed.domain.value, 'utf8')) {
    return false;
  }

  const fullMessageBuffer = _buildFullMessageForTonConnect(wallet.address, parsed);
  const sig = Buffer.from(signature, 'base64');

  return naclVerify(fullMessageBuffer, sig, publicKeyBuffer);
}

/**
 * Get TVM address from public key and wallet version
 * @param publicKey
 * @param walletVersion
 * @returns
 */
export function getAddressWithWalletVersion(publicKey: string, walletVersion: TVMWalletVersion): Address {
  const publicKeyBuffer = Buffer.from(publicKey, 'hex');

  let wallet: WalletContractV4 | WalletContractV5R1 | WalletContractV3R2 | WalletContractV3R1;
  if (walletVersion === TVMWalletVersion.V4) {
    wallet = WalletContractV4.create({ publicKey: publicKeyBuffer, workchain: 0 });
  } else if (walletVersion === TVMWalletVersion.V5R1) {
    wallet = WalletContractV5R1.create({ publicKey: publicKeyBuffer, workchain: 0 });
  } else if (walletVersion === TVMWalletVersion.V3R2) {
    wallet = WalletContractV3R2.create({ publicKey: publicKeyBuffer, workchain: 0 });
  } else if (walletVersion === TVMWalletVersion.V3R1) {
    wallet = WalletContractV3R1.create({ publicKey: publicKeyBuffer, workchain: 0 });
  } else {
    throw new Error('Invalid wallet version');
  }
  return wallet.address;
}

/**
 * Get wallet version from public key and address
 * @param publicKey
 * @param address
 * @returns
 */
export function getWalletVersion(publicKey: string, address: string): TVMWalletVersion {
  const wallet = _tryGetTonWallet(Buffer.from(publicKey, 'hex'), address);
  if (wallet instanceof WalletContractV4) {
    return TVMWalletVersion.V4;
  } else if (wallet instanceof WalletContractV5R1) {
    return TVMWalletVersion.V5R1;
  } else if (wallet instanceof WalletContractV3R1) {
    return TVMWalletVersion.V3R1;
  } else if (wallet instanceof WalletContractV3R2) {
    return TVMWalletVersion.V3R2;
  }
  throw new Error('Invalid wallet version');
}
