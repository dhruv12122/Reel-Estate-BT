/**
 * scripts/simulate.js
 * Full demo simulation: deploys all contracts, simulates 5 users buying tokens,
 * deposits rental income, and claims dividends.
 *
 * Run on local hardhat node: npx hardhat run scripts/simulate.js --network hardhat
 */

const hre = require("hardhat");
const { ethers } = hre;

async function main() {
  const signers = await ethers.getSigners();
  const [owner, alice, bob, carol, dave, eve] = signers;

  const PRICE = ethers.parseEther("0.01"); // 0.01 ETH per token

  console.log("═".repeat(60));
  console.log("  TOKENIZED REAL ESTATE - FULL DEMO SIMULATION");
  console.log("═".repeat(60));
  console.log("Owner:", owner.address);

  // ── Deploy contracts ────────────────────────────────────────────────────
  console.log("\n▶ Deploying contracts...");

  const PT = await ethers.getContractFactory("PropertyToken");
  const propertyToken = await PT.deploy("Palm Heights Residency", "Bandra West, Mumbai", 1_00_00_00_000n);
  await propertyToken.waitForDeployment();
  const ptAddr = await propertyToken.getAddress();

  const RD = await ethers.getContractFactory("RentalDistribution");
  const rentalDist = await RD.deploy(ptAddr);
  await rentalDist.waitForDeployment();
  const rdAddr = await rentalDist.getAddress();

  const MP = await ethers.getContractFactory("Marketplace");
  const marketplace = await MP.deploy(ptAddr, PRICE);
  await marketplace.waitForDeployment();
  const mpAddr = await marketplace.getAddress();

  console.log("  PropertyToken:        ", ptAddr);
  console.log("  RentalDistribution:   ", rdAddr);
  console.log("  Marketplace:          ", mpAddr);

  // Approve marketplace for all owner tokens
  await propertyToken.approve(mpAddr, await propertyToken.totalSupply());
  console.log("  Owner approved marketplace for all tokens ✓");

  // ── Step 1: Users buy tokens ────────────────────────────────────────────
  console.log("\n▶ Step 1: 5 users buying tokens from owner...");

  const buyers = [
    { name: "Alice", signer: alice, tokens: 20 },
    { name: "Bob",   signer: bob,   tokens: 15 },
    { name: "Carol", signer: carol, tokens: 25 },
    { name: "Dave",  signer: dave,  tokens: 10 },
    { name: "Eve",   signer: eve,   tokens: 10 },
  ];

  for (const buyer of buyers) {
    const cost = PRICE * BigInt(buyer.tokens);
    await marketplace.connect(buyer.signer).buyFromOwner(buyer.tokens, { value: cost });
    const bal = ethers.formatUnits(await propertyToken.balanceOf(buyer.signer.address), 18);
    console.log(`  ${buyer.name} bought ${buyer.tokens} tokens → balance: ${bal} PROP`);
  }

  const ownerBal = ethers.formatUnits(await propertyToken.balanceOf(owner.address), 18);
  console.log(`  Owner remaining: ${ownerBal} PROP`);

  // ── Step 2: Deposit rental income ───────────────────────────────────────
  console.log("\n▶ Step 2: Simulating rental income deposit (2 months)...");

  await rentalDist.depositRental({ value: ethers.parseEther("1") });
  console.log("  Month 1: Deposited 1 ETH rental income");

  await rentalDist.depositRental({ value: ethers.parseEther("0.5") });
  console.log("  Month 2: Deposited 0.5 ETH rental income");

  const totalEpochs = await rentalDist.epochCount();
  console.log(`  Total epochs: ${totalEpochs}`);

  // ── Step 3: View pending dividends ──────────────────────────────────────
  console.log("\n▶ Step 3: Pending dividends after 2 months...");
  for (const buyer of buyers) {
    const pending = await rentalDist.pendingDividends(buyer.signer.address);
    console.log(`  ${buyer.name}: ${ethers.formatEther(pending)} ETH`);
  }

  // ── Step 4: Users claim dividends ───────────────────────────────────────
  console.log("\n▶ Step 4: Users claiming dividends...");
  for (const buyer of buyers) {
    const before = await ethers.provider.getBalance(buyer.signer.address);
    await rentalDist.connect(buyer.signer).claimAll();
    const after = await ethers.provider.getBalance(buyer.signer.address);
    const diff = after - before;
    console.log(`  ${buyer.name} claimed: ~${parseFloat(ethers.formatEther(diff)).toFixed(4)} ETH (net after gas)`);
  }

  // ── Step 5: Secondary market trade ─────────────────────────────────────
  console.log("\n▶ Step 5: Secondary market — Alice sells 5 tokens to Bob...");
  const listPrice = ethers.parseEther("0.012"); // slightly above primary price
  await propertyToken.connect(alice).approve(mpAddr, ethers.parseEther("5"));
  const listTx = await marketplace.connect(alice).createListing(5, listPrice);
  await listTx.wait();
  console.log(`  Alice created listing: 5 PROP @ ${ethers.formatEther(listPrice)} ETH/token`);

  const listCost = listPrice * 5n;
  await marketplace.connect(bob).buyFromListing(0, { value: listCost });
  console.log(`  Bob bought Alice's listing for ${ethers.formatEther(listCost)} ETH`);

  const aliceFinal = ethers.formatUnits(await propertyToken.balanceOf(alice.address), 18);
  const bobFinal   = ethers.formatUnits(await propertyToken.balanceOf(bob.address), 18);
  console.log(`  Alice final balance: ${aliceFinal} PROP`);
  console.log(`  Bob final balance:   ${bobFinal} PROP`);

  // ── Final Summary ────────────────────────────────────────────────────────
  console.log("\n" + "═".repeat(60));
  console.log("  FINAL TOKEN DISTRIBUTION");
  console.log("═".repeat(60));

  const allHolders = [{ name: "Owner", address: owner.address }, ...buyers.map(b => ({ name: b.name, address: b.signer.address }))];
  for (const h of allHolders) {
    const bal = ethers.formatUnits(await propertyToken.balanceOf(h.address), 18);
    const pct = await propertyToken.ownershipPercent(h.address);
    console.log(`  ${h.name.padEnd(6)}: ${String(bal).padStart(5)} PROP  (${pct}% ownership)`);
  }

  console.log("\n✅ Simulation complete!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
