# Company-scoped approval controls

[Operations](../README.md) · [Documentation](../../README.md)

This archived page is the dated evidence record for
[the earlier product §5](https://github.com/Ledova/ledova/blob/e1588882447a367d2df22a100db3f2863aa1f24e/docs/product.md#5-verification-and-transaction-controls).
[#648](https://github.com/Ledova/ledova/issues/648) gave each company its own on-chain approval
registry, with an expiry the share token enforced on both sides of every movement, and company
appointees later authorised wallet approvals through a company decision. The approvals left the code
with wallets and the chain on 8 December 2026
([decision](../../decisions.md#all-blockchain-code-removed)), and the code now enforces none of §5's
required behaviours. How the approvals worked is in
[planned: wallets and the chain](https://github.com/Ledova/ledova/blob/63a3da7cd91950ca151da9a861d779080d7aa2a9/docs/business/wallets-and-chain.md#company-wallet-approvals).

The full record is kept at
[`b98eb238`](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/operations/approval-controls.md):
the merged pull request behind each required behaviour, the bypass review of 23 September 2026, the
fresh-start redeploy rehearsal on a local node the same day and the authorised Base Sepolia run.

## Base Sepolia

The authorised core deployment and fresh signer admission completed on 25 September 2026 on public
Base Sepolia, chain 84532, with the backend, worker and dashboard run locally rather than as a
hosted deployment. The public approval-control exercise that followed was recorded as progress, not
public release acceptance; #648 closed on 26 September 2026 on that evidence. Its fixture
exceptions, transaction history and acceptance limits are in the
[record at `b98eb238`](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/operations/approval-controls.md#base-sepolia),
and its four finalised control snapshots, with checksums, are in the
[public evidence bundle](base-sepolia-2026-09-25/README.md).
