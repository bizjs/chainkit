import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ACCOUNT_SIZE, ExtensionType, MintLayout, TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { pack } from '@solana/spl-token-metadata';
import { PublicKey } from '@solana/web3.js';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fetchTokenMetadata, verifyMessage, verifyOffchainMessage } from '../src';

const TEST_MINT_PUBKEY = new PublicKey('6Akozr9epukDjDdgTqz1npeEVCC2KVUywDDzEw7ate4');

function buildToken2022MintBuffer(metadata?: { name: string; symbol: string; uri: string }): Buffer {
  if (!metadata) {
    const buf = Buffer.alloc(MintLayout.span, 0);
    MintLayout.encode(
      {
        mintAuthorityOption: 1,
        mintAuthority: TEST_MINT_PUBKEY,
        supply: 1_000_000n,
        decimals: 6,
        isInitialized: true,
        freezeAuthorityOption: 0,
        freezeAuthority: PublicKey.default,
      },
      buf,
    );
    return buf;
  }

  const metaBytes = pack({
    updateAuthority: TEST_MINT_PUBKEY,
    mint: TEST_MINT_PUBKEY,
    name: metadata.name,
    symbol: metadata.symbol,
    uri: metadata.uri,
    additionalMetadata: [],
  });
  const buf = Buffer.alloc(ACCOUNT_SIZE + 1 + 4 + metaBytes.length, 0);
  MintLayout.encode(
    {
      mintAuthorityOption: 1,
      mintAuthority: TEST_MINT_PUBKEY,
      supply: 1_000_000n,
      decimals: 6,
      isInitialized: true,
      freezeAuthorityOption: 0,
      freezeAuthority: PublicKey.default,
    },
    buf,
  );
  buf[ACCOUNT_SIZE] = 1; // AccountType.Mint
  buf.writeUInt16LE(ExtensionType.TokenMetadata, ACCOUNT_SIZE + 1);
  buf.writeUInt16LE(metaBytes.length, ACCOUNT_SIZE + 3);
  Buffer.from(metaBytes).copy(buf, ACCOUNT_SIZE + 5);
  return buf;
}

async function startMockSolanaRpc(mintBuffer: Buffer): Promise<{ server: Server; endpoint: string }> {
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const rpcReq = JSON.parse(body);
    const encoding = rpcReq.params?.[1]?.encoding;

    res.setHeader('Content-Type', 'application/json');
    if (encoding === 'jsonParsed') {
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id: rpcReq.id,
          result: {
            context: { slot: 1 },
            value: {
              data: {
                program: 'spl-token-2022',
                parsed: { info: { decimals: 6, supply: '1000000' }, type: 'mint' },
                space: mintBuffer.length,
              },
              executable: false,
              lamports: 1_000_000,
              owner: TOKEN_2022_PROGRAM_ID.toBase58(),
              rentEpoch: 0,
            },
          },
        }),
      );
      return;
    }

    res.end(
      JSON.stringify({
        jsonrpc: '2.0',
        id: rpcReq.id,
        result: {
          context: { slot: 1 },
          value: {
            data: [mintBuffer.toString('base64'), 'base64'],
            executable: false,
            lamports: 1_000_000,
            owner: TOKEN_2022_PROGRAM_ID.toBase58(),
            rentEpoch: 0,
          },
        },
      }),
    );
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { server, endpoint: `http://127.0.0.1:${port}` };
}

async function closeServer(server: Server) {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}

describe('solana-chain', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const testData = {
    message: 'Welcome to EthSign',
    publicKey: '6Akozr9epukDjDdgTqz1npeEVCC2KVUywDDzEw7ate4',
    signature: '4KAxMirt5LNzc2XnQmZDb1qH9mtrTCgmKRVSmMiioqnswpNZosPSPM7dRspALZeRYa8Vr9iAykZ4ebD4gB66TvK4',
    address: '6Akozr9epukDjDdgTqz1npeEVCC2KVUywDDzEw7ate4',
  };
  const testDataOffchain = {
    message:
      'T99JCTWEnhwZvvtaS8WkmA7iyBotznySWhWd8AT9XnT73jkpmGqdvhfq96LcAbTRKFFY9q9m6wb3iRYU67PJ3DNUjccqBEVDBS2E1RR9K2tDcAUxc1PhAiioNRDBgqz8Ypb6J6MCZLS2MKk1hVyjj1di48BRurf9daq9bQWP8iJyxZC',
    publicKey: 'DHkShujkB7N3WVpCeQqy8iRLVxRdv1uAUTpceMmjmrP2',
    signature: '49z2hL5zMQzzkFtaRspE1JhhvxBE5rrx62JbWx7nkCpMoMVHQm25xExsDYR65htmuqtwBxsygcYc1WEooQw8DvHY',
  };

  test('should verify message and get address', async () => {
    const verified = await verifyMessage(testData.publicKey, testData.message, testData.signature);
    expect(verified).toBe(true);

    expect(testData.publicKey).toBe(testData.address);
  });

  test('should throw error if data invalid', async () => {
    await expect(verifyMessage('0xpublic', testData.message, testData.signature)).rejects.toThrow();
    await expect(verifyMessage(testData.publicKey, testData.message, '11111')).rejects.toThrow();
    await expect(verifyMessage(testData.publicKey, 'xxxx', testData.signature)).resolves.toBe(false);
  });

  test('should verify offchain message', async () => {
    const verified = await verifyOffchainMessage(
      testDataOffchain.publicKey,
      testDataOffchain.message,
      testDataOffchain.signature,
    );
    expect(verified).toBe(true);
  });

  test('[CK-HIGH-03] should reject non-offchain Solana messages (onchain tx replay) and mismatched header signers', async () => {
    const fixture = {
      publicKey: '8GpU2YfBPRG4uuLWT4Ni1XE8Kobf9K6nXT9pCTyc9YaC',
      fakeOnchainTxMsg: '49x6PKKitgieskFqdhm6vFLrxoBPz63ekZxDC4MC9TeQXtMrgL7vngD3MnR55FCTgiDST',
      fakeOnchainTxSig: '2mRn5V77ypFQSubL9B1gdPdZ2afGU4vq7YY9Y2Yqg8jK2TQonUXfDZpY1TgE88qCFWR4NsMi17sGFqst72GFhwb1',
      mismatchedSignerMsg:
        'NpcXNZL979mM2Ejk5ZnneMALWkzjCvPJku624oJyvMcBL6mr7qJUSR6jKZ1gWYtrSxcyV8426QLutrvyaPpsfXuDoJdrZ74qtsVXP3j8Z2gGNJPtxydQpGyKr46XzqHjJdYxQRrpvzYoq6UXF',
      mismatchedSignerSig: '4617byeZu5axcYCisSgqtzTZesDx7h8Da7F8wquyTYk8EfYwcQG5XBBTVRxsrrXfxAF9HaUipfzYZaTvDv9ZefCn',
      cliMsg: 'y2LQT9dJQaKg7WFxCJ2igyj6iijfGFfUcFVuQAydxJ1KrvEgsqa45dgR',
      cliSig: '5Jk3ZQ8PRsiGd1UXaU6UvPxf1VeuxxiwBiQFNBNYR35jjyKxBksTu2bLfLNo34cJeUMDuvUhxinqmfZF7BMWHnnj',
    };

    await expect(
      verifyOffchainMessage(fixture.publicKey, fixture.fakeOnchainTxMsg, fixture.fakeOnchainTxSig),
    ).resolves.toBe(false);

    await expect(
      verifyOffchainMessage(fixture.publicKey, fixture.mismatchedSignerMsg, fixture.mismatchedSignerSig),
    ).resolves.toBe(false);

    await expect(verifyOffchainMessage(fixture.publicKey, fixture.cliMsg, fixture.cliSig)).resolves.toBe(true);
  });

  test('should reject Solana System Program (PublicKey.default) zero-key forgery in verifyOffchainMessage', async () => {
    await expect(
      verifyOffchainMessage(
        '11111111111111111111111111111111',
        'QHhbVuVoGERBS2yHC7qukPPg2y6Wc8yT9',
        '1111111111111111111111111111111111111111111111111111111111111111',
      ),
    ).resolves.toBe(false);
  });

  describe('fetchTokenMetadata offchain security [CK-HIGH-02]', () => {
    test('should skip offchain fetch when mint has no TokenMetadata extension or empty/null-padded uri', async () => {
      const realFetch = globalThis.fetch;
      const externalFetchCalls: string[] = [];
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (urlStr.startsWith('http://127.0.0.1:')) {
          return realFetch(input, init);
        }
        externalFetchCalls.push(urlStr);
        throw new Error(`Unexpected external fetch: ${urlStr}`);
      });

      const rpcNoExt = await startMockSolanaRpc(buildToken2022MintBuffer());
      try {
        const meta = await fetchTokenMetadata(TEST_MINT_PUBKEY.toBase58(), {
          clusterOrEndpoint: rpcNoExt.endpoint,
          fetchOffchainMetadata: true,
        });
        expect(meta).toMatchObject({
          address: TEST_MINT_PUBKEY.toBase58(),
          decimals: 6,
          supply: 1_000_000n,
          uri: undefined,
        });
        expect(externalFetchCalls).toHaveLength(0);
      } finally {
        await closeServer(rpcNoExt.server);
      }

      const rpcNullUri = await startMockSolanaRpc(
        buildToken2022MintBuffer({ name: 'NullUri', symbol: 'NUL', uri: '\0\0\0   \0' }),
      );
      try {
        const meta = await fetchTokenMetadata(TEST_MINT_PUBKEY.toBase58(), {
          clusterOrEndpoint: rpcNullUri.endpoint,
          fetchOffchainMetadata: true,
        });
        expect(meta?.name).toBe('NullUri');
        expect(externalFetchCalls).toHaveLength(0);
      } finally {
        await closeServer(rpcNullUri.server);
      }
    });

    test('should trim trailing null bytes and follow safe HTTPS redirects (e.g. Arweave gateway)', async () => {
      const realFetch = globalThis.fetch;
      const requestedUrls: Array<{ url: string; redirect?: RequestInit['redirect'] }> = [];
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (urlStr.startsWith('http://127.0.0.1:')) {
          return realFetch(input, init);
        }
        requestedUrls.push({ url: urlStr, redirect: init?.redirect });
        if (urlStr === 'https://arweave.net/tx123') {
          return new Response(null, {
            status: 302,
            headers: { Location: 'https://sandbox.arweave.net/tx123' },
          });
        }
        if (urlStr === 'https://sandbox.arweave.net/tx123') {
          return new Response(
            JSON.stringify({ description: 'Arweave Token', image: 'https://arweave.net/tx123.png' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        throw new Error(`Unexpected URL: ${urlStr}`);
      });

      const rpc = await startMockSolanaRpc(
        buildToken2022MintBuffer({ name: 'ArToken', symbol: 'ART', uri: 'https://arweave.net/tx123\0\0\0' }),
      );
      try {
        const meta = await fetchTokenMetadata(TEST_MINT_PUBKEY.toBase58(), {
          clusterOrEndpoint: rpc.endpoint,
          fetchOffchainMetadata: true,
        });
        expect(meta?.description).toBe('Arweave Token');
        expect(meta?.image).toBe('https://arweave.net/tx123.png');
        expect(requestedUrls).toEqual([
          { url: 'https://arweave.net/tx123', redirect: 'manual' },
          { url: 'https://sandbox.arweave.net/tx123', redirect: 'manual' },
        ]);
      } finally {
        await closeServer(rpc.server);
      }
    });

    test('should block non-HTTPS schemes, localhost/loopback targets, and HTTPS-to-HTTP downgrade redirects', async () => {
      const realFetch = globalThis.fetch;
      const externalFetchCalls: string[] = [];
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (urlStr.startsWith('http://127.0.0.1:')) {
          return realFetch(input, init);
        }
        externalFetchCalls.push(urlStr);
        if (urlStr === 'https://public.example.com/redirect-imds') {
          return new Response(null, {
            status: 302,
            headers: { Location: 'http://169.254.169.254/latest/meta-data/' },
          });
        }
        if (urlStr === 'https://public.example.com/redirect-localhost') {
          return new Response(null, {
            status: 302,
            headers: { Location: 'https://127.0.0.1:8443/secret.json' },
          });
        }
        return new Response(JSON.stringify({ description: 'leaked', image: 'https://example.com/a.png' }), {
          status: 200,
        });
      });

      const forbiddenUris = [
        'http://arweave.net/tx123',
        'http://169.254.169.254/latest/meta-data/',
        'file:///etc/passwd',
        'data:application/json,{"description":"inline"}',
        'https://localhost/meta.json',
        'https://sub.localhost/meta.json',
        'https://127.0.0.1/meta.json',
        'https://2130706433/meta.json',
        'https://0.0.0.0/meta.json',
        'https://[::1]/meta.json',
      ];

      for (const badUri of forbiddenUris) {
        const rpc = await startMockSolanaRpc(
          buildToken2022MintBuffer({ name: 'Bad', symbol: 'BAD', uri: badUri }),
        );
        try {
          await expect(
            fetchTokenMetadata(TEST_MINT_PUBKEY.toBase58(), {
              clusterOrEndpoint: rpc.endpoint,
              fetchOffchainMetadata: true,
            }),
          ).rejects.toThrow('Failed to fetch metadata json');
        } finally {
          await closeServer(rpc.server);
        }
      }
      expect(externalFetchCalls).toEqual([]);

      for (const redirectUri of [
        'https://public.example.com/redirect-imds',
        'https://public.example.com/redirect-localhost',
      ]) {
        const redirectRpc = await startMockSolanaRpc(
          buildToken2022MintBuffer({ name: 'RedirectBad', symbol: 'RBD', uri: redirectUri }),
        );
        try {
          await expect(
            fetchTokenMetadata(TEST_MINT_PUBKEY.toBase58(), {
              clusterOrEndpoint: redirectRpc.endpoint,
              fetchOffchainMetadata: true,
            }),
          ).rejects.toThrow('Failed to fetch metadata json');
        } finally {
          await closeServer(redirectRpc.server);
        }
      }
      expect(externalFetchCalls).toEqual([
        'https://public.example.com/redirect-imds',
        'https://public.example.com/redirect-localhost',
      ]);
    });

    test('should reject non-2xx responses, oversized Content-Length responses, and timed-out requests', async () => {
      const realFetch = globalThis.fetch;

      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (urlStr.startsWith('http://127.0.0.1:')) {
          return realFetch(input, init);
        }
        if (urlStr === 'https://cdn.example.com/http-500.json') {
          return new Response(JSON.stringify({ description: 'Internal Error', image: 'https://example.com/e.png' }), {
            status: 500,
          });
        }
        if (urlStr === 'https://cdn.example.com/oversized-header.json') {
          return new Response(JSON.stringify({ description: 'too big' }), {
            status: 200,
            headers: { 'Content-Length': String(2 * 1024 * 1024) },
          });
        }
        if (urlStr === 'https://cdn.example.com/hang.json') {
          return await new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('The operation was aborted.', 'AbortError'));
            });
          });
        }
        throw new Error(`Unexpected URL: ${urlStr}`);
      });

      for (const uri of [
        'https://cdn.example.com/http-500.json',
        'https://cdn.example.com/oversized-header.json',
      ]) {
        const rpc = await startMockSolanaRpc(buildToken2022MintBuffer({ name: 'DoS', symbol: 'DOS', uri }));
        try {
          await expect(
            fetchTokenMetadata(TEST_MINT_PUBKEY.toBase58(), {
              clusterOrEndpoint: rpc.endpoint,
              fetchOffchainMetadata: true,
            }),
          ).rejects.toThrow('Failed to fetch metadata json');
        } finally {
          await closeServer(rpc.server);
        }
      }

      const hangRpc = await startMockSolanaRpc(
        buildToken2022MintBuffer({ name: 'Hang', symbol: 'HNG', uri: 'https://cdn.example.com/hang.json' }),
      );
      const realSignalTimeout = AbortSignal.timeout;
      const timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockImplementationOnce(() => realSignalTimeout(20));
      try {
        await expect(
          fetchTokenMetadata(TEST_MINT_PUBKEY.toBase58(), {
            clusterOrEndpoint: hangRpc.endpoint,
            fetchOffchainMetadata: true,
          }),
        ).rejects.toThrow('Failed to fetch metadata json');
        expect(timeoutSpy).toHaveBeenCalledWith(5_000);
      } finally {
        await closeServer(hangRpc.server);
      }
    });

    test('should ignore non-string metadata fields while preserving valid string image URIs (including data:image and ipfs)', async () => {
      const realFetch = globalThis.fetch;
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (urlStr.startsWith('http://127.0.0.1:')) {
          return realFetch(input, init);
        }
        if (urlStr === 'https://cdn.example.com/non-string.json') {
          return new Response(JSON.stringify({ description: { bad: true }, image: ['not-string'] }), { status: 200 });
        }
        if (urlStr === 'https://cdn.example.com/data-image.json') {
          return new Response(
            JSON.stringify({ description: 'Inline SVG', image: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }),
            { status: 200 },
          );
        }
        throw new Error(`Unexpected URL: ${urlStr}`);
      });

      const rpcNonString = await startMockSolanaRpc(
        buildToken2022MintBuffer({ name: 'Obj', symbol: 'OBJ', uri: 'https://cdn.example.com/non-string.json' }),
      );
      try {
        const meta = await fetchTokenMetadata(TEST_MINT_PUBKEY.toBase58(), {
          clusterOrEndpoint: rpcNonString.endpoint,
          fetchOffchainMetadata: true,
        });
        expect(meta?.description).toBeUndefined();
        expect(meta?.image).toBeUndefined();
      } finally {
        await closeServer(rpcNonString.server);
      }

      const rpcDataImage = await startMockSolanaRpc(
        buildToken2022MintBuffer({ name: 'Svg', symbol: 'SVG', uri: 'https://cdn.example.com/data-image.json' }),
      );
      try {
        const meta = await fetchTokenMetadata(TEST_MINT_PUBKEY.toBase58(), {
          clusterOrEndpoint: rpcDataImage.endpoint,
          fetchOffchainMetadata: true,
        });
        expect(meta?.description).toBe('Inline SVG');
        expect(meta?.image).toBe('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=');
      } finally {
        await closeServer(rpcDataImage.server);
      }
    });
  });
});
