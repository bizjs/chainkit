# @bizjs/chainkit-aptos

## 0.2.0

### Minor Changes

- Enforce exact 32-byte Ed25519 public key and 64-byte signature hex validation (with optional `0x`/`0X` prefix) instead of silent truncation.
- Upgrade `@aptos-labs/ts-sdk` to `^8.0.2`.

### Patch Changes

- Updated dependencies
  - @bizjs/chainkit-utils@0.1.0

## 0.1.0

### Minor Changes

- Add fetchFAMetadata function

## 0.0.3

### Patch Changes

- 3f6fe6c: feat:support public key input without 0x prefix

## 0.0.2

### Patch Changes

- Refactor chainkit structure, splitting to child packages
- Updated dependencies
  - @bizjs/chainkit-utils@0.0.2
