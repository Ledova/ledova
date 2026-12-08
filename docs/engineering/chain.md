# Contracts package

[Engineering](README.md) · [Documentation](../README.md)

Nothing uses these contracts. The backend, web app and mobile app keep every share register in the
database and talk to no chain: wallets, signing and the chain integration left the code on
8 December 2026 and are [planned](../business/wallets-and-chain.md)
([decision](../decisions.md#all-blockchain-code-removed)). The package, its tests, and the local
chain and its deployment service in Compose stay in the repository until the next step of
[#1792](https://github.com/Ledova/ledova/issues/1792) removes them. How the backend used the
contracts is described at
[`b98eb238`](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/engineering/chain.md).

## Contracts

The OpenZeppelin-based Solidity contracts in `contracts/contracts/` were owned by the operator key,
the backend's former signing address.

| Contract                | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WhitelistRegistry.sol` | One company's allowlist. `setExpiry(address, uint64)` is the only write and is owner-only; `isWhitelisted(address)` is `expiresAt(address) > block.timestamp`. Zero removes a wallet and `type(uint64).max` never expires. No pause: the token pause is the incident lever                                                                                                                                                                                                                                                          |
| `ShareToken.sol`        | One share class: ERC-20 with 0 decimals, burnable and pausable, bound at construction to its company's registry (`whitelist()`). `mint` reverts with `ExceedsAuthorizedShares` above the `authorizedShares` cap; `setAuthorizedShares` cannot go below `totalSupply()` and emits `AuthorizedSharesUpdated(oldAmount, newAmount)`                                                                                                                                                                                                    |
| `ShareTokenFactory.sol` | `createShareToken(name, symbol, identifier, acn, authorizedShares, owner)`, `getTokenByIdentifier(identifier)` and `registryOf(acn)`. The identifier is the deduplication key and must begin with the company's `<acn>:`; the backend sent `<acn>:<symbol>`. A company's first class creates its `WhitelistRegistry`, owned by the class owner (`WhitelistRegistryCreated(acn, registry)`); later classes share it and must have the same owner. Each class emits `ShareTokenCreated(token, identifier, symbol, authorizedShares)` |
| `AtomicSwap.sol`        | EIP-712 settlement (domain `LedovaAtomicSwap`, version 1) between an approved share token and an approved payment token, executed by an authorised relayer. It holds no registry: the share token's `_update` checks both parties                                                                                                                                                                                                                                                                                                   |
| `AUDY.sol`              | Minter-gated AUD stablecoin with 2 decimals, the payment token of the [planned](../business/trading.md#payments) settlement; the backend no longer mints or settles in it                                                                                                                                                                                                                                                                                                                                                           |
| `AUSG.sol`              | NAV-bearing token with 6 decimals, a redemption queue and `NAVUpdated` events; not part of issuance, and the backend no longer updates its NAV                                                                                                                                                                                                                                                                                                                                                                                      |

### Compiler and toolchain pin

Solidity 0.8.24 with `evmVersion: "paris"`, the optimiser at 200 runs and `viaIR` on
(`contracts/hardhat.config.ts`), and OpenZeppelin 5.4.0 (`contracts/package.json`) are part of the
contract: changing any of them moves every contract's bytecode and needs a deliberate bytecode and
toolchain review. Why the pin stays, what would reopen it and how the contracts package's advisories
are read are in the [toolchain decision](../decisions.md#contracts-compiler-and-toolchain);
compilation and the contract tests are in [testing](testing.md).
