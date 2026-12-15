# @bizjs/chainkit-starknet

## 0.2.0

### Minor Changes

- Upgrade `starknet` peer and dev dependency to `^10.8.0`, adapt `Contract` initialization to the v10 options constructor, and delegate default network RPC URLs to `starknet` v10 built-in RPC v0.10 endpoints.

## 0.1.0

### Minor Changes

- Enforce SNIP-6 `'VALID'` (`0x56414c4944`) and legacy Cairo 0 `1` signature validation checks in `verifyMessage`, mapping known invalid-signature contract reverts to `false`.
- Verify typed data `domain.chainId` matches the target Starknet network (`SN_MAIN` / `SN_SEPOLIA`).

## 0.0.4

### Patch Changes

- 2297b66: Use the latest confirmed block for Starknet signature verification so RPC v0.10 endpoints do not reject the removed pending block tag.

## 0.0.3

### Patch Changes

- Update default rpc endpoint

## 0.0.2

### Patch Changes

- Refactor chainkit structure, splitting to child packages
