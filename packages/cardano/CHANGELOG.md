# @bizjs/chainkit-cardano

## 0.1.0

### Minor Changes

- Bind `COSE_Key` public key hash to `COSE_Sign1` protected header `address` per CIP-8 / CIP-30 credential rules, and validate EdDSA / Ed25519 COSE headers and strict hex inputs.
- Enforce `RewardAddress` validation and support optional `key` cryptographic binding verification in `getStakeAddress`.
- Encode message payloads as standard UTF-8 hex in `verifyMessage`, and upgrade `@emurgo/cardano-serialization-lib-nodejs` to `^17.0.0`.

## 0.0.2

### Patch Changes

- Refactor chainkit structure, splitting to child packages
