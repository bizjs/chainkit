# @bizjs/chainkit-bitcoin

## 0.1.0

### Minor Changes

- Bind witness public key to target `publicKey`, enforce `SIGHASH_ALL`, and decode canonical CompactSize witness stacks in `verifyBIP322Message` with runtime-agnostic constant-time comparison.
- Validate strict hex/base64 formats and remove debug `console.log` output.
- Upgrade `bitcoinjs-lib` to `^7.0.5`, `tiny-secp256k1` to `^2.2.5`, `ecpair` to `^3.0.2`, and `@unisat/wallet-sdk` to `^1.9.0`.

## 0.0.2

### Patch Changes

- Refactor chainkit structure, splitting to child packages
