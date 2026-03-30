const hre = require("hardhat");
const { ethers } = hre;

async function main() {
  const signers = await ethers.getSigners();
  const [owner, alice, bob, carol, dave, eve] = signers;

  const PRICE = ethers.parseEther("0.01");

  console.log("═".repeat(60));
  console.log("  MULTI-PROPERTY DEMO SIMULATION");
  console.log("═".repeat(60));

  // Deploy Factory
  const Factory = await ethers.getContractFactory("PropertyFactory");
  const factory = await Factory.deploy();
  await factory.waitForDeployment();
  const factoryAddr = await factory.getAddress();
  console.log("\n▶ PropertyFactory deployed:", factoryAddr);

  // Create Property
  console.log("\n▶ Creating Property 1: Palm Heights...");
  let tx = await factory.createProperty("Palm Heights", "Mumbai", 1_00_00_00_000n, PRICE);
  await tx.wait();

  // Get Property 0 addresses
  const p1 = await factory.getProperty(0);
  console.log("  PropertyToken:      ", p1.propertyToken);
  console.log("  RentalDistribution: ", p1.rentalDistribution);
  console.log("  Marketplace:        ", p1.marketplace);

  const pt = await ethers.getContractAt("PropertyToken", p1.propertyToken);
  const rd = await ethers.getContractAt("RentalDistribution", p1.rentalDistribution);
  const mp = await ethers.getContractAt("Marketplace", p1.marketplace);

  // Approve marketplace for all owner tokens
  await pt.approve(p1.marketplace, await pt.totalSupply());
  console.log("  Owner approved marketplace for all 100 tokens ✓");

  // Step 1: Users buy tokens
  console.log("\n▶ Step 1: Alice and Bob buying tokens...");
  await mp.connect(alice).buyFromOwner(20, { value: PRICE * 20n });
  await mp.connect(bob).buyFromOwner(15, { value: PRICE * 15n });
  console.log(`  Alice bought 20 tokens. Bob bought 15.`);

  // Step 2: Deposit rental income
  console.log("\n▶ Step 2: Depositing 1 ETH rental income...");
  await rd.depositRental({ value: ethers.parseEther("1") });

  // Step 3: Alice claims
  console.log("\n▶ Step 3: Alice claims dividends...");
  await rd.connect(alice).claimAll();
  console.log(`  Alice claimed successfully.`);

  // Step 4: Secondary Trade
  console.log("\n▶ Step 4: Secondary market — Alice sells 5 tokens to Carol...");
  const listPrice = ethers.parseEther("0.012");
  await pt.connect(alice).approve(p1.marketplace, ethers.parseEther("5"));
  await mp.connect(alice).createListing(5, listPrice);
  await mp.connect(carol).buyFromListing(0, { value: listPrice * 5n });
  console.log("  Trade executed.");

  console.log("\n✅ Multi-Property Simulation complete!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
