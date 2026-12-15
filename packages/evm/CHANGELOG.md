# @bizjs/chainkit-evm

## 0.3.0

### Minor Changes

- Align simulated and signing wallet/account, enforce `WalletClient` chain ID matching, and fix `nonpayable | payable` generic constraints in `ContractClientBase.simulateAndWriteContract`.
- Validate EIP-712 JSON typed data object structure in `verifyEIP712Message`.

## 0.2.0

### Minor Changes

- Enhance ERC20ContractClient and ContractClientBase

## 0.1.1

### Patch Changes

- 7bf014b: Optimize ContractClientBase

## 0.1.0

### Minor Changes

- Add ContractClientBase and ERC20ContractClient

## 0.0.2

### Patch Changes

- Refactor chainkit structure, splitting to child packages
