# @bizjs/chainkit-tvm

## 0.1.0

### Minor Changes

- Enforce TonConnect `domain.lengthBytes` UTF-8 byte-length framing and message schema validation in `verifyTonConnectMessage`.
- Fix signed 32-bit `workChain` serialization for Masterchain (`-1`) accounts and add TON Testnet V5R1 (`networkGlobalId = -3`) wallet matching.

## 0.0.2

### Patch Changes

- Refactor chainkit structure, splitting to child packages
