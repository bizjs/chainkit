import { constants, RpcProvider, type RpcProviderOptions } from 'starknet';

export function _getProvider(options: { network: constants.NetworkName; nodeUrl?: string }) {
  const rpcProviderOptions: RpcProviderOptions = { blockIdentifier: 'latest' };
  if (options.network === constants.NetworkName.SN_MAIN) {
    rpcProviderOptions.chainId = constants.StarknetChainId.SN_MAIN;
    rpcProviderOptions.nodeUrl = constants.NetworkName.SN_MAIN;
  } else if (options.network === constants.NetworkName.SN_SEPOLIA) {
    rpcProviderOptions.chainId = constants.StarknetChainId.SN_SEPOLIA;
    rpcProviderOptions.nodeUrl = constants.NetworkName.SN_SEPOLIA;
  } else {
    throw new Error('Invalid starknet network');
  }
  if (options.nodeUrl) {
    rpcProviderOptions.nodeUrl = options.nodeUrl;
  }

  const provider = new RpcProvider(rpcProviderOptions);
  return provider;
}
