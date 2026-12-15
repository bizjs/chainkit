import * as tinysecp from 'tiny-secp256k1';
import * as bitcoinjsLib from 'bitcoinjs-lib';
import { type ECPairAPI, ECPairFactory } from 'ecpair';

let initResult: { ecpair: ECPairAPI } | null = null;

export function _initBitconjsLibAndEccLib() {
  if (!initResult) {
    bitcoinjsLib.initEccLib(tinysecp);
    const ecpair = ECPairFactory(tinysecp);
    initResult = { ecpair };
  }
  return initResult;
}

function _bytesEqualConstantTime(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function _parseHexPublicKey(pubkey: string): Buffer {
  if (typeof pubkey !== 'string' || pubkey.length === 0 || pubkey.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(pubkey)) {
    throw new Error('Invalid hex public key');
  }
  return Buffer.from(pubkey, 'hex');
}

function _readCompactSize(buffer: Buffer, offset: number): { value: number; bytesRead: number } {
  if (offset >= buffer.length) {
    throw new Error('Invalid signature: unexpected end of witness stack');
  }
  const first = buffer[offset];
  if (first < 0xfd) {
    return { value: first, bytesRead: 1 };
  }
  if (first === 0xfd) {
    if (offset + 3 > buffer.length) {
      throw new Error('Invalid signature: truncated varint in witness stack');
    }
    const value = buffer.readUInt16LE(offset + 1);
    if (value < 0xfd) {
      throw new Error('Invalid signature: non-canonical varint in witness stack');
    }
    return { value, bytesRead: 3 };
  }
  if (first === 0xfe) {
    if (offset + 5 > buffer.length) {
      throw new Error('Invalid signature: truncated varint in witness stack');
    }
    const value = buffer.readUInt32LE(offset + 1);
    if (value < 0x10000) {
      throw new Error('Invalid signature: non-canonical varint in witness stack');
    }
    return { value, bytesRead: 5 };
  }
  throw new Error('Invalid signature: varint too large in witness stack');
}

export function _decodeWitnessStack(buffer: Buffer): Buffer[] {
  if (buffer.length === 0) {
    throw new Error('Invalid signature: empty witness stack');
  }
  let offset = 0;
  const count = _readCompactSize(buffer, offset);
  offset += count.bytesRead;

  const stack: Buffer[] = [];
  for (let i = 0; i < count.value; i++) {
    const itemLen = _readCompactSize(buffer, offset);
    offset += itemLen.bytesRead;
    if (offset + itemLen.value > buffer.length) {
      throw new Error('Invalid signature: truncated witness item');
    }
    stack.push(buffer.subarray(offset, offset + itemLen.value));
    offset += itemLen.value;
  }

  if (offset !== buffer.length) {
    throw new Error('Invalid signature: trailing bytes in witness stack');
  }
  return stack;
}

/**
 * Creates the toSign transaction
 * @param {bitcoinJsLib.Transaction} toSpend
 * @param {Buffer} signature
 * @returns {bitcoinJsLib.Transaction}
 */
export function _createToSign(toSpend: bitcoinjsLib.Transaction, signature: Buffer): bitcoinjsLib.Transaction {
  const { opcodes, Transaction } = bitcoinjsLib;

  if (signature.length === 0) {
    throw new Error('Invalid signature');
  }
  if (signature.length === 65) {
    throw new Error('Legacy signatures can be handled with bitcoinjs-message');
  }

  let toSign: bitcoinjsLib.Transaction;
  let isTx: boolean;
  try {
    toSign = Transaction.fromBuffer(signature);
    isTx = true;
  } catch {
    // If serialization fails, it is a witnessStack only (simplified signature)
    toSign = new Transaction();
    isTx = false;
  }

  if (isTx) {
    throw new Error('Invalid signature');
  }

  toSign.version = 0;
  toSign.locktime = 0;
  toSign.addOutput(Buffer.from([opcodes.OP_RETURN]), 0n);
  toSign.addInput(toSpend.getHash(), 0, 0);
  toSign.ins[0].witness = _decodeWitnessStack(signature);

  return toSign;
}

/**
 * Creates the toSpend tx
 * @param messageHash
 * @param outputScript
 * @returns
 */
export function _createToSpend(messageHash: Uint8Array, outputScript: Uint8Array): bitcoinjsLib.Transaction {
  const { opcodes, Transaction } = bitcoinjsLib;
  const toSpend = new Transaction();
  toSpend.version = 0;
  toSpend.locktime = 0;
  toSpend.addInput(Buffer.alloc(32, 0), 0xffffffff, 0, Buffer.concat([Buffer.from([opcodes.OP_0, 0x20]), messageHash]));
  toSpend.addOutput(outputScript, 0n);
  return toSpend;
}

export function _verifyBip322(ecpair: ECPairAPI, message: string, pubkey: string, signature: string): boolean {
  const { payments } = bitcoinjsLib;
  const expectedPubkey = _parseHexPublicKey(pubkey);

  if (
    typeof signature !== 'string' ||
    signature.length === 0 ||
    signature.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(signature)
  ) {
    throw new Error('Invalid signature');
  }

  const sigBuff = Buffer.from(signature, 'base64');
  if (sigBuff.toString('base64') !== signature) {
    throw new Error('Invalid signature');
  }

  const output = payments.p2wpkh({
    pubkey: expectedPubkey,
  }).output;
  if (output === undefined) {
    throw new Error('Only supports p2wpkh addresses for now');
  }

  const hash = _taggedHash('BIP0322-signed-message', Buffer.from(message, 'utf8'));

  const toSpend = _createToSpend(hash, output);
  const toSign = _createToSign(toSpend, sigBuff);

  return _validateP2wpkh(ecpair, toSign, expectedPubkey);
}

/**
 * Validates the toSign transaction and binds witness pubkey to expectedPubkey
 */
export function _validateP2wpkh(
  ecpair: ECPairAPI,
  toSign: bitcoinjsLib.Transaction,
  expectedPubkey: Buffer,
): boolean {
  const { payments, Transaction, script } = bitcoinjsLib;
  const witness = toSign.ins[0]?.witness;
  if (!witness || witness.length !== 2) {
    throw new Error('Invalid signature: P2WPKH witness must contain 2 items');
  }

  const [witnessSignature, witnessPubkey] = witness;
  if (witnessSignature.length === 0) {
    throw new Error('Invalid signature: empty witness signature');
  }
  const sig = script.signature.decode(witnessSignature);
  const pair = ecpair.fromPublicKey(expectedPubkey);

  if (sig.hashType !== Transaction.SIGHASH_ALL) {
    return false;
  }

  if (!_bytesEqualConstantTime(witnessPubkey, expectedPubkey)) {
    return false;
  }

  // BIP-143 P2WPKH sighash uses the equivalent P2PKH scriptCode for the target pubkey
  const signingOutput = payments.p2pkh({ pubkey: expectedPubkey }).output;
  if (!signingOutput) {
    return false;
  }
  const hashForSigning = toSign.hashForWitnessV0(0, signingOutput, 0n, Transaction.SIGHASH_ALL);

  return pair.verify(hashForSigning, sig.signature);
}

/**
 * Tagged hashing
 * @param prefix
 * @param data
 * @returns
 */
export function _taggedHash(prefix: string, data: Uint8Array): Uint8Array {
  const crypto = bitcoinjsLib.crypto;
  const prefixHash = crypto.sha256(Buffer.from(prefix, 'utf8'));
  return crypto.sha256(Buffer.concat([prefixHash, prefixHash, data]));
}
