const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("RealEstate Platform (Multi-Property)", function () {
  let owner, alice, bob, carol;
  let factory;
  let pt, rd, mp; // contracts for Property 0

  const PRICE_PER_TOKEN = ethers.parseEther("0.01"); // 0.01 ETH per token

  beforeEach(async function () {
    [owner, alice, bob, carol] = await ethers.getSigners();

    // Deploy Factory
    const Factory = await ethers.getContractFactory("PropertyFactory");
    factory = await Factory.deploy();
    await factory.waitForDeployment();

    // Create Property
    await factory.createProperty(
      "Palm Heights",
      "Mumbai, India",
      1_00_00_00_000n,
      PRICE_PER_TOKEN
    );

    const prop = await factory.getProperty(0);

    // Get contract instances
    pt = await ethers.getContractAt("PropertyToken", prop.propertyToken);
    rd = await ethers.getContractAt("RentalDistribution", prop.rentalDistribution);
    mp = await ethers.getContractAt("Marketplace", prop.marketplace);

    // Approve marketplace to spend owner's ALL tokens
    await pt.connect(owner).approve(
      await mp.getAddress(),
      await pt.totalSupply()
    );
  });

  describe("PropertyFactory", function () {
    it("deploys a property with correct metadata", async function () {
      expect(await factory.getPropertiesCount()).to.equal(1);
      const prop = await factory.getProperty(0);
      expect(prop.name).to.equal("Palm Heights");
      expect(prop.owner).to.equal(owner.address);
    });

    it("allows deploying a second property", async function () {
      await factory.createProperty("Ocean View", "Goa", 2_000_000n, PRICE_PER_TOKEN);
      expect(await factory.getPropertiesCount()).to.equal(2);
      const prop2 = await factory.getProperty(1);
      expect(prop2.name).to.equal("Ocean View");
    });
  });

  // ── PropertyToken ─────────────────────────────────────────────────────────
  describe("PropertyToken", function () {
    it("mints all 100 tokens to the deployer (owner)", async function () {
      const balance = await pt.balanceOf(owner.address);
      expect(balance).to.equal(ethers.parseEther("100"));
    });
    it("total supply is 100 PROP", async function () {
      expect(await pt.totalSupply()).to.equal(ethers.parseEther("100"));
    });
  });

  // ── Marketplace ───────────────────────────────────────────────────────────
  describe("Marketplace - Primary Sale", function () {
    it("allows buyer to purchase tokens from owner", async function () {
      const cost = PRICE_PER_TOKEN * 10n; // 10 tokens = 0.1 ETH
      await mp.connect(alice).buyFromOwner(10, { value: cost });
      const balance = await pt.balanceOf(alice.address);
      expect(balance).to.equal(ethers.parseEther("10"));
    });
  });

  // ── Marketplace - Secondary ───────────────────────────────────────────────
  describe("Marketplace - Secondary Listings", function () {
    beforeEach(async function () {
      await mp.connect(alice).buyFromOwner(20, { value: PRICE_PER_TOKEN * 20n });
    });

    it("allows alice to list tokens and bob to buy", async function () {
      await pt.connect(alice).approve(await mp.getAddress(), ethers.parseEther("10"));
      await mp.connect(alice).createListing(10, PRICE_PER_TOKEN);

      await mp.connect(bob).buyFromListing(0, { value: PRICE_PER_TOKEN * 10n });
      expect(await pt.balanceOf(bob.address)).to.equal(ethers.parseEther("10"));
    });
  });

  // ── RentalDistribution ────────────────────────────────────────────────────
  describe("RentalDistribution", function () {
    beforeEach(async function () {
      await mp.connect(alice).buyFromOwner(30, { value: PRICE_PER_TOKEN * 30n });
      await mp.connect(bob).buyFromOwner(20, { value: PRICE_PER_TOKEN * 20n });
    });

    it("correctly handles split dividends", async function () {
      await rd.connect(owner).depositRental({ value: ethers.parseEther("1") });
      // alice gets 30% -> 0.3 ETH
      const alicePending = await rd.pendingDividends(alice.address);
      expect(alicePending).to.equal(ethers.parseEther("0.3"));
      
      const before = await ethers.provider.getBalance(alice.address);
      const tx = await rd.connect(alice).claimAll();
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      const after = await ethers.provider.getBalance(alice.address);
      
      expect(after - before + gasUsed).to.equal(ethers.parseEther("0.3"));
    });
  });
});
