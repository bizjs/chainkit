import { Contract, typedData, constants, shortString } from 'starknet';
import { AccountABI } from './AccountABI';
import { _getProvider } from './_internal';

export class StarknetAccountNotFoundError extends Error {
  constructor(message: string) {
    super(message);
  }
}

function _normalizeStarknetChainId(rawChainId: unknown): bigint | null {
  if (typeof rawChainId === 'number' || typeof rawChainId === 'bigint') {
    return BigInt(rawChainId);
  }
  if (typeof rawChainId !== 'string' || rawChainId.length === 0) {
    return null;
  }
  if (/^0x[0-9a-fA-F]+$/.test(rawChainId) || /^\d+$/.test(rawChainId)) {
    return BigInt(rawChainId);
  }
  try {
    return BigInt(shortString.encodeShortString(rawChainId));
  } catch {
    return null;
  }
}

export async function verifyMessage(
  publicKey: string,
  message: string,
  signature: string,
  options: {
    network: constants.NetworkName;
    nodeUrl?: string;
  },
): Promise<boolean> {
  const provider = _getProvider(options);
  const expectedChainId =
    options.network === constants.NetworkName.SN_MAIN
      ? constants.StarknetChainId.SN_MAIN
      : constants.StarknetChainId.SN_SEPOLIA;

  let parsedMessage: any;
  try {
    parsedMessage = JSON.parse(message);
  } catch {
    throw new Error('Invalid typed data');
  }
  if (!parsedMessage || typeof parsedMessage !== 'object' || Array.isArray(parsedMessage)) {
    throw new Error('Invalid typed data');
  }

  const actualChainId = _normalizeStarknetChainId(parsedMessage.domain?.chainId);
  if (actualChainId === null || actualChainId !== BigInt(expectedChainId)) {
    return false;
  }

  const contractAccount = new Contract(AccountABI, publicKey, provider);

  let verified: boolean;
  try {
    const msgHash = typedData.getMessageHash(parsedMessage, publicKey);
    const result: bigint | { isValid: bigint } = await contractAccount.is_valid_signature(
      msgHash,
      String(signature || '').split(','),
    );
    if (typeof result === 'bigint') {
      verified = result > 0;
    } else {
      verified = result.isValid > 0;
    }
  } catch (err: any) {
    if (String(err?.message || '').includes('Contract not found')) {
      throw new StarknetAccountNotFoundError('Account contract not found on starknet');
    }
    throw err;
  }
  return verified;
}
