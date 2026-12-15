# @bizjs/chainkit-svm

## 0.2.0

### Minor Changes

- Validate Solana off-chain message `\xffsolana offchain` magic header, length framing, signer list binding, and strict RFC 8032 Ed25519 verification (`zip215: false`) in `verifyOffchainMessage`.
- Harden off-chain token metadata fetching with `https:` enforcement, loopback redirect blocking, 5s timeout, 1 MB `Content-Length` limit, and safe empty/null-padded URI handling.
- Upgrade `@noble/ed25519` to `^3.3.0`, `@metaplex-foundation/umi` & `@metaplex-foundation/umi-bundle-defaults` to `^1.6.0`, and update `@solana/web3.js` peer dependency to `^1.99.0`.

### Patch Changes

- Updated dependencies
  - @bizjs/chainkit-utils@0.1.0

## 0.1.1

### Patch Changes

- 6c5fa42: Fix ed25529 verify sync error

## 0.1.0

### Minor Changes

- d89da5e: Add verify offchain message function

## 0.0.2

### Patch Changes

- Refactor chainkit structure, splitting to child packages
- Updated dependencies
  - @bizjs/chainkit-utils@0.0.2
