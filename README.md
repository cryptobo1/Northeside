<div align="center">

# Northeside

**Free weekly Premier League score predictions, sealed on-chain before kickoff.**

Fans predict every match of the week and seal their picks on QIE mainnet from their own wallet.
Nobody can read or change a sealed slip, every result is published with its evidence, and anyone
can verify any player's picks in the browser.

[**Live app**](https://northeside.netlify.app) ·
[Technical overview](docs/TECHNICAL.md) ·
[Commitment spec](docs/COMMITMENTS.md) ·
[Security](docs/SECURITY.md) ·
[Audit](docs/AUDIT.md)

![Chain](https://img.shields.io/badge/QIE%20mainnet-chain%201990-0b7a75)
![Solidity](https://img.shields.io/badge/Solidity-0.8.28-363636?logo=solidity)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![Node](https://img.shields.io/badge/Node-22-339933?logo=nodedotjs)
![License](https://img.shields.io/badge/license-MIT-blue)

</div>

---

## Contents

- [Overview](#overview)
- [How a matchweek works](#how-a-matchweek-works)
- [Features](#features)
- [Scoring](#scoring)
- [Built on QIE](#built-on-qie)
- [Architecture](#architecture)
- [Smart contracts](#smart-contracts)
- [Trust model and security](#trust-model-and-security)
- [Verifying a commitment](#verifying-a-commitment)
- [$NSD rewards](#nsd-rewards)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Deployment and operations](#deployment-and-operations)
- [Project status](#project-status)
- [Documentation](#documentation)
- [Security disclosures](#security-disclosures)
- [Built with](#built-with)
- [License](#license)

---

## Overview

Northeside is a free-to-play football prediction game. It was built for the **Consumer Apps &
Social** track of QIE Hackathon 3.0.

**The problem.** Fans love predicting football, but online promo contests feel rigged ("did they
change my picks?") and sponsor giveaways get farmed by bots. Creators who build football
communities have no clean way to be paid for the real fans they bring.

**The approach.**

| Principle | How Northeside applies it |
| --- | --- |
| **Provably fair** | Picks are sealed as a hash before kickoff and revealed after. The chain refuses any change once the first game starts. |
| **Free to enter** | No stakes, no deposits, no paid odds, no random draws. Players never pay to play. |
| **Self-custodial** | Every seal is a `commit()` sent from the player's own wallet. There is no relayer or forwarder. |
| **One person, one player** | Rankings and payouts count verified people, not wallets, so farming with many wallets does not pay. |
| **Chain as source of truth** | Commitments, results, scores and payout roots live on-chain. The database is only an index. |

**Who it serves.**

- **Players** predict all ten games of the matchweek in under a minute, climb the overall and
  league tables, and earn badges and streaks.
- **Hosts** (creators, clubs, communities) run leagues and are paid in QUSDC by sponsors for each
  verified person who keeps coming back.
- **Sponsors** pay only for real, returning, verified players, with every payout provable on-chain.

---

## How a matchweek works

```mermaid
sequenceDiagram
    autonumber
    participant P as Player (browser + wallet)
    participant N as Northeside backend
    participant C as QIE mainnet
    participant F as Football data (2 sources)

    N->>C: createMatchweek(fixturesRoot, lockTime, rulesHash)
    P->>P: Pick scores, generate 32-byte salt, compute commitment
    P->>C: commit(matchweekId, commitment) from own wallet
    P->>N: Upload encrypted payload (picks + salt)
    Note over C: First kickoff: commits are refused from here on
    N->>C: Reveal: check each payload against commitmentOf()
    F->>N: Results from both providers, which must agree
    N->>C: proposeResults(resultsRoot, revealsRoot, scoresRoot, evidenceURI)
    Note over C: 12-hour challenge window
    N->>C: finalize(matchweekId)
    N->>C: Post reward roots (hosts, $NSD, badges)
    P->>C: Claim with a Merkle proof, after a 24-hour review delay
```

1. **Open.** The operator creates the matchweek on-chain with the Merkle root of its fixtures, the
   lock time (the first kickoff) and the hash of the scoring rules. None of these can change
   afterwards.
2. **Seal.** The browser builds the picks and a random salt, computes the commitment and has the
   player's wallet send it. Players may re-seal as often as they like until lock. New wallets
   receive a small, rate-limited gas drip so their first seal is free.
3. **Reveal.** After lock, every stored payload is decrypted and checked against the commitment
   on-chain. Payloads are accepted only until 10 minutes after the first kickoff, so nobody can
   choose which of several seals to reveal once the scores are known.
4. **Results.** Two independent providers (football-data.org and TheSportsDB) must agree on every
   game. Postponed games are void. The results, reveals and scores roots are proposed together with
   a hashed evidence file.
5. **Challenge.** All three roots sit in a 12-hour challenge window. A challenge sends the
   matchweek back for corrected results.
6. **Finalize.** The roots become final, ranks are stored and payout roots are posted. Claims open
   24 hours after a root is posted.

Every step is automated, idempotent and re-checks the chain before acting.

---

## Features

**For players**

- Fast, mobile-first match board for all ten games, with quick picks and autosaved drafts across
  devices.
- Sign in with email (Privy embedded wallet) or connect QIE Wallet directly.
- Seal, re-seal and download a personal backup of every sealed slip.
- Overall, matchweek and league tables with shared ranks and no random tie-breaks.
- Live scores with a provisional table during games.
- Statistical chances for every match from a Dixon-Coles model, blended with the crowd's sealed
  picks after enough players have sealed. These are for information only; nothing is staked.
- Levels, sealing streaks and twelve achievement badges, mintable as soulbound tokens on QIE.
- Head-to-head challenges, personal invite links and a public Scouts table for referrals.
- Weekly recap cards with a share image, and one-tap sharing to WhatsApp, X and Telegram.
- Reminders by web push, email or Telegram before lock and when results are in.
- Installable PWA, an Android app and a Telegram Mini App.

**For hosts and sponsors**

- Public or private leagues with shareable invite links and story-format share cards.
- Sponsor campaigns funded in QUSDC, with the platform fee taken on-chain at funding.
- Payouts per verified, returning player, claimed by the host with a Merkle proof.
- Public payout reports whose hash is stored on-chain.

**For everyone**

- A Proof page for every matchweek listing every commitment, reveal and root with explorer links,
  and a verifier that recomputes any player's commitment in your browser.
- A live `/stats` page computed from on-chain events.
- In-app documentation and an optional AI assistant ("Ask Northeside") that explains the rules.

---

## Scoring

Scoring rules are versioned, and each matchweek stores the hash of its rules on-chain, so rules
can never change after a matchweek opens.

| Rule | Points |
| --- | --- |
| Exact score | **5** |
| Correct result (win, draw or loss) | **2** |
| Wrong result or void game | 0 |
| **Banker** (rules v2+) | One chosen game counts double, bonus included |
| **Beat the crowd** (rules v2+) | +1 / +2 / +3 when at most 50% / 25% / 10% of players called the result |
| **Partial slips** (rules v3) | Pick any number of games, at least one. A skipped game scores 0, and each game's crowd counts only the players who picked it |

Players are ranked by points, then by exact scores. Tied players share a rank. Rules v3 applies
from matchweek 12; matchweeks 12 and 13 were opened under v2 with no seals and run under v3 by a
recorded owner decision, disclosed on their Proof pages (`RULES_OVERRIDES` in
`packages/scoring/src/rules.ts`).

---

## Built on QIE

| QIE component | How Northeside uses it |
| --- | --- |
| **QIE mainnet** (chain 1990) | Every seal is a real transaction from the player's own wallet. Results, reveals, scores and payout roots are all anchored on-chain. |
| **QIE Wallet** | Discovered through EIP-6963 by `rdns: me.qiewallet` (never by `isMetaMask`) and listed first. |
| **QUSDC** | Sponsors fund `HostRewards` in QUSDC, hosts claim in QUSDC, and the fee is taken on-chain. The deploy script checks the token is `QUSDC` with 6 decimals. |
| **QIE names and QIE Pass** | A `.qie` name owned by the player's wallet verifies one account today. QIE Pass becomes the verification provider once its partner API is confirmed; no contract change is needed. |
| **QIE ID** | Shown as the player's handle. |

---

## Architecture

```mermaid
flowchart LR
    subgraph Client
        B["Browser PWA / Android / Telegram Mini App<br/>picks + salt stay local"]
    end
    subgraph Netlify
        W["Next.js app + /api/v1"]
        O["ops-worker<br/>(every 5 minutes)"]
    end
    DB[("Postgres (Supabase)<br/>index of the chain")]
    FD["football-data.org<br/>+ TheSportsDB"]
    subgraph QIE["QIE mainnet (chain 1990)"]
        M[NorthesideMatchweeks]
        H[HostRewards]
        I[IdentityAdapter]
        R["NorthesideToken / NSDRewards"]
        G[NorthesideBadges]
    end

    B -- "commit(hash) from the player's wallet" --> M
    B -- "claims" --> H & R & G
    B <--> W
    W <--> DB
    O <--> DB
    O -- "index · open · reveal · results · finalize · roots" --> QIE
    O <-- "two-source results" --> FD
```

- **The chain is the source of truth.** Postgres is an index that the worker rebuilds from
  contract events; if the two disagree, the chain wins.
- **Sealing does not depend on the backend.** If the API is down, the browser keeps the payload
  and syncs it later, up to the reveal deadline.
- **One background worker** runs every job in a single pass every five minutes, guarded by a
  database lease so runs never overlap. Each job succeeds at most once per run key and alerts the
  operator on failure.
- **Keys are separated by role** and server keys live only in Netlify's production context, so
  preview builds can never reach them.

| Worker job | What it does |
| --- | --- |
| `index-chain` | Mirrors contract events into Postgres, with reorg detection and alerts for any action Northeside did not make |
| `import-fixtures` / `open-matchweeks` | Imports the next matchday and opens it on-chain once its lock is near |
| `lock-and-reveal` | Verifies every stored payload against its on-chain commitment after lock |
| `fetch-results` / `publish-results` | Cross-checks both providers and proposes results, reveals and scores together |
| `finalize` | Confirms the roots after the challenge window and stores ranks |
| `post-reward-roots` / `post-nsd-roots` / `post-badge-roots` | Posts host payout, $NSD and badge Merkle roots |
| `compute-odds`, `notify`, `drip-health`, `check-providers`, `housekeeping` | Odds refits, reminders, gas-drip monitoring, provider health checks and cleanup |

---

## Smart contracts

Solidity 0.8.28, OpenZeppelin 5.4.0, compiled for the Shanghai EVM (QIE mainnet rejects Cancun
opcodes such as `TSTORE` and `MCOPY`). The contracts are **not upgradeable**: a new version is a new
deployment. All are source-verified on the [QIE explorer](https://mainnet.qie.digital).

| Contract | Address | What it enforces |
| --- | --- | --- |
| `NorthesideMatchweeks` | [`0xb9B7…0d0B`](https://mainnet.qie.digital/address/0xb9B7FF15Ab687621bF0B6D93064857f24F070d0B) | Commits only before lock. Fixtures root, lock time and rules hash are immutable. Results, reveals and scores roots are proposed together, no earlier than the last kickoff plus a buffer, then a 12-hour challenge window, then final. Holds no funds. |
| `HostRewards` | [`0x8b2f…6246`](https://mainnet.qie.digital/address/0x8b2f938F40c6A6d62C79f82a1f2d8DB12b6D6246) | Sponsor escrow in QUSDC with a fee of at most 10% taken at funding. One Merkle root per campaign and finalized matchweek, claims open 24 hours after posting and can never exceed the root. Refunds after expiry cannot be paused. Launch caps: 500 QUSDC per campaign, 2,000 QUSDC in total. |
| `IdentityAdapter` | [`0x7Bde…eAA9`](https://mainnet.qie.digital/address/0x7Bdef3854f9bC0B25271Cee756274fEb3d33eAA9) | EIP-712 attestations signed by the attester and submitted from the player's own wallet. At most 3 wallets per person; per-wallet nonces can be invalidated. |
| `NorthesideToken` ($NSD) | [`0xac23…34DF`](https://mainnet.qie.digital/address/0xac23edcF998dDff02F3Bc08d9Dad2A9dE05f34DF) | Fixed supply of 1,000,000, minted once. No owner, no minting, no pausing. |
| `NSDRewards` | [`0x31aF…395f`](https://mainnet.qie.digital/address/0x31aFa5801f3FB5444dF458569429d4e82483395f) | Weekly reward roots for finalized matchweeks only, verified people only, one claim per person per matchweek, 24-hour review delay, 90-day claim window. |
| `NorthesideBadges` | [`0xF351…bD90`](https://mainnet.qie.digital/address/0xF3518998135CEC527E1270B63780f32d4bceBd90) | Soulbound ERC-1155 achievement badges, minted by each player from a cumulative Merkle root. Not transferable, no monetary value. |

Full addresses, deployment blocks and role holders: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) and
[`contracts/deployments/`](contracts/deployments). Application code never hardcodes these
addresses; they come from environment configuration.

**Roles.** The admin role is held by a cold wallet that grants and revokes roles and is never used
by a server. Operator, results, attester, pauser and gas-drip keys are all separate. Only the admin
can unpause, so a leaked pauser key cannot undo an emergency pause.

---

## Trust model and security

Northeside is designed so that the operator cannot quietly change what players sealed, and so that
every operator action is visible and challengeable.

| Threat | Control |
| --- | --- |
| A player edits picks after kickoff | `commit` reverts at and after the lock time, which is immutable. Fuzz-tested. |
| Picks leak before lock | Only the hash is on-chain. Payloads are AES-256-GCM encrypted at rest, bound to wallet and matchweek. |
| A commitment is replayed elsewhere | Chain id and contract address are inside the hash. |
| A wrong match result | Two providers must agree. Overrides need a written reason published with the evidence. 12-hour challenge window. |
| Evidence or reports are edited afterwards | The on-chain URI carries `#keccak256=` of the exact bytes served. |
| Sybil wallets farm payouts | Only verified people count, once each, and host payouts require a returning player. |
| A bad reward root | 24-hour delay before claims, plus `replaceRoot` and `voidRoot` while nothing has been claimed. |
| Reentrancy or unusual tokens | `nonReentrant`, checks-effects-interactions, SafeERC20 and a balance-delta check at funding. |
| A leaked server key | Separate keys per role, URGENT alerts for any on-chain action Northeside did not make, pause, and pools funded in installments. |

The contracts went through an internal audit (Slither, a line-by-line review and an independent
second review). No Critical or High issues were found in the deployed contracts, and every finding
is fixed and covered by a test. This was not a paid third-party audit, so the launch caps stay in
place. Details: [`docs/AUDIT.md`](docs/AUDIT.md) and [`docs/SECURITY.md`](docs/SECURITY.md).

---

## Verifying a commitment

Anyone can check any player's picks with nothing but a Keccak-256 implementation:

```text
predictionsHash = keccak256(abi.encode(uint8[] home, uint8[] away, uint8 banker))   // payload v2 / v3
commitment      = keccak256(abi.encode(
                    uint256 chainId, address matchweeksContract, address player,
                    uint32 matchweekId, bytes32 fixturesRoot, bytes32 predictionsHash, bytes32 salt))
```

1. Read `commitmentOf(matchweekId, player)` on `NorthesideMatchweeks`, or open the matchweek's
   Proof page at `/proof/<id>`.
2. Recompute `predictionsHash` and `commitment` from the revealed payload.
3. They must match. The contract also offers `verifyReveal(player, id, predictionsHash, salt)` as a
   free `eth_call`.

The Solidity source of truth is
[`contracts/src/libraries/CommitmentLib.sol`](contracts/src/libraries/CommitmentLib.sol), and its
TypeScript twin is [`packages/commitments`](packages/commitments). Both are tested against the same
golden vectors. The full specification, including all Merkle tree leaf formats, is in
[`docs/COMMITMENTS.md`](docs/COMMITMENTS.md).

---

## $NSD rewards

$NSD is a fixed-supply ERC-20 token (1,000,000 NSD). It is never sold to players, and players never
buy, stake or deposit anything.

- **Season 1** (matchweeks 11–21) allocates 300,000 NSD: 24,000 NSD per matchweek plus a 36,000 NSD
  season finale.
- Each pool is shared over the top 10% of verified people who scored, with place *p* weighted
  1/*p*, at most 100 places, no place above 20% of the pool, and nothing paid when fewer than 10
  verified people scored.
- One person, one reward per matchweek, enforced on-chain however many wallets they use. Claims
  open 24 hours after a root is posted and stay open for 90 days.
- Every root's full allocation is published at `/api/v1/nsd/report/<matchweek>`.

Rules, tokenomics and launch checklist: [`docs/NSD.md`](docs/NSD.md) and
[`docs/TOKENOMICS.md`](docs/TOKENOMICS.md).

---

## Repository layout

A pnpm monorepo.

```text
.
├── apps/
│   └── web/                Next.js app: pages, /api/v1, ops worker, share cards, PWA, e2e suite
├── contracts/              Foundry project: contracts, unit/fuzz/invariant tests, deploy scripts,
│                           deployment records
├── packages/
│   ├── chain/              QIE chain definitions, rotating RPC transport, generated ABIs
│   ├── commitments/        Canonical commitment encoding (golden vectors shared with Solidity)
│   ├── core/               Services shared by the worker and CLI: indexer, pipeline, rewards,
│   │                       $NSD, gas drip, identity, notifications
│   ├── db/                 Drizzle schema and migrations (row-level security on), field encryption
│   ├── football/           football-data.org, TheSportsDB and API-Football clients, cross-check
│   ├── merkle/             OpenZeppelin StandardMerkleTree builders for every tree
│   ├── odds/               Dixon-Coles odds model and crowd blending
│   └── scoring/            Versioned scoring rules, ranking, host and $NSD payouts (bigint)
├── ops/
│   └── cli/                Operator CLI: overrides, campaigns, refunds, pause, migrations
├── mobile/
│   └── android/            Android app (Trusted Web Activity)
├── scripts/                Production deploy script
└── docs/                   Specifications, runbooks, audit and security notes
```

---

## Getting started

### Prerequisites

- **Node.js 22** and **pnpm 10**
- **Foundry 1.7** (`forge`, `anvil`)
- **PostgreSQL** (local, or a Supabase project) for running the app against a database

### Install and run

```bash
git clone https://github.com/cryptobo1/Northeside.git
cd Northeside
pnpm install

cp .env.example .env                    # fill in; addresses come from contracts/deployments/<chainId>.json
pnpm --filter @northeside/db migrate    # apply database migrations
pnpm dev                                # start the web app
```

Without contract addresses configured, the web app runs in a read-only preview mode.

### Configuration

Every variable the code reads is listed and documented in [`.env.example`](.env.example). The main
groups:

| Group | Variables |
| --- | --- |
| Chain | `NEXT_PUBLIC_CHAIN_ID`, `NEXT_PUBLIC_*_ADDRESS`, `NEXT_PUBLIC_DEPLOYED_AT_BLOCK`, `QIE_RPC_URLS` |
| Auth | `NEXT_PUBLIC_PRIVY_APP_ID`, `PRIVY_APP_SECRET`, `SESSION_SECRET` |
| Database | `DATABASE_URL`, `DATA_ENCRYPTION_KEY`, `PERSON_PEPPER` |
| Server keys | `OPERATOR_PRIVATE_KEY`, `RESULTS_PRIVATE_KEY`, `ATTESTER_PRIVATE_KEY`, `DRIP_PRIVATE_KEY` |
| Data | `FOOTBALL_DATA_API_KEY`, `RESULTS_SECONDARY`, `SEASON` |
| Automation | `CRON_SECRET`, `OPEN_DAYS_BEFORE_LOCK`, `RESULTS_BUFFER_SECONDS`, `AUTOMATION_PAUSED` |

The admin key never goes in any environment. Never commit `.env` or paste keys into chats, logs or
tools.

### Common commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run the web app locally |
| `pnpm build` | Bundle the ops worker and build the web app |
| `pnpm test:contracts` | Run every Foundry test, including fuzz, invariant and deploy-script tests |
| `pnpm test` | Run the package and CLI test suites |
| `pnpm --filter @northeside/web test` | Run the web unit tests |
| `pnpm typecheck` / `pnpm lint` | Type-check and lint the workspace |
| `pnpm cli <command>` | Run the operator CLI (`pnpm cli help` lists commands) |

---

## Testing

| Layer | Coverage |
| --- | --- |
| **Contracts** (Foundry) | Every revert path and role, lock-time and commitment fuzzing, tampered Merkle leaves, reentrancy, fee-on-transfer rejection, deploy-script checks, and invariant suites over random action sequences: solvency (`balance == Σ(budget − claimed − refunded)`), `claimed ≤ allocated ≤ budget`, deadlines never shortened, one claim per person |
| **Packages** (Vitest) | Golden vectors shared with Solidity, scoring and payout maths, provider cross-checks, odds model, and the database schema on PGlite |
| **Pipeline** | `packages/core/test/pipeline.test.ts` runs two full matchweeks on a local chain and database: seal, reveal, two-source results, finalize, a funded campaign and a host claiming QUSDC |
| **Browser** | `apps/web/e2e/run.mjs` deploys to anvil, runs the production build and drives Chromium with an injected QIE Wallet through sign-in, league creation, sealing, results, the Proof page verifier, badges and bundle-size limits |

CI runs formatting, contract size and opcode checks, Slither, all test suites, type checks, lint
and a dependency audit on every push and pull request. The full browser suite and a mainnet-fork
test run nightly.

---

## Deployment and operations

- **Contracts** are deployed with the Foundry scripts in `contracts/script/`, which refuse an
  unknown chain, a wrong token or shared keys. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
- **The app** runs on Netlify and is deployed only through
  [`scripts/deploy-production.sh`](scripts/deploy-production.sh). The script refuses a dirty tree,
  a commit not on `main` or a commit whose CI has not passed. It smoke-tests the live site and rolls
  back automatically if that fails.
- **Weekly operations** are fully automated by the ops worker. Situations that need a person
  (provider disagreement, a challenge, a wrong root) are covered by the operator CLI and the
  runbook in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md#weekly-operations-automated-on-netlify).
- **Health** is published at `/api/v1/status` (indexer lag, gas-drip balance, last job runs), and
  failures alert the operator by Telegram or email.
- **Emergency controls:** `pnpm cli automation pause` stops all automated transactions at once, and
  `pnpm cli pause matchweeks|rewards` pauses contracts with the pauser key.

---

## Project status

| Area | Status |
| --- | --- |
| Core game (seal, reveal, results, finalize, Proof pages) | Live on QIE mainnet |
| Host leagues and sponsor campaigns | Live; no sponsor campaign funded yet |
| Verification | Live with `.qie` names (one name, one account). QIE Pass is next, once its partner API is confirmed |
| $NSD token and rewards contract | Deployed on mainnet; see [`docs/NSD.md`](docs/NSD.md) for launch status |
| Soulbound badges | Live on mainnet |
| Contracts v1.1 (audit hardening) | In source and tested; mainnet runs v1 until v1.1 is deployed between matchweeks |
| Player prize vault | Designed, not deployed |
| Telegram Mini App | Built; needs the bot configured |

**Known limitations, stated openly**

- The results oracle is operator-run. It is constrained by two agreeing providers, published
  evidence and an on-chain challenge window, but it is not trustless.
- Verification is attested by Northeside (Mode B), not proven on-chain by QIE.
- Terms and Privacy (version 1.4) have not had an external legal review.
- All player, wallet and revenue figures are targets until they appear on `/stats`.

Owner actions still outstanding are tracked in [`docs/OWNER-ACTIONS.md`](docs/OWNER-ACTIONS.md).

---

## Documentation

| Document | Contents |
| --- | --- |
| [`docs/TECHNICAL.md`](docs/TECHNICAL.md) | Technical overview for reviewers |
| [`docs/COMMITMENTS.md`](docs/COMMITMENTS.md) | Canonical commitment encoding, payload format and Merkle tree leaves |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Deployment runbook, addresses, roles and weekly operations |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Threat model and controls |
| [`docs/AUDIT.md`](docs/AUDIT.md) | Contract audit findings and fixes |
| [`docs/NSD.md`](docs/NSD.md) | $NSD reward rules and launch checklist |
| [`docs/TOKENOMICS.md`](docs/TOKENOMICS.md) | Supply, allocation and the Season 1 payout formula |
| [`docs/ODDS.md`](docs/ODDS.md) | Odds model, data and backtest |
| [`docs/OWNER-ACTIONS.md`](docs/OWNER-ACTIONS.md) | Actions only the owner can take |
| [`CLAUDE.md`](CLAUDE.md) | Locked product decisions and engineering rules |

---

## Security disclosures

Please report vulnerabilities privately through GitHub's **Report a vulnerability** feature on this
repository's Security tab. Do not open public issues for security problems.

---

## Built with

Solidity 0.8.28 · Foundry · OpenZeppelin 5.4 · Next.js 16 · React 19 · TypeScript · viem · wagmi ·
Privy · Drizzle · PostgreSQL (Supabase) · Tailwind CSS 4 · Netlify

AI assistance (Claude Code) was used during implementation under the working rules in
[`CLAUDE.md`](CLAUDE.md). Every change is committed in small, tested steps.

Northeside is not affiliated with or endorsed by the Premier League or any club. Team names and
fixtures are used as facts.

---

## License

Released under the [MIT License](LICENSE).
