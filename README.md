# RealChain — Tokenized Real Estate Investment Platform

> Blockchain-based prototype for fractional real estate ownership, rental income distribution, and secondary market trading.

## Architecture

```
real-estate-platform/
├── contracts/
│   ├── PropertyFactory.sol      # Factory to deploy new properties dynamically
│   ├── PropertyToken.sol        # ERC-20, 100 tokens = 100% ownership
│   ├── RentalDistribution.sol   # Epoch-based dividend distribution
│   └── Marketplace.sol          # Primary + secondary token trading
├── scripts/
│   ├── deploy.js                # Deploys Factory + 2 Mock Properties
│   └── simulate.js              # Full demo simulation (local)
├── test/
│   └── RealEstatePlatform.test.js  # 13 comprehensive tests
├── frontend/                    # React app (ethers.js v6)
│   └── src/
│       ├── config/contracts.js  # ← Paste deployed addresses here
│       ├── context/Web3Context.jsx
│       ├── abis/                # Contract ABIs
│       └── pages/               # Home, BuyTokens, Portfolio, Dividends
└── hardhat.config.js
```

## Smart Contracts

| Contract | Purpose |
|---|---|
| `PropertyFactory` | Decentralized registry. Deploys the other 3 contracts for every new property added. |
| `PropertyToken` | ERC-20 token. 100 PROP = 100% property. All initial supply minted to the property creator. |
| `RentalDistribution` | Owner deposits ETH as rent. Holders claim proportional share. |
| `Marketplace` | Buy from owner (primary) or list/buy from other holders (secondary). |

---

## Setup

### Prerequisites
- Node.js ≥ 18
- [MetaMask](https://metamask.io) browser extension
- Sepolia ETH: [sepoliafaucet.com](https://sepoliafaucet.com)
- (Optional) Alchemy/Infura account for Sepolia RPC

### 1. Install dependencies

```bash
cd real-estate-platform
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:
```
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
PRIVATE_KEY=your_metamask_private_key
```

---

## Running Locally (Recommended for Demo)

### Step 1 — Start local Hardhat node
```bash
npx hardhat node
```
This gives you 20 funded test accounts.

### Step 2 — Deploy to local node (new terminal)
```bash
npx hardhat run scripts/deploy.js --network hardhat
```
Copy the printed addresses.

### Step 3 — Update frontend config

Edit `frontend/src/config/contracts.js`:
```js
export const NETWORK_CHAIN_ID = 31337;   // local Hardhat
export const CONTRACT_ADDRESSES = {
  propertyFactory: "0x...",   // paste the Factory address from deploy output
};
```

### Step 4 — Configure MetaMask for local network
- Network: `Hardhat Local`
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Import a test account using one of the private keys printed by `npx hardhat node`

### Step 5 — Start the frontend
```bash
cd frontend
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000)

---

## Running on Sepolia Testnet

```bash
# Deploy
npx hardhat run scripts/deploy.js --network sepolia

# Update frontend/src/config/contracts.js with the deployed addresses
# Set NETWORK_CHAIN_ID = 11155111

cd frontend && npm start
```

---

## Running Tests

```bash
npx hardhat test
```

Expected output: **13 passing** tests covering:
- Token minting and supply
- Primary market (buy from owner, refunds)
- Secondary market (listings, cancels, buying)
- Rental epochs, pending dividends
- Claim and double-claim prevention
- Multi-epoch accumulation

---

## Full Demo Flow

### Run the automated simulation
```bash
npx hardhat run scripts/simulate.js --network hardhat
```

This simulates:
1. ✅ PropertyFactory deployed
2. ✅ 2 Properties ("Palm Heights" and "Ocean View") created programmatically
3. ✅ 5 users (Alice/Bob/Carol/Dave/Eve) buy tokens on Palm Heights
4. ✅ 2 months of rental income deposited
5. ✅ All users claim dividends proportionally
6. ✅ Alice sells 5 tokens to Carol on the secondary market

### Manual frontend flow
1. Open `http://localhost:3000`
2. **Home** → Connect MetaMask
3. **Buy Tokens** → Enter amount → click Buy → approve in MetaMask
4. **Dividends** → Deposit rental income (owner wallet) → Claim All
5. **Portfolio** → Create a listing → switch accounts → buy the listing

---

## Demo Scenario

| User | Tokens Bought | Ownership | Dividend (out of 1 ETH) |
|------|:---:|:---:|:---:|
| Alice | 20 | 20% | 0.2 ETH |
| Bob   | 15 | 15% | 0.15 ETH |
| Carol | 25 | 25% | 0.25 ETH |
| Dave  | 10 | 10% | 0.1 ETH |
| Eve   | 10 | 10% | 0.1 ETH |
| Owner | 20 | 20% | 0.2 ETH |

---

## Contract Design Notes

- **Pull-based distribution**: No push loops → gas safe for any number of holders
- **Epoch snapshots**: Each rental deposit creates an epoch with a total-supply snapshot
- **Fixed price marketplace**: Simple, no order book
- **Secondary approval flow**: Seller must `approve` marketplace before listing

## Constraints (Prototype)
- No KYC / AML
- No real payment gateway
- No persistent database
- Uses ETH for rental income simulation (not USDC)
- No production security audit
