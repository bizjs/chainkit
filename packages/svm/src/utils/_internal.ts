import { clusterApiUrl, Connection, PublicKey, type Cluster, type ParsedAccountData } from '@solana/web3.js';
import { ExtensionType, getExtensionData, getMint, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from '@solana/spl-token';

import { SplTokenVersion } from '../constants';
import type { SplTokenFullMetadata } from '../types';
import { unpack } from '@solana/spl-token-metadata';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { fetchMetadata, findMetadataPda } from '@metaplex-foundation/mpl-token-metadata';
import { publicKey } from '@metaplex-foundation/umi';

export async function _getTokenProgramAndParsedAccountData(conn: Connection, tokenAddress: string) {
  const tokenMintAddress = new PublicKey(tokenAddress);
  const parsedMintAccountInfo = await conn.getParsedAccountInfo(tokenMintAddress);
  const parsedMintAccountData = parsedMintAccountInfo.value?.data as ParsedAccountData;
  if (parsedMintAccountData?.program === SplTokenVersion.SplToken) {
    return {
      name: SplTokenVersion.SplToken,
      programId: TOKEN_PROGRAM_ID,
      parsedMintAccountData,
    };
  } else if (parsedMintAccountData?.program === SplTokenVersion.SplToken2022) {
    return {
      name: SplTokenVersion.SplToken2022,
      programId: TOKEN_2022_PROGRAM_ID,
      parsedMintAccountData,
    };
  }
  return null;
}

export function _getConnection(clusterOrEndpoint: Cluster | string | undefined) {
  let endpoint: string;
  try {
    endpoint = clusterApiUrl((clusterOrEndpoint as Cluster) ?? 'mainnet-beta');
  } catch {
    endpoint = clusterOrEndpoint as string;
  }

  const conn = new Connection(endpoint);
  return conn;
}

const SOLANA_OFFCHAIN_MAGIC = new Uint8Array([0xff, ...new TextEncoder().encode('solana offchain')]);

export function _bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function _extractSolanaOffchainPayload(messageBytes: Uint8Array, pubkeyBytes: Uint8Array): Uint8Array | null {
  if (messageBytes.length < 20 || pubkeyBytes.length !== 32) {
    return null;
  }
  if (!_bytesEqual(messageBytes.subarray(0, 16), SOLANA_OFFCHAIN_MAGIC) || messageBytes[16] !== 0) {
    return null;
  }

  // sRFC-00003 / Ledger v0 header: 32B appDomain + 1B format + 1B signerCount + signers + u16LE len + payload
  if (messageBytes.length >= 85 && messageBytes[49] <= 2 && messageBytes[50] >= 1) {
    const signerCount = messageBytes[50];
    const lenOffset = 51 + signerCount * 32;
    if (lenOffset + 2 <= messageBytes.length) {
      const msgLen = messageBytes[lenOffset] | (messageBytes[lenOffset + 1] << 8);
      if (lenOffset + 2 + msgLen === messageBytes.length) {
        let signerMatched = false;
        for (let i = 0; i < signerCount; i++) {
          const start = 51 + i * 32;
          if (_bytesEqual(messageBytes.subarray(start, start + 32), pubkeyBytes)) {
            signerMatched = true;
          }
        }
        return signerMatched ? messageBytes.subarray(lenOffset + 2) : null;
      }
    }
  }

  // Solana CLI v0 header: 1B format + u16LE len + payload
  if (messageBytes[17] <= 2) {
    const msgLen = messageBytes[18] | (messageBytes[19] << 8);
    if (20 + msgLen === messageBytes.length) {
      return messageBytes.subarray(20);
    }
  }

  return null;
}

function _parseSafeHttpsUrl(url: string, base?: URL): URL {
  const parsed = new URL(url, base);
  const host = parsed.hostname.replace(/\.$/, '');
  if (parsed.protocol !== 'https:' || /^(localhost|.*\.localhost|127\.|0\.0\.0\.0$|\[::1\]$)/i.test(host)) {
    throw new Error('Unsafe metadata URL');
  }
  return parsed;
}

export async function _fetchMetadataJson(url: string): Promise<{ description?: string; image?: string }> {
  try {
    const signal = AbortSignal.timeout(5_000);
    let current = _parseSafeHttpsUrl(url);

    for (let hop = 0; hop <= 3; hop++) {
      const res = await fetch(current.toString(), { redirect: 'manual', signal });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc || hop === 3) throw new Error('Invalid redirect');
        current = _parseSafeHttpsUrl(loc, current);
        continue;
      }
      if (!res.ok || Number(res.headers.get('content-length')) > 1_024 * 1_024) {
        throw new Error('Invalid metadata response');
      }
      const body: any = await res.json();
      return {
        description: typeof body?.description === 'string' ? body.description : undefined,
        image: typeof body?.image === 'string' ? body.image : undefined,
      };
    }
    throw new Error('Too many redirects');
  } catch {
    throw new Error('Failed to fetch metadata json');
  }
}

export async function _getSplToken2022Metadata(conn: Connection, tokenAddress: string): Promise<SplTokenFullMetadata> {
  const mintAddress = new PublicKey(tokenAddress);
  // 获取 mintInfo
  const mintInfo = await getMint(conn, mintAddress, 'confirmed', TOKEN_2022_PROGRAM_ID);

  const data = getExtensionData(ExtensionType.TokenMetadata, mintInfo.tlvData);
  const metadata = data ? unpack(data) : null;

  const fullMetadata: SplTokenFullMetadata = {
    supply: mintInfo.supply,
    decimals: mintInfo.decimals,
    address: mintAddress.toBase58(),
    mintAuthority: mintInfo.mintAuthority?.toBase58(),
    name: metadata?.name,
    symbol: metadata?.symbol,
    uri: metadata?.uri,
  };

  return fullMetadata;
}

export async function _getSplTokenMetadata(
  conn: Connection,
  tokenAddress: string,
  parsedMintAccountData: ParsedAccountData,
): Promise<SplTokenFullMetadata> {
  const umi = createUmi(conn);
  const metadataPda = findMetadataPda(umi, {
    mint: publicKey(tokenAddress),
  });
  const metadata = await fetchMetadata(umi, metadataPda);

  const info = parsedMintAccountData?.parsed.info;

  const fullMetadata: SplTokenFullMetadata = {
    supply: BigInt(info.supply),
    decimals: info.decimals,
    address: tokenAddress,
    mintAuthority: info.mintAuthority,
    name: metadata?.name,
    symbol: metadata?.symbol,
    uri: metadata?.uri,
  };

  return fullMetadata;
}
