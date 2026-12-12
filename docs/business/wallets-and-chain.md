# Planned: wallets and the chain

[Business processes](README.md) · [Documentation](../README.md)

Wallets and share classes on a chain are not part of Ledova. The web app lost its wallet pages and
the class's on-chain features on 31 October 2026
([decision](../decisions.md#wallets-removed-from-the-web-app),
[#1452](https://github.com/Ledova/ledova/issues/1452)). Their backend code went on 8 December 2026,
the second step in removing all blockchain code (owner,
[#1792](https://github.com/Ledova/ledova/issues/1792);
[decision](../decisions.md#all-blockchain-code-removed)). The removed code covered wallets and
wallet sends, company wallet approvals, signing and the chain integration, the register's link to
the chain, transaction monitoring, assets, portfolios and the crypto on-ramp. Every share register
is now database-only: a company opens it from its existing records or for a new class, and every
change is a company-recorded entry ([register](register.md)).

This page keeps how wallets and the chain worked and the decisions behind them. The last complete
implementation is at
[`b98eb238`](https://github.com/Ledova/ledova/tree/b98eb238be2f70e888304dc2f16b533ef9f90912). Its
full descriptions are in
[contracts and chain](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/engineering/chain.md),
[wallet protocols](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/engineering/wallet-protocols.md)
and
[chains and keys](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/operations/chains.md);
recover from Git history rather than starting again. Trading and payments left the code first and
are [planned separately](trading.md); the Solidity contracts, their tests and the local chain in
Compose left last.

Contents:

- [Self-custody and ownership records](#self-custody-and-ownership-records)
- [Verification and transaction controls](#verification-and-transaction-controls)
- [How it fits](#how-it-fits)
- [Wallets and wallet sends](#wallets-and-wallet-sends)
- [Company wallet approvals](#company-wallet-approvals)
- [Buying crypto](#buying-crypto)
- [Transaction monitoring](#transaction-monitoring)
- [Share classes on chain](#share-classes-on-chain)
- [The register and the chain](#the-register-and-the-chain)
- [Assets and portfolios](#assets-and-portfolios)
- [What the removal kept](#what-the-removal-kept)
- [Decisions](#decisions)

## Self-custody and ownership records

These constraints apply only if the owner reopens the design. Investors would
control their own keys on an established public blockchain or suitable public
Layer 2. Transfer restrictions would be disclosed. Changing eligibility, blocking
transfers, recovering holdings or upgrading contracts would require explicit,
limited and auditable authority. No unrestricted Ledova key could seize holdings.

Reconcile the [ownership mirror](../product.md#purpose) with the chain without
issuing the same shares twice. Record discrepancies and the company's acknowledgement.
The company's legal register remains authoritative.

## Verification and transaction controls

The proposed design requires the company or its provider to check identity,
wallet control and eligibility. A replaceable screening provider would supply
verifiable status or signed approvals. Providers, standards and formats remain open.

- Check listing, acceptance and transfer where required. Bind each approval to the
  participant, company, wallet and action. Enforce expiry, revocation and replay
  protection across direct, delegated, administrative and recovery paths.
- Refresh permissions when evidence or restrictions change. Document update delays.
  Hold affected actions while required checks are stale, unavailable or unresolved.
  Provide review, recovery and accountable correction of mistaken matches.
- Keep private evidence off chain. Publish minimal proofs and retain the links
  between terms, approvals, payment evidence and events for authorised review.

The [regulatory pathway](../regulatory-pathway.md) records the questions this
design would raise.

## How it fits

A share class could be deployed as a token on a test network, Base Sepolia or a local chain; a
mainnet chain id was always refused. Each company had one approval registry on chain, and every
transfer of its shares checked both wallets against it. A member proved control of a wallet, the
company approved that wallet through a company decision, and issued shares were minted to it. The
register followed the chain: it was opened from the class's holdings at one block, recorded each
completed issue in chain order and was reconciled against the chain every six hours. A register
opened by importing the company's records was never on chain.

Under the
[registry-only release](../decisions.md#registry-only-public-release-under-blueberry-money) of
8 November 2026, a fixed boundary refused every new wallet and chain action
([#1587](https://github.com/Ledova/ledova/issues/1587)). Recovery could only observe operations
already signed, and unsigned work stayed held.

## Wallets and wallet sends

A wallet was an account's address on one network. Proving control of it, by signing a challenge,
was the participant's fact; the company's approval of it for its shares was a separate company
decision. Through the API a person prepared sends of native crypto assets, other tokens and payment
tokens on the supported test networks, including Bitcoin's, and signed them with their own key.
Ledova recorded what the signed transaction said, not what the sender typed, and a broadcast but
unconfirmed send was not evidence that it was mined. Base transfers paid fees in ETH. Shares were
never sent as a wallet send: a share moved only through a company-recorded transfer or an issue.

The transfer lifecycle, gas admission, spend identity, Bitcoin inputs, chain observations, receipt
attribution, nonce evidence, balance repair and history imports are in
[wallet protocols](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/engineering/wallet-protocols.md).

## Company wallet approvals

A participant nominated one of their own verified Base wallets, with a current possession proof,
to one named company. The company saw only the wallet's address and chain, when possession was
proved and whether the participant was still current, never why not. The company then added or
removed the wallet on its own approval registry through a company decision, following the
[prepare, approve and apply pattern](README.md#how-a-company-decision-works); applying it queued
the chain change. Every approval carried an expiry, so an expired or removed wallet could neither
receive nor send that company's shares until approved again
([decision](../decisions.md#company-scoped-approvals)).

The platform only ever removed an approval on its own, never added or renewed one. It queued a
removal when the holder's account standing or the wallet itself was lost. Until a removal landed on
chain, pausing the class was the lever against a direct contract call. The full rules are in
[participants](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/business/participants.md#wallet-nominations-and-company-wallet-approvals).

## Buying crypto

Buying crypto through the on-ramp provider was optional and only for investors acting in their
personal capacity. Companies must not buy cryptocurrency through it, and a company appointment or a
company's wallet gave no permission to use it
([decision](../decisions.md#registry-priority-crypto-on-ramp-and-aud-payments),
[#920](https://github.com/Ledova/ledova/issues/920)). Ledova checked for a current investor account
and an owned receiving wallet before it contacted the provider, and there was no way to sell crypto
for money through Ledova. If an on-ramp returns, that restriction and both checks come back with it.

## Transaction monitoring

The platform raised compliance alerts for staff review from recorded wallet transactions.

| Rule    | Name                         | Raised an alert for                                                                    | Severity |
| ------- | ---------------------------- | -------------------------------------------------------------------------------------- | -------- |
| MON-001 | Large Transaction            | A transaction of AUD 10,000 or more                                                    | Medium   |
| MON-002 | Rapid Transactions           | Five or more transactions within one hour                                              | High     |
| MON-003 | Structuring Pattern          | Three or more transactions of AUD 8,000 to 9,999 within 168 hours                      | High     |
| MON-006 | New Customer SOF             | A new customer's transaction of AUD 10,000 or more without source-of-funds documents   | High     |
| MON-007 | High Aggregate Volume        | AUD 50,000 or more in total within 30 days                                             | Medium   |
| MON-008 | Dormant Account Reactivation | A transaction of AUD 5,000 or more after 90 days without activity                      | Medium   |
| MON-009 | Material Pattern Deviation   | A transaction three times the customer's 90-day average, given five prior transactions | Medium   |
| MON-010 | Round Amount Transactions    | Three or more transactions in multiples of AUD 5,000 within 30 days                    | Low      |

Each transaction was valued when it was recorded, at the asset's US-dollar price at the block time
and the exchange rate stored then; one with no price or no stored rate had no AUD value and no
amount rule counted it. The windows used when a transaction happened, so a newly verified wallet's
imported history was not a burst of recent activity. An alert changed nothing by itself: staff
reviewed it in admin, and the account, transaction and any company decision stayed as they were.

## Share classes on chain

A company decision deployed an empty class through the share-token factory, which created the
company's approval registry with its first class. Further decisions issued shares by minting them,
raised the class's authorised-share cap and paused or unpaused the class. The platform signed each
operation with the operator key, the contracts' owner, through one outgoing signing foundation:
signer admission, locks and holds, preparation, signing and broadcast, receipts and finality, and
recovery that held uncertain work rather than replaying it. A fresh Base Sepolia signer was
admitted once, from a manifest, and a local signer only on the local chain. These mechanisms are
in [contracts and chain](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/engineering/chain.md#outgoing-signing-foundation),
and the operator's procedures in
[recovery](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/operations/recovery.md)
and [chains and keys](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/operations/chains.md).

## The register and the chain

A deployed class whose register had no entry was opened from the chain, by mapping each wallet
holding shares at one block to a company member. After the opening, an issue completing on chain
became a register entry in chain order. One completing to a wallet no member owned waited until a
company decision linked that wallet to a member ([decision](../decisions.md#the-stored-register)).

Every six hours Ledova compared the stored register of each class opened from the chain with the
chain at its finality boundary, and kept each run as Matched, Discrepant or Failed. Reconciliation
never wrote a register entry: an unreadable chain failed the reconciliation, never the register.
Staff could inspect a canonical chain snapshot, classify completed inclusions and reconcile a
register on demand. The company pack carried each class's chain evidence and contract information;
packs made since the removal (format version 2 and later) leave them out. The rules are in
[register](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/business/register.md#opening-from-the-chain)
and [records](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/engineering/records.md#reconciliation-job).

## Assets and portfolios

The platform kept a catalogue of the crypto assets and payment tokens it supported, synchronised
from the chain, with US-dollar prices and a stored AUD exchange rate. Each participant's portfolio
showed their wallet balances and share holdings with their value over time
([decision](../decisions.md#assets-and-portfolio-presentation)). A share class's holdings were
written from the chain, not from the register.

## What the removal kept

- A share class keeps the model name `ShareToken` but has no status, contract address, chain or
  deployment fields ([decision](../decisions.md#all-blockchain-code-removed)).
- Notifications already sent about wallet transactions keep their type.
- The migrations that drop the removed tables refuse, changing nothing, while a database holds any
  wallet, approval, signing, chain, issue, capital increase, pause, reconciliation or monitoring
  record, or a share class with chain details. Applying them to ledova.io is a separate release
  that needs the owner's direction
  ([forward migrations](../decisions.md#forward-migrations-after-the-fresh-baseline)).

## Decisions

- [Wallets removed from the web app](../decisions.md#wallets-removed-from-the-web-app), 31 October
  2026.
- [All blockchain code removed](../decisions.md#all-blockchain-code-removed), 8 December 2026.
- [Registry priority, crypto on-ramp and AUD payments](../decisions.md#registry-priority-crypto-on-ramp-and-aud-payments):
  the on-ramp restriction.
- [Company-scoped approvals](../decisions.md#company-scoped-approvals) and
  [the stored register](../decisions.md#the-stored-register).
- [Existing register mirror and simple setup](../decisions.md#existing-register-mirror-and-simple-setup).
- [Assets and portfolio presentation](../decisions.md#assets-and-portfolio-presentation).
- [Contracts compiler and toolchain](../decisions.md#contracts-compiler-and-toolchain).
