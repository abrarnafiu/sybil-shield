# Sybil Shield

Web3 antibot infrastructure. Score any wallet's humanity (0-100) and block bots from airdrops, NFT mints, and governance votes with one line of Solidity.

Professional airdrop farmers capture an estimated $1-3B annually from crypto projects. LayerZero's filtering found ~75% of claiming wallets were Sybil. Existing solutions are either too expensive ($100K+/year), too shallow (basic wallet-age checks), or post-hoc (forensic analysis after tokens are already gone).

Sybil Shield is an affordable, real-time, API-first alternative.

## How It Works

```
Wallet submits claim
  -> Project's airdrop contract
  -> calls SybilOracle.isHuman(wallet)
  -> Oracle reads from on-chain score registry (updated by scoring engine)
  -> Returns true/false
  -> Claim proceeds or reverts
```

The scoring engine analyzes on-chain behavior across multiple EVM chains and produces a humanity score from 0 (likely bot) to 100 (likely human). Scores are served via REST API and optionally synced to an on-chain oracle that smart contracts can query directly.

## Scoring Signals

Each signal contributes 0-20 points to the total score:

| Signal | What It Measures | Max Points |
|---|---|---|
| **Wallet Age** | How long the wallet has existed. Bots are typically fresh. | 20 |
| **Activity Pattern** | Transaction count and unique active days. Organic usage over time. | 20 |
| **Transaction Diversity** | Unique contracts, token transfers, NFT interactions. Real users touch many protocols. | 20 |
| **Funding Source** | Where initial funds came from. Bot clusters share funding patterns. | 20 |
| **Cross-Chain Presence** | Activity across multiple chains. Real users have organic multi-chain footprints. | 20 |

### Score Labels

| Score | Label | Meaning |
|---|---|---|
| 60-100 | `human` | Likely a real user |
| 30-59 | `suspicious` | Needs further review |
| 0-29 | `likely_bot` | Exhibits bot/Sybil patterns |

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL and Redis are **optional** — the app runs with in-memory storage in dev mode

### Setup

```bash
# Clone the repo
git clone https://github.com/abrarnafiu/sybil-shield.git
cd sybil-shield

# Install dependencies
npm install

# Start immediately (no config needed — uses mock data in dev mode)
npm run dev

# Open http://localhost:3000 for the dashboard
```

For production with real on-chain data:

```bash
cp .env.example .env
# Edit .env with your RPC URL, Etherscan API key, database, etc.
npm run db:migrate   # Create PostgreSQL tables
npm run dev
```

### Environment Variables

All variables are optional in dev mode. The app gracefully falls back to mock data and in-memory storage.

```
ETH_RPC_URL=        # Ethereum RPC endpoint (Alchemy, QuickNode, etc.)
ARB_RPC_URL=        # Arbitrum RPC (optional)
BASE_RPC_URL=       # Base RPC (optional)
ETHERSCAN_API_KEY=  # Etherscan API key (enables rich wallet history)
DATABASE_URL=       # PostgreSQL connection string (falls back to in-memory)
REDIS_URL=          # Redis connection string (falls back to in-memory)
PORT=               # API port (defaults to 3000)
API_KEY_SECRET=     # Secret for API key hashing
ORACLE_ADDRESS=     # Deployed SybilOracle contract address (optional)
ORACLE_PRIVATE_KEY= # Private key for oracle updater (optional)
```

## API Reference

### Score a Wallet

```
GET /score/:address
```

**Example:**

```bash
curl http://localhost:3000/score/0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045
```

**Response:**

```json
{
  "address": "0xd8da6bf26964af9d7eed9e03e53415d37aa96045",
  "score": 82,
  "label": "human",
  "breakdown": {
    "walletAge": 20,
    "activityPattern": 18,
    "transactionDiversity": 16,
    "fundingSource": 10,
    "crossChainPresence": 18
  },
  "confidence": 0.71,
  "analyzedAt": "2026-03-31T04:30:00.000Z"
}
```

### Batch Score

```
POST /score/batch
Content-Type: application/json
```

**Body:**

```json
{
  "addresses": [
    "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
    "0x00000000219ab540356cBB839Cbe05303d7705Fa"
  ]
}
```

**Response:**

```json
{
  "results": [
    { "address": "...", "score": 82, "label": "human", "..." : "..." },
    { "address": "...", "score": 14, "label": "likely_bot", "..." : "..." }
  ],
  "count": 2
}
```

- Max 100 addresses per batch request.

### Health Check

```
GET /health
```

Returns `{ "status": "ok" }`.

## Smart Contract Integration

### SybilOracle

The oracle contract stores wallet humanity scores on-chain. Deploy it once, then any airdrop or claim contract can query it.

**Key functions:**

```solidity
// Check if a wallet passes the default threshold (60)
function isHuman(address wallet) external view returns (bool);

// Check against a custom threshold
function isHumanWithThreshold(address wallet, uint8 threshold) external view returns (bool);

// Get the raw score (0-100)
function getScore(address wallet) external view returns (uint8);
```

### Integrating with Your Airdrop Contract

Add one line to your claim function:

```solidity
import "./SybilOracle.sol";

contract MyAirdrop {
    SybilOracle public oracle;

    constructor(address _oracle) {
        oracle = SybilOracle(_oracle);
    }

    function claim() external {
        require(allocations[msg.sender] > 0, "No allocation");

        // One line to block bots
        require(oracle.isHuman(msg.sender), "SybilShield: bot detected");

        // ... rest of your claim logic
    }
}
```

See [`contracts/src/ExampleAirdrop.sol`](contracts/src/ExampleAirdrop.sol) for a full working example.

## Architecture

```
sybil-shield/
├── public/
│   └── index.html             # Frontend dashboard (dark crypto theme)
├── src/
│   ├── server.ts              # Fastify server entry point
│   ├── config/
│   │   ├── env.ts             # Environment variable validation (Zod)
│   │   └── chains.ts          # EVM chain/provider configuration
│   ├── scoring/
│   │   ├── types.ts           # WalletProfile, ScoreBreakdown, WalletScore
│   │   ├── fetch-profile.ts   # Multi-source data fetching (Etherscan/RPC/mock)
│   │   ├── etherscan.ts       # Etherscan API integration
│   │   ├── score.ts           # Heuristic scoring engine (v1)
│   │   └── index.ts           # Public exports
│   ├── api/
│   │   └── routes.ts          # REST API route handlers
│   ├── db/
│   │   ├── schema.sql         # PostgreSQL table definitions
│   │   ├── store.ts           # Unified store (auto-selects backend)
│   │   ├── memory-store.ts    # In-memory fallback for dev mode
│   │   ├── client.ts          # Postgres connection
│   │   ├── migrate.ts         # Migration runner
│   │   ├── wallet-store.ts    # PostgreSQL score persistence
│   │   └── cache.ts           # Redis caching layer
│   └── blockchain/
│       └── oracle-updater.ts  # Syncs scores from DB to on-chain oracle
├── contracts/
│   └── src/
│       ├── SybilOracle.sol    # On-chain humanity score oracle
│       └── ExampleAirdrop.sol # Integration example
├── .env.example
├── package.json
└── tsconfig.json
```

### Data Flow

1. **Request** comes in via `GET /score/:address`
2. **Cache check** — Redis first, then PostgreSQL (1-hour TTL)
3. **Fetch** — If no cache hit, pull on-chain data from configured RPC providers
4. **Score** — Run the wallet profile through the heuristic scoring engine
5. **Store** — Write score to both PostgreSQL and Redis
6. **Sync** (optional) — Oracle updater pushes scores on-chain in batches

## Tech Stack

| Layer | Technology |
|---|---|
| API | Fastify 5, TypeScript |
| Blockchain | ethers.js 6, Solidity 0.8.24 |
| Database | PostgreSQL (via postgres.js) |
| Cache | Redis (via ioredis) |
| Validation | Zod |
| Rate Limiting | @fastify/rate-limit |

## Scripts

```bash
npm run dev        # Start dev server with hot reload
npm run build      # Compile TypeScript to dist/
npm start          # Run compiled server
npm run db:migrate # Run database migrations
npm test           # Run tests (vitest)
```

## Roadmap

- [ ] Integrate indexer APIs (Etherscan, Dune) for richer wallet history data
- [ ] Wallet clustering / graph analysis for Sybil network detection
- [ ] ML-based scoring model trained on labeled Sybil datasets (LayerZero, Hop Protocol)
- [ ] Dashboard frontend for customers to visualize flagged wallets
- [ ] API key management and tiered rate limiting
- [ ] Deploy oracle contract to Ethereum, Arbitrum, and Base testnets
- [ ] Webhook notifications for score changes
- [ ] Dispute/appeal mechanism for falsely flagged wallets

## License

MIT
