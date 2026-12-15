import { verifyPersonalMessageSignature } from '@mysten/sui/verify';
import type { SuiClientTypes } from '@mysten/sui/client';
import { _getClient, _getSuiPublicKey } from './_internal';
import type { FetchTokenMetadataOptions } from '../types';

/**
 * Verify message with public key and signature
 * @param publicKeyHex public key, not address, hex format
 * @param message
 * @param signatureBase64
 * @returns
 */
export async function verifyMessage(publicKeyHex: string, message: string, signatureBase64: string): Promise<boolean> {
  const expectAddress = getDerivedAddress(publicKeyHex);
  const pk = await verifyPersonalMessageSignature(new TextEncoder().encode(message), signatureBase64, {
    address: expectAddress,
  });
  return pk.verifyAddress(expectAddress);
}

export async function verifyMessageWithAddress(
  address: string,
  message: string,
  signatureBase64: string,
): Promise<boolean> {
  const pk = await verifyPersonalMessageSignature(new TextEncoder().encode(message), signatureBase64, {
    address,
  });
  return pk.verifyAddress(address);
}

/**
 * Get derived address from public key
 * @param publicKey
 * @returns
 */
export function getDerivedAddress(publicKey: string): string {
  const pubKey = _getSuiPublicKey(publicKey);
  return pubKey.toSuiAddress();
}

export async function fetchTokenMetadata(
  coinType: string,
  options?: FetchTokenMetadataOptions,
): Promise<SuiClientTypes.CoinMetadata> {
  const client = _getClient(options?.clusterOrEndpoint);

  const { coinMetadata } = await client.getCoinMetadata({ coinType });
  if (!coinMetadata) {
    throw new Error(`No metadata found for coin: ${coinType}`);
  }
  return coinMetadata;
}
