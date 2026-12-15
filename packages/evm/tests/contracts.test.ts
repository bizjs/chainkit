import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, test } from 'vitest';
import {
  createWalletClient,
  erc20Abi,
  http,
  recoverTransactionAddress,
  type Address,
  type Hex,
  type TransactionSerializedEIP1559,
  type WalletClient,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { mainnet, sepolia } from 'viem/chains';
import { ContractClientBase, ERC20ContractClient } from '../src';

class TestableERC20Client extends ContractClientBase<typeof erc20Abi> {
  constructor(options: Omit<ConstructorParameters<typeof ContractClientBase>[0], 'abi'>) {
    super({ ...options, abi: erc20Abi });
  }

  transferWithOptions(recipient: Address, amount: bigint, options?: { walletClient?: WalletClient; account?: Address }) {
    return this.simulateAndWriteContract(
      {
        functionName: 'transfer',
        args: [recipient, amount],
        ...(options?.account ? { account: options.account } : {}),
      },
      options?.walletClient ? { walletClient: options.walletClient } : undefined,
    );
  }
}

describe('contracts tests', () => {
  test('[CK-MED-03] should simulate and sign with the effective walletClient/account and reject chain mismatch', async () => {
    // Deterministic synthetic test-only accounts
    const accountA = privateKeyToAccount('0x1111111111111111111111111111111111111111111111111111111111111111');
    const accountB = privateKeyToAccount('0x2222222222222222222222222222222222222222222222222222222222222222');
    const recipient: Address = '0x3333333333333333333333333333333333333333';
    const tokenAddress: Address = '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238';
    const dummyTxHash: Hex = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

    let lastSimulatedFrom: string | undefined;
    let lastRawTx: Hex | undefined;

    const server = createServer(async (req, res) => {
      let body = '';
      for await (const chunk of req) body += chunk;
      const payload = JSON.parse(body);
      const requests = Array.isArray(payload) ? payload : [payload];

      const responses = requests.map((rpcReq) => {
        switch (rpcReq.method) {
          case 'eth_chainId':
            return { jsonrpc: '2.0', id: rpcReq.id, result: '0xaa36a7' }; // 11155111 (sepolia)
          case 'eth_call':
            lastSimulatedFrom = rpcReq.params?.[0]?.from;
            // ABI-encoded bool true
            return {
              jsonrpc: '2.0',
              id: rpcReq.id,
              result: '0x0000000000000000000000000000000000000000000000000000000000000001',
            };
          case 'eth_getTransactionCount':
            return { jsonrpc: '2.0', id: rpcReq.id, result: '0x1' };
          case 'eth_estimateGas':
            return { jsonrpc: '2.0', id: rpcReq.id, result: '0x5208' };
          case 'eth_gasPrice':
          case 'eth_maxPriorityFeePerGas':
            return { jsonrpc: '2.0', id: rpcReq.id, result: '0x3b9aca00' };
          case 'eth_getBlockByNumber':
            return {
              jsonrpc: '2.0',
              id: rpcReq.id,
              result: { baseFeePerGas: '0x3b9aca00', number: '0x1', timestamp: '0x65000000' },
            };
          case 'eth_sendRawTransaction':
            lastRawTx = rpcReq.params?.[0] as Hex;
            return { jsonrpc: '2.0', id: rpcReq.id, result: dummyTxHash };
          default:
            return { jsonrpc: '2.0', id: rpcReq.id, result: '0x0' };
        }
      });

      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(Array.isArray(payload) ? responses : responses[0]));
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    try {
      const { port } = server.address() as AddressInfo;
      const endpoint = `http://127.0.0.1:${port}`;

      const walletClientA = createWalletClient({ account: accountA, chain: sepolia, transport: http(endpoint) });
      const walletClientB = createWalletClient({ account: accountB, chain: sepolia, transport: http(endpoint) });
      const mainnetWalletClient = createWalletClient({ account: accountB, chain: mainnet, transport: http(endpoint) });

      // 1) Instance has default walletClientA, per-call override passes walletClientB:
      // BOTH eth_call simulation AND raw transaction signature MUST use accountB, NOT accountA!
      const clientWithA = new TestableERC20Client({
        chain: sepolia,
        contractAddress: tokenAddress,
        endpoint,
        walletClient: walletClientA,
      });

      await clientWithA.transferWithOptions(recipient, 100n, { walletClient: walletClientB });
      expect(lastSimulatedFrom?.toLowerCase()).toBe(accountB.address.toLowerCase());
      const signer1 = await recoverTransactionAddress({
        serializedTransaction: lastRawTx as TransactionSerializedEIP1559,
      });
      expect(signer1.toLowerCase()).toBe(accountB.address.toLowerCase());

      // 2) Instance has NO default walletClient, per-call options.walletClient is passed -> must succeed
      const clientWithoutDefault = new TestableERC20Client({
        chain: sepolia,
        contractAddress: tokenAddress,
        endpoint,
      });
      await expect(clientWithoutDefault.transferWithOptions(recipient, 50n)).rejects.toThrow(
        'Wallet client is not initialized',
      );
      await clientWithoutDefault.transferWithOptions(recipient, 50n, { walletClient: walletClientB });
      const signer2 = await recoverTransactionAddress({
        serializedTransaction: lastRawTx as TransactionSerializedEIP1559,
      });
      expect(signer2.toLowerCase()).toBe(accountB.address.toLowerCase());

      // 3) Chain mismatch on options.walletClient or setWalletClient must reject before broadcasting
      await expect(
        clientWithA.transferWithOptions(recipient, 10n, { walletClient: mainnetWalletClient }),
      ).rejects.toThrow(/chain/i);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });

  test('erc20 tests', async () => {
    // https://sepolia.etherscan.io/token/0x1c7d4b196cb0c7b01d743fbc6116a902379c7238
    const erc20_usdc = new ERC20ContractClient({
      chain: sepolia,
      contractAddress: '0x1c7d4b196cb0c7b01d743fbc6116a902379c7238',
    });

    const metadata = await erc20_usdc.tokenMetadata();

    const [name, symbol, totalSupply, decimals] = await Promise.all([
      erc20_usdc.name(),
      erc20_usdc.symbol(),
      erc20_usdc.totalSupply(),
      erc20_usdc.decimals(),
    ]);

    expect(metadata.name).toBe(name);
    expect(metadata.symbol).toBe(symbol);
    expect(metadata.totalSupply).toBe(totalSupply);
    expect(metadata.decimals).toBe(decimals);

    expect(metadata).toStrictEqual({ name: 'USDC', symbol: 'USDC', totalSupply: 411951814911779444n, decimals: 6 });
  });
});
