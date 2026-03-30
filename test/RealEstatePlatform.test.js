// test/RealEstatePlatform.test.js
const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("RealEstate Platform", function () {
  let owner, alice, bob, carol;
  let propertyToken, rentalDist, marketplace;

  const PRICE_PER_TOKEN = ethers.parseEther("0.01"); // 0.01 ETH per token

  beforeEach(async function () {
    [owner, alice, bob, carol] = await ethers.getSigners();

    // Deploy PropertyToken
    const PropertyToken = await ethers.getContractFactory("PropertyToken");
    propertyToken = await PropertyToken.deploy(
      "Palm Heights",
      "Mumbai, India",
      1_00_00_00_000n
    );

    // Deploy RentalDistribution
    const RentalDistribution = await ethers.getContractFactory("RentalDistribution");
    rentalDist = await RentalDistribution.deploy(await propertyToken.getAddress());

    // Deploy Marketplace
    const Marketplace = await ethers.getContractFactory("Marketplace");
    marketplace = await Marketplace.deploy(
      await propertyToken.getAddress(),
      PRICE_PER_TOKEN
    );

    // Approve marketplace to spend owner's ALL tokens
    await propertyToken.approve(
      await marketplace.getAddress(),
      await propertyToken.totalSupply()
    );
  });

  // ── PropertyToken ─────────────────────────────────────────────────────────
  describe("PropertyToken", function () {
    it("mints all 100 tokens to owner on deploy", async function () {
      const balance = await propertyToken.balanceOf(owner.address);
      expect(balance).to.equal(ethers.parseEther("100"));
    });

    it("total supply is 100 PROP", async function () {
      expect(await propertyToken.totalSupply()).to.equal(ethers.parseEther("100"));
    });

    it("ownershipPercent returns 100 for full owner", async function () {
      expect(await propertyToken.ownershipPercent(owner.address)).to.equal(100n);
    });

    it("ownershipPercent returns 0 for no tokens", async function () {
      expect(await propertyToken.ownershipPercent(alice.address)).to.equal(0n);
    });
  });

  // ── Marketplace ───────────────────────────────────────────────────────────
  describe("Marketplace - Primary Sale", function () {
    it("allows buyer to purchase tokens from owner", async function () {
      const cost = PRICE_PER_TOKEN * 10n; // 10 tokens = 0.1 ETH
      await marketplace.connect(alice).buyFromOwner(10, { value: cost });
      const balance = await propertyToken.balanceOf(alice.address);
      expect(balance).to.equal(ethers.parseEther("10"));
    });

    it("reverts if insufficient ETH is sent", async function () {
      await expect(
        marketplace.connect(alice).buyFromOwner(10, { value: ethers.parseEther("0.05") })
      ).to.be.revertedWith("Insufficient ETH sent");
    });

    it("refunds excess ETH to buyer", async function () {
      const cost = PRICE_PER_TOKEN * 5n;
      const extra = ethers.parseEther("1");
      const aliceBefore = await ethers.provider.getBalance(alice.address);
      const tx = await marketplace.connect(alice).buyFromOwner(5, { value: cost + extra });
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      const aliceAfter = await ethers.provider.getBalance(alice.address);
      // Alice paid cost + gas, not cost + extra + gas
      expect(aliceBefore - aliceAfter).to.be.closeTo(cost + gasUsed, ethers.parseEther("0.001"));
    });
  });

  // ── Marketplace - Secondary ───────────────────────────────────────────────
  describe("Marketplace - Secondary Listings", function () {
    beforeEach(async function () {
      // Give alice 20 tokens
      await marketplace.connect(alice).buyFromOwner(20, { value: PRICE_PER_TOKEN * 20n });
    });

    it("allows alice to list tokens", async function () {
      await propertyToken.connect(alice).approve(await marketplace.getAddress(), ethers.parseEther("10"));
      await marketplace.connect(alice).createListing(10, PRICE_PER_TOKEN);
      const [seller, amount, price, active] = await marketplace.getListing(0);
      expect(seller).to.equal(alice.address);
      expect(active).to.be.true;
    });

    it("allows bob to buy alice's listing", async function () {
      await propertyToken.connect(alice).approve(await marketplace.getAddress(), ethers.parseEther("10"));
      await marketplace.connect(alice).createListing(10, PRICE_PER_TOKEN);

      const cost = PRICE_PER_TOKEN * 10n;
      await marketplace.connect(bob).buyFromListing(0, { value: cost });

      expect(await propertyToken.balanceOf(bob.address)).to.equal(ethers.parseEther("10"));
      expect(await propertyToken.balanceOf(alice.address)).to.equal(ethers.parseEther("10"));
    });

    it("cannot buy own listing", async function () {
      await propertyToken.connect(alice).approve(await marketplace.getAddress(), ethers.parseEther("10"));
      await marketplace.connect(alice).createListing(10, PRICE_PER_TOKEN);
      await expect(
        marketplace.connect(alice).buyFromListing(0, { value: PRICE_PER_TOKEN * 10n })
      ).to.be.revertedWith("Cannot buy your own listing");
    });

    it("listing becomes inactive after purchase", async function () {
      await propertyToken.connect(alice).approve(await marketplace.getAddress(), ethers.parseEther("5"));
      await marketplace.connect(alice).createListing(5, PRICE_PER_TOKEN);
      await marketplace.connect(bob).buyFromListing(0, { value: PRICE_PER_TOKEN * 5n });
      const [, , , active] = await marketplace.getListing(0);
      expect(active).to.be.false;
    });
  });

  // ── RentalDistribution ────────────────────────────────────────────────────
  describe("RentalDistribution", function () {
    beforeEach(async function () {
      // alice buy 30 tokens, bob buy 20, rest stay with owner (50)
      await marketplace.connect(alice).buyFromOwner(30, { value: PRICE_PER_TOKEN * 30n });
      await marketplace.connect(bob).buyFromOwner(20, { value: PRICE_PER_TOKEN * 20n });
    });

    it("creates an epoch on rental deposit", async function () {
      await rentalDist.depositRental({ value: ethers.parseEther("1") });
      expect(await rentalDist.epochCount()).to.equal(1n);
    });

    it("correctly calculates pending dividends", async function () {
      // Deposit 1 ETH rental
      await rentalDist.depositRental({ value: ethers.parseEther("1") });

      // alice has 30/100 = 30% → 0.3 ETH
      const alicePending = await rentalDist.pendingDividends(alice.address);
      expect(alicePending).to.equal(ethers.parseEther("0.3"));

      // bob has 20/100 = 20% → 0.2 ETH
      const bobPending = await rentalDist.pendingDividends(bob.address);
      expect(bobPending).to.equal(ethers.parseEther("0.2"));
    });

    it("allows alice to claim dividends", async function () {
      await rentalDist.depositRental({ value: ethers.parseEther("1") });
      const before = await ethers.provider.getBalance(alice.address);
      const tx = await rentalDist.connect(alice).claimAll();
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      const after = await ethers.provider.getBalance(alice.address);
      // Net gain = 0.3 ETH - gas
      expect(after - before + gasUsed).to.equal(ethers.parseEther("0.3"));
    });

    it("prevents double claiming", async function () {
      await rentalDist.depositRental({ value: ethers.parseEther("1") });
      await rentalDist.connect(alice).claimEpoch(0);
      // Pending should be zero now
      expect(await rentalDist.pendingDividends(alice.address)).to.equal(0n);
    });

    it("handles multiple epochs correctly", async function () {
      await rentalDist.depositRental({ value: ethers.parseEther("1") });
      await rentalDist.depositRental({ value: ethers.parseEther("2") });

      // alice pending across 2 epochs: 0.3 + 0.6 = 0.9 ETH
      const pending = await rentalDist.pendingDividends(alice.address);
      expect(pending).to.equal(ethers.parseEther("0.9"));
    });
  });
});
