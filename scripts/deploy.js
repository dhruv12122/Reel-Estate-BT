// scripts/deploy.js
// Deploys PropertyToken, RentalDistribution, and Marketplace to the selected network.
// Run: npx hardhat run scripts/deploy.js --network sepolia
// Or:  npx hardhat run scripts/deploy.js --network hardhat

const hre = require("hardhat");
const { ethers } = hre;

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deployer address:", deployer.address);
  console.log(
    "Deployer balance:",
    ethers.formatEther(await ethers.provider.getBalance(deployer.address)),
    "ETH"
  );

  // ── 1. Deploy PropertyToken ──────────────────────────────────────────────
  console.log("\n[1/3] Deploying PropertyToken...");
  const PropertyToken = await ethers.getContractFactory("PropertyToken");
  const propertyToken = await PropertyToken.deploy(
    "Palm Heights Residency",          // Property name (display)
    "Bandra West, Mumbai, Maharashtra", // Property address (display)
    1_00_00_00_000n                    // 10 Crore INR in paisa? No — raw number for display
  );
  await propertyToken.waitForDeployment();
  const ptAddress = await propertyToken.getAddress();
  console.log("PropertyToken deployed to:", ptAddress);
  console.log(
    "Owner token balance:",
    ethers.formatUnits(await propertyToken.balanceOf(deployer.address), 18),
    "PROP"
  );

  // ── 2. Deploy RentalDistribution ─────────────────────────────────────────
  console.log("\n[2/3] Deploying RentalDistribution...");
  const RentalDistribution = await ethers.getContractFactory("RentalDistribution");
  const rentalDist = await RentalDistribution.deploy(ptAddress);
  await rentalDist.waitForDeployment();
  const rdAddress = await rentalDist.getAddress();
  console.log("RentalDistribution deployed to:", rdAddress);

  // ── 3. Deploy Marketplace ────────────────────────────────────────────────
  // Price per token = 0.01 ETH (100 tokens → 1 ETH total for a ₹10cr property prototype)
  const PRICE_PER_TOKEN = ethers.parseEther("0.01");
  console.log("\n[3/3] Deploying Marketplace...");
  const Marketplace = await ethers.getContractFactory("Marketplace");
  const marketplace = await Marketplace.deploy(ptAddress, PRICE_PER_TOKEN);
  await marketplace.waitForDeployment();
  const mpAddress = await marketplace.getAddress();
  console.log("Marketplace deployed to:", mpAddress);

  // ── 4. Approve Marketplace to transfer owner's tokens ────────────────────
  console.log("\nApproving Marketplace for all owner tokens...");
  const totalSupply = await propertyToken.totalSupply();
  const approveTx = await propertyToken.approve(mpAddress, totalSupply);
  await approveTx.wait();
  console.log("Approved!");

  // ── Summary ──────────────────────────────────────────────────────────────
  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log("║        DEPLOYMENT SUMMARY                            ║");
  console.log("╠══════════════════════════════════════════════════════╣");
  console.log(`║ PropertyToken:        ${ptAddress} ║`);
  console.log(`║ RentalDistribution:   ${rdAddress} ║`);
  console.log(`║ Marketplace:          ${mpAddress} ║`);
  console.log("╚══════════════════════════════════════════════════════╝");
  console.log("\nSave these addresses into frontend/src/config/contracts.js");

  // Write addresses to a JSON file for the frontend to consume
  const fs = require("fs");
  const addresses = {
    network: hre.network.name,
    propertyToken: ptAddress,
    rentalDistribution: rdAddress,
    marketplace: mpAddress,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync("deployed-addresses.json", JSON.stringify(addresses, null, 2));
  console.log("\nAddresses written to deployed-addresses.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
