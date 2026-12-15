import { Contract, typedData, constants, shortString } from 'starknet';
import { AccountABI } from './AccountABI';
import { _getProvider } from './_internal';

export class StarknetAccountNotFoundError extends Error {
  constructor(message: string) {
    super(message);
  }
}

const SNIP6_VALID = 0x56414c4944n; // shortString.encodeShortString('VALID')
const CAIRO0_VALID = 1n;
const INVALID_SIG_REVERT_PATTERNS = [
  'argent/invalid-signature',
  'is invalid, with respect to the public key',
  'INVALID_SIG',
];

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

  const contractAccount = new Contract({
    abi: AccountABI,
    address: publicKey,
    providerOrAccount: provider,
  });

  let verified: boolean;
  try {
    const msgHash = typedData.getMessageHash(parsedMessage, publicKey);
    const result: bigint | { isValid: bigint } = await contractAccount.is_valid_signature(
      msgHash,
      String(signature || '').split(','),
    );
    const rawValue = typeof result === 'bigint' ? result : result?.isValid;
    verified = rawValue === SNIP6_VALID || rawValue === CAIRO0_VALID;
  } catch (err: any) {
    const errText = `${err?.message || ''} ${JSON.stringify(err?.baseError?.data ?? err?.data ?? '')}`;
    if (errText.includes('Contract not found')) {
      throw new StarknetAccountNotFoundError('Account contract not found on starknet');
    }
    if (INVALID_SIG_REVERT_PATTERNS.some((pattern) => errText.includes(pattern))) {
      return false;
    }
    throw err;
  }
  return verified;
}
