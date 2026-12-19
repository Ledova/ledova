# The demonstration journey

[Operations](../README.md) · [Chains and keys](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/operations/chains.md)

This page records the original synthetic chain journey and its dated evidence. Its company decisions,
eligibility, the wallet link and the revocation, are company-run through the
API; staff still record the simulated deposit, write the historical whitelist
changes the fixture needs and apply the transfer instruction. It is not the
company-managed register journey evidence that
[#873](https://github.com/Ledova/ledova/issues/873) owns. Preserve this evidence;
the original suite is retired under the
[11 October policy](../../decisions.md#tests-within-a-ci-time-budget-and-fresh-migrations).

The original product definition, carried out in
[#645](https://github.com/Ledova/ledova/issues/645), asked for an incremental
flow covering discovery, a seller listing, offer acceptance, approvals,
simulated external payment, contract-enforced transfer and reconciliation, and
for verification of private-data isolation, revocation, provider failure, direct
contract calls, duplicate requests and migration to another interface. #645
built that as one real-chain test on one synthetic data set. This page maps each step
and each verification item to its original test evidence, and states what is real,
what is simulated and what is still untested.

The tests named here are the original `DemonstrationJourneyChainTest` in
[Git history](https://github.com/Ledova/ledova/blob/5f40e3cd896afc3f3a55a14e359224156735a417/backend/tokens/tests/test_chain_journey.py),
which ran against a local Hardhat node with the core contracts deployed by
`deploy-all.ts`. A later, optional `make chain-test` ran one direct contract smoke
([chains and keys](https://github.com/Ledova/ledova/blob/b98eb238be2f70e888304dc2f16b533ef9f90912/docs/operations/chains.md))
until it was removed with the chain ([decision](../../decisions.md#all-blockchain-code-removed)).

## The data set

Each test starts from the same synthetic company:

- its share class, deployed through the real `ShareTokenFactory`, which creates
  the company's own `WhitelistRegistry`, and approved on the `AtomicSwap`;
- a seller and a buyer, each with a verified wallet and a company eligibility
  decision: each submits a professional-investor source and requests
  eligibility for the company, and an appointee holding `prepare` and
  `approve`, invited through the company team and not a staff member, accepts
  it over `/eligibility-requests/{id}/decide/`; each is then approved on the
  company's registry by a historical staff whitelist change whose `setExpiry`
  carries the decision's expiry;
- 20 shares issued to the seller;
- the register opened from the chain, with the seller as its only member;
- an account whose classification was never verified, so it is not eligible
  to invest, and the owner of another company, eligible on a verified
  classification of their own.

## The journey

`test_the_demonstration_journey_runs_from_discovery_to_a_company_pack_read_without_the_platform`
calls one step method for each step of the definition and each step asserts its
own result. The payment is recorded before the offer is accepted. That is the
requirement: the owner decided on 25 September 2026 that a secondary buyer funds
before placing an offer ([decision](https://github.com/Ledova/ledova/blob/e277ce0881fc5bb5359d37f0e4257f9ef1bbb3c7/docs/decisions.md#payments-and-settlement)).
The buy order checks the buyer's balance on the node when it is created, and
the remaining steps run in the definition's order.

| Defined step               | Step                    | What the test does                                                                                                                                                                                                                                                                                                                                                                      | What it asserts                                                                                                                                                                                                                                                                                                                                         |
| -------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Discovery                  | `discover`              | The buyer reads the trading market, `/api/v1/trading/tokens/`                                                                                                                                                                                                                                                                                                                           | The class is listed with its contract address and no ask. The ineligible account gets an empty market, and the class's route gives it the same 404 as an unknown id                                                                                                                                                                                     |
| Seller listing             | `list_shares`           | The seller signs an order challenge over HTTP and creates a sell order; the create reads the registry and the seller's balance on the node                                                                                                                                                                                                                                              | The order rests open for 10 shares at 1.50, and the buyer's market read now shows that ask                                                                                                                                                                                                                                                              |
| Simulated external payment | `record_deposit`        | Staff record the buyer's off-platform AUD deposit as a `MintRequest` with a synthetic reference and date, and execute it, as the asset admin's mint form does                                                                                                                                                                                                                           | The request is `executed` with its reference, date, executing staff member and transaction; the node's receipt carries the AUDY mint to the buyer, and the buyer's AUDY balance rises by the deposit                                                                                                                                                    |
| Offer acceptance           | `accept`                | The buyer signs and creates a buy order at the ask                                                                                                                                                                                                                                                                                                                                      | The buy's submission is recorded as created, with its spent challenge, the resting order it matched and the swap it opened. The swap is `created`, with no transaction, and no balance has moved                                                                                                                                                        |
| Approvals                  | `approve`               | Both parties approve the swap contract through `approval-data` and `approval-broadcast`, and sign the settlement through `/swap/sign/`                                                                                                                                                                                                                                                  | Each historical whitelist change is a confirmed `setExpiry` transaction on the company's registry, which reports the future expiry; each party's company eligibility decision is live and is the one the order and the swap signature recorded; each token approval is confirmed; the swap moves from `seller_signed` to `executing`                    |
| Contract-enforced transfer | `transfer`              | The deferred `recover_swap_execution` job runs with its recorded arguments                                                                                                                                                                                                                                                                                                              | The relayer's `executeSwap` receipt emits `SwapExecuted`, and in that one transaction 10 shares reach the buyer and 15.00 AUDY reach the seller                                                                                                                                                                                                         |
| Reconciliation             | `finalise`, `reconcile` | `resolve_executing_swaps` runs before and after one more block under a two-block depth; `reconcile_every_register` compares the register with the node; the company's appointee uploads an `authority` document, prepares, approves and applies a wallet link for the buyer through `/register-links/`, then instructs the transfer over HTTP, and staff apply the transfer instruction | The swap completes only after the extra block, with its final receipt. The first reconciliation matches with the transfer waiting, first as `unlinked`, then as `uninstructed`. The instruction writes one transfer entry, `verify_register` passes, the holders read shows 10 and 10, and a second reconciliation matches at the new register sequence |

The test then checks that acceptance, payment, transfer and register update are
distinct records: the executed deposit, the accepted submission, the completed
swap and the register entry carry four increasing times, and the deposit's
transaction is not the settlement's. Its last step, `carry`, takes the
journey's end state to another interface, below.

## The verification list

| Defined item                   | Test                                                                                            | What it shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Duplicate requests             | The journey's `list_shares`, `transfer` and `reconcile` steps                                   | Re-posting the identical signed sell create returns the same order, and the class still has one order. Re-submitting the buyer's settlement signature after execution queues recovery again, and running every queued job leaves one signed attempt and the relayer's nonce advanced once. Re-submitting the register instruction returns the applied instruction; a fresh instruction for the same settlement is refused, and there is one transfer entry                                                                                                                                                                                                                                                                                                                                |
| Revocation                     | `test_a_revoked_buyer_is_removed_from_the_registry_and_can_neither_list_nor_transfer`           | After the trade, the company's appointee revokes the buyer's eligibility decision through `/eligibility-requests/{id}/revoke/`; the platform refuses the buyer's new sell order at once as `investor_not_eligible` while the registry still lists them, and the `refresh_whitelist_targets` job the revocation queued then removes the approval under the `company_revocation` cause: the registry reports expiry zero and no listing. A later sell order is refused as `not_whitelisted`, and a transfer signed with the buyer's key and broadcast raw reverts on the node with `SenderNotWhitelisted`, leaving every balance unchanged. Before the revocation, a simulated call of the same transfer succeeded, and the buyer's private source stays `submitted` with no staff reviewer |
| Direct contract calls          | `test_direct_calls_to_the_share_and_swap_contracts_revert_on_the_node`                          | A transfer the seller signs to an address with no approval reverts with `RecipientNotWhitelisted`. The buyer's own `executeSwap`, carrying the exact calldata the relayer was admitted to send with both signatures, reverts with `NotRelayer`. No balance moves, and the relayer then settles the same calldata                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Provider failure               | `test_register_reconciliation_fails_closed_while_the_provider_is_unreachable_and_then_recovers` | With `BLOCKCHAIN_RPC_URL` pointed at a closed local port, the scheduled reconciliation raises and records a failed reconciliation with no block. With the real URL restored, it matches. The client is not patched: the connection is refused                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Private-data isolation         | `test_another_tenant_reaches_none_of_the_journeys_records`                                      | After the whole journey, another tenant, the owner of another company, gets 404 from each swap and register route that the party or owner reads with 200, and the journey's orders are not in their order list, which does list their own. The company pack is a staff admin route: they are redirected to the admin login, no export is recorded, and staff holding the pack permissions reach its page                                                                                                                                                                                                                                                                                                                                                                                  |
| Migration to another interface | The journey's `carry` step                                                                      | Staff produce the [company pack](../../business/member-records.md#the-company-pack) for the journey's company through the admin pack page, naming an instruction and a recipient, and one `company_pack` export record is written for each of its share classes, each with the manifest's digest. The [independent consumer](../../business/member-records.md#checking-a-pack) reads the archive as `python -I -S`, with an empty environment and neither Django nor the database: it replays the class's two entries to its two current members, exits 0 and prints the recorded digest. The pack carries the settlement with the transaction the node mined, its final block and its register entry, and that entry chained to the opening                                                               |

## What is real and what is simulated

Real:

- the node: a Hardhat node on chain id 31337, which mines each transaction and
  enforces every contract rule;
- the contracts: `ShareTokenFactory`, `AUDY` and `AtomicSwap` from
  `deploy-all.ts`, and the share token and registry the factory creates;
- the database: PostgreSQL, fully migrated, with each API request under the
  application role as the ordinary suite runs it;
- the API: each route named above runs through Django's request handling,
  with the DRF test client standing in for the network and for sign-in;
- the signatures: every order challenge, token approval, settlement signature
  and raw transaction is signed with the party's own key;
- the company pack: produced through the staff admin page, and read by the
  consumer in a separate Python process that cannot reach the platform.

Simulated:

- **The payment.** No bank and no stablecoin provider take part. The buyer's
  AUD deposit is a `MintRequest` with a synthetic reference and date, and the
  AUDY it mints is the platform's own test stablecoin, which then pays the
  seller inside the swap. The owner confirmed this reading of "simulated
  external payment", and the payment before acceptance, on
  [#645](https://github.com/Ledova/ledova/issues/645).
- **The worker.** No Procrastinate worker runs. Where the journey itself
  defers a job, the test reads its recorded arguments from the job table and
  calls the task with them. The fixture's share-class deployment and issuance
  patch `.defer` and call the services directly, and the scheduled tasks are
  called directly.
- **Screens.** The staff actions, the historical whitelist changes, the deposit
  record and the transfer instruction's application, call the services the
  admin pages call, not the pages themselves. The company decisions, the
  eligibility acceptances, the wallet link and the revocation, go over HTTP
  through the API the Register and Company eligibility screens use, with the
  DRF test client standing in for the browser.
- **Finality.** The local node uses the test depth policy of one block, and
  two around the settlement sweep, not Base Sepolia's approved policy.
- **Identities and companies.** All of them are synthetic.

## What remains untested

- **A browser.** No browser drives this journey; Playwright covers sign-in only.
- **A public testnet.** The journey runs on a local node, never on Base Sepolia.
- **Live events.** Trading events are published to Redis, which the test does
  not observe.
