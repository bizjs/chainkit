import type { PublicKey } from '@mysten/sui/cryptography';
import { SuiGrpcClient } from '@mysten/sui/grpc';
import { Ed25519PublicKey } from '@mysten/sui/keypairs/ed25519';
import { publicKeyFromSuiBytes } from '@mysten/sui/verify';
import type { SuiNetwork } from '../types';

const SUI_NETWORKS: readonly string[] = ['mainnet', 'testnet', 'devnet'];

const SUI_FLAG_ED25519 = 0x00;
const SUI_FLAG_SECP256K1 = 0x01;
const SUI_FLAG_SECP256R1 = 0x02;

export function _parseHexBytes(hexInput: string): Uint8Array {
  if (typeof hexInput !== 'string') {
    throw new Error('Invalid public key input');
  }
  const normalized = hexInput.startsWith('0x') || hexInput.startsWith('0X') ? hexInput.slice(2) : hexInput;
  if (normalized.length === 0 || normalized.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(normalized)) {
    throw new Error('Invalid hex public key');
  }
  const bytes = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function _getSuiPublicKey(publicKey: string): PublicKey {
  const bytes = _parseHexBytes(publicKey);

  // Raw 32-byte Ed25519 public key (including keys whose first byte is 0x00)
  if (bytes.length === 32) {
    return new Ed25519PublicKey(bytes);
  }

  // Sui-flagged 33-byte Ed25519 public key (0x00 flag + 32-byte key)
  if (bytes.length === 33 && bytes[0] === SUI_FLAG_ED25519) {
    return publicKeyFromSuiBytes(bytes);
  }

  // Sui-flagged 34-byte Secp256k1 (0x01) or Secp256r1 (0x02) public key (1-byte flag + 33-byte compressed key)
  if (bytes.length === 34 && (bytes[0] === SUI_FLAG_SECP256K1 || bytes[0] === SUI_FLAG_SECP256R1)) {
    return publicKeyFromSuiBytes(bytes);
  }

  throw new Error(`Unsupported or invalid Sui public key length: ${bytes.length} bytes`);
}

/**
 * Create a gRPC client for a named network, or for a custom gRPC-web endpoint.
 * A custom endpoint is tagged as mainnet; the tag only affects chain identity, not reads.
 */
export function _getClient(clusterOrEndpoint: SuiNetwork | string = 'mainnet') {
  if (SUI_NETWORKS.includes(clusterOrEndpoint)) {
    const network = clusterOrEndpoint as SuiNetwork;
    return new SuiGrpcClient({ network, baseUrl: `https://fullnode.${network}.sui.io:443` });
  }
  return new SuiGrpcClient({ network: 'mainnet', baseUrl: clusterOrEndpoint });
}
