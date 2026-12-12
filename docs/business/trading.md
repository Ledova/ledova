# Planned: trading and payments

[Business processes](README.md) · [Documentation](../README.md)

Secondary trading of existing shares and stablecoin payments are not part of Ledova. Their backend
code was removed on 8 December 2026, the first step in removing all blockchain code (owner,
[#1792](https://github.com/Ledova/ledova/issues/1792);
[decision](../decisions.md#all-blockchain-code-removed)). The web Market page had already gone on
29 October 2026 ([#1416](https://github.com/Ledova/ledova/issues/1416)), and the
[registry-only boundary](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/engineering/chain.md#registry-only-execution-boundary)
refused the trading API. This page keeps how trading and payments worked and the decisions behind
them. The last complete implementation is at
[`dabe9276`](https://github.com/Ledova/ledova/tree/dabe9276577a2459f7f183100778e38666ffe555), with
its locks, identities and recovery contracts in
[trading protocols](https://github.com/Ledova/ledova/blob/dabe9276577a2459f7f183100778e38666ffe555/docs/engineering/trading-protocols.md);
recover from Git history rather than starting again. Wallets and wallet sends are
[planned separately](wallets-and-chain.md#wallets-and-wallet-sends).

Contents:

- [How it fits](#how-it-fits)
- [Payments](#payments)
- [Company decisions alongside trading](#company-decisions-alongside-trading)
- [Who may trade and who sees orders](#who-may-trade-and-who-sees-orders)
- [Matching and settlement](#matching-and-settlement)
- [One match, never crossed](#one-match-never-crossed)
- [Accepted experimental limits](#accepted-experimental-limits)
- [Implementation notes](#implementation-notes)
- [Decisions and open questions](#decisions-and-open-questions)

## How it fits

Trading let a current participant sell shares they held on chain to another participant, through an
order book that matched orders across accounts and an atomic swap that moved the shares and the
payment together. Ledova was never buyer or seller, and investors kept their own wallet keys
([self-custody design](wallets-and-chain.md#self-custody-and-ownership-records)). Trading was off by default on a
fresh installation, behind an operations switch, and being switched on never established that it was
safe: a release still needed the human checks in [#624](https://github.com/Ledova/ledova/issues/624)
and operation with real participants followed the [regulatory pathway](../regulatory-pathway.md).
New trading and settlement work had been deferred by the
[9 October priority](../decisions.md#essential-registry-and-development-workflow-priority) and was not
planned ([#869](https://github.com/Ledova/ledova/issues/869)).

## Payments

Trades settled in a configured stablecoin. The operator record named the chain receiving payments,
the stablecoin it issued (AUDY) and the settlement assets; order creation needed exactly one active,
deployed settlement asset, and every order recorded it. An AUD price or an AUDY balance was not a
direct AUD payment method, and no AUD settlement existed
([decision](../decisions.md#payments-and-settlement)).

The simulated external payment was the buyer's AUD deposit, which staff recorded as a mint request
with its reference and date; its mint was the AUDY that paid the seller inside the swap. AUSG, a
yield token, had a net asset value that staff updated from admin, locally or on chain. Both
contracts left the repository with the rest of the contracts package; they are described in
[contracts and chain](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/engineering/chain.md#contracts).

## Company decisions alongside trading

The company's wallet approvals fed the checks every trade passed
([who may trade](#who-may-trade-and-who-sees-orders)), but a company appointment gave no access to
investors' private orders and no authority to sign for their wallets.

A settled trade moved the share tokens, but reached the company's register only once its directors
approved it through a register instruction that the company owner submitted and platform staff
reviewed. Until then the transfer waited, and so did later issues and transfers of that class.
Company-run decisions on settled transfers were deferred under #869. A database that still holds
such an instruction can only reject it now ([implementation notes](#implementation-notes)).

## Who may trade and who sees orders

Creating or changing an order and signing a settlement required the acting person to be a
[current participant](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/business/participants.md#account-standing),
with a wallet the share class's company had approved and the balance to cover the order. No
eligibility decision was involved
([decision](../decisions.md#verification-limited-to-id-checks)). Either party could pass on the
other's signature, so the check followed the signature: the account that signed had to be current.
A buyer had to hold the settlement stablecoin when the buy order was created, so Ledova never
accepted an unfunded offer.

An order was private: only its owner saw and changed it, and platform staff saw every order and
settlement read-only in admin. Current participants whose wallet held a live approval from a class's
company saw that class's market as aggregated prices and remaining quantities, from orders that
passed the same checks a match needed; a quote was a snapshot, not a reservation. Unmatched orders
never left in a [company pack](member-records.md#what-never-leaves-and-why).

## Matching and settlement

Orders matched automatically, across accounts, by price and then time. Each deliberate new order,
cancellation and change had its own identity, so retrying one never repeated it, and an unanswered
request was recovered rather than assumed to have failed. A match captured the exact terms and both
participants; both then approved and signed the settlement within its signing window (15 minutes by
default). The settlement was atomic: either the shares and the payment both moved, or neither did.
Prefunding did not remove every failure: the buyer's funds stayed in their own wallet until the swap
executed, so a swap could still fail if they moved first. Once a swap completed, both parties'
holdings were read from the chain.

Order states were **Open**, **Partially Filled**, **Held Back**, **Matched**, **Pending Signature**,
**Completed** and **Cancelled**; an order held back after part of it traded read **Partially
Filled, Remainder Held Back**.

## One match, never crossed

An order took one match at a time: once when it was placed, and once more each time its current
match settled with shares left over. While a match was pending, the whole order, its remainder
included, was out of the book, and its owner could not cancel or change it until the match settled
with shares left, lapsed or reverted. An order rested in the book only at a price that did not cross
the other side's listed orders: a bid below the best ask, or an ask above the best bid. Otherwise it
was held back: not listed and matched by no other order, but still counted against the wallet's
balance, and its owner could change or cancel it. A lapsed or reverted match returned its two orders
oldest first, so the order that had been resting usually rested again and the one that took it was
held back.

Every minute, each held order, oldest first, took its next single match by the same price and time
priority as a new order, or was listed once it no longer crossed. Two orders whose match had lapsed
or failed were never paired again, because the party who did not sign could otherwise keep locking
the other's order. The same minute's sweep also held back the newer of any two listed orders that
crossed ([decision](../decisions.md#payments-and-settlement)).

## Accepted experimental limits

The owner accepted these limits for the experimental version
([#646](https://github.com/Ledova/ledova/issues/646#issuecomment-5745382310)):

- The event stream could miss updates, and recovering stored state did not guarantee an update was
  delivered.
- Two crossing orders placed at the same moment could both rest until the next minute's sweep.
- Changing an order did not run matching: a change that would cross was held back and took its
  match from the minute's sweep.

The separate
[owner direction on bounded cross-account matching](https://github.com/Ledova/ledova/issues/646#issuecomment-5745448042)
kept orders private, and a busy counterparty made the new order retry rather than be skipped
([owner choice](https://github.com/Ledova/ledova/issues/646#issuecomment-5745891659)). There was no
aggregate capital reservation ([#625](https://github.com/Ledova/ledova/issues/625), not planned).

## Implementation notes

How the last implementation worked, for whoever restores it; the code and the full protocols are at
the commit above.

- **Orders** were `TransferOrder` rows created through a signed, account-scoped
  `OrderSubmission` journal; cancellations and changes went through `OrderActionSubmission`, with
  every change logged in `OrderModificationLog`. A bounded operator transaction spent the signing
  challenge, created the order, matched it and recorded the outcome together, and PostgreSQL
  accepted only five terminal refusal codes.
- **Matching** streamed candidates by price, creation time and key, took each candidate's authority
  and order pair `NOWAIT` in one global lock order, and answered a busy candidate with a retryable
  503. Payment had to be exactly representable in the payment token's decimals; nothing was rounded.
- **Settlement** was a `SwapOrder` signed as EIP-712 typed data over the `LedovaAtomicSwap` domain.
  Participants' token approvals were journalled before broadcast (`SwapApprovalSubmission`), the
  completing signature admitted a private execution through the outgoing signing foundation, and the
  swap completed only after a final receipt with the exact `SwapExecuted` event. An unclaimed expired
  match released its reservation from a minute's sweep.
- **Payments** were `MintRequest` rows minting AUDY through the outgoing foundation; AUSG's value
  changes were `NAVUpdate` rows, and `YieldToken` held the token. Settlement settings were three
  fields on the operator row.
- **Guards** in `tokens/database_guards.sql` and `blockchain/database_guards.sql` froze settlement
  identities, swap status transitions, order owner identity and the refusal codes.
  `TradingBoundaryMiddleware` refused everything under `/api/v1/trading/`, whatever the
  `trading_enabled` feature flag said.
- **Removal:** `tokens/0017_remove_trading` drops the trading and payment tables, guards and queued
  jobs. It refuses, changing nothing, while a database holds any order, swap, mint request, yield
  token, NAV update or swap transaction, so the owner decides what happens to retained records
  before it runs. Asset prices from a NAV or par value are treated as unpriced. Register instructions
  for settled transfers were the only kind besides issues; one still pending can only be rejected.
  The function names earlier migrations replay stay as inert stand-ins that refuse.

## Decisions and open questions

- A secondary buyer funded before placing an offer, and the simulated external payment was an AUD
  deposit recorded as a mint request (owner, 25 September 2026,
  [#645](https://github.com/Ledova/ledova/issues/645);
  [decision](../decisions.md#payments-and-settlement)).
- One match per order and a book that is never left crossed (owner, 2 October 2026,
  [#846](https://github.com/Ledova/ledova/issues/846)).
- Secondary sales and AUD settlement were
  [not planned](../decisions.md#registry-focus-and-cancelled-expansion-tickets). Before trading
  returns, decide how it fits a database-only register, how money moves and is reconciled, who
  approves transfers on the company's behalf, and what the
  [regulatory pathway](../regulatory-pathway.md) requires.

Next: [the register of members](register.md) and [investors and members](participants.md).
