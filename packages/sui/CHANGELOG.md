# @bizjs/chainkit-sui

## 0.4.0

### Minor Changes

- Validate exact public key hex formats without silent truncation, supporting raw 32-byte Ed25519 keys (including leading `0x00` byte), 33-byte `0x00`-flagged Ed25519 keys, and 34-byte `0x01`/`0x02`-flagged Secp256k1/Secp256r1 keys.

## 0.3.0

### Minor Changes

- 784eb15: Migrate fetchTokenMetadata from the deprecated JSON-RPC client to SuiGrpcClient. Requires @mysten/sui 2.x as a peer dependency.

## 0.2.0

### Minor Changes

- Add fetchTokenMetadata function

## 0.1.0

### Minor Changes

- 5d294df: add verify message utils
