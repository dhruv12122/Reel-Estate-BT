const hre = require("hardhat");
const { ethers } = hre;

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  // 1. Deploy Factory
  console.log("\n[1/2] Deploying PropertyFactory...");
  const Factory = await ethers.getContractFactory("PropertyFactory");
  const factory = await Factory.deploy();
  await factory.waitForDeployment();
  const factoryAddr = await factory.getAddress();
  console.log("PropertyFactory deployed to:", factoryAddr);

  // 2. Create 2 Mock Properties
  console.log("\n[2/2] Creating initial properties...");
  const PRICE_1 = ethers.parseEther("0.01"); // 0.01 ETH/token
  const PRICE_2 = ethers.parseEther("0.05"); // 0.05 ETH/token

  let tx1 = await factory.createProperty(
    "Palm Heights Residency",
    "Bandra West, Mumbai",
    1_00_00_00_000n,
    PRICE_1
  );
  await tx1.wait();
  console.log("  -> Palm Heights created!");

  let tx2 = await factory.createProperty(
    "Ocean View Villas",
    "Goa, India",
    5_00_00_00_000n,
    PRICE_2
  );
  await tx2.wait();
  console.log("  -> Ocean View created!");

  // Summary
  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log(`║ Factory Address: ${factoryAddr} ║`);
  console.log("╚══════════════════════════════════════════════════════╝");
  console.log("\nSave this address into frontend/src/config/contracts.js");

  // Write addresses to JSON
  const fs = require("fs");
  const addresses = {
    network: hre.network.name,
    factory: factoryAddr,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync("deployed-addresses.json", JSON.stringify(addresses, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
