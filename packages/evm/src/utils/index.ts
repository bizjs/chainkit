import { type Address, type Hex, verifyTypedData, verifyMessage as viem_verifyMessage } from 'viem';

export async function verifyMessage(address: Address, message: string, signature: Hex): Promise<boolean> {
  return viem_verifyMessage({ address, message, signature });
}

export async function verifyEIP712Message(address: Address, message: string, signature: Hex): Promise<boolean> {
  let typedData: any;
  try {
    typedData = JSON.parse(message);
  } catch {
    throw new Error('Invalid typed data');
  }
  if (!typedData || typeof typedData !== 'object' || Array.isArray(typedData)) {
    throw new Error('Invalid typed data');
  }

  return verifyTypedData({
    address,
    domain: typedData.domain,
    types: typedData.types,
    primaryType: typedData.primaryType,
    message: typedData.message,
    signature,
  });
}

export async function getBalance() {}

export async function getTokenBalance() {}

export async function getTokenDecimals() {}

export async function getTokenInfo() {}
