// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./PropertyToken.sol";

/**
 * @title Marketplace
 * @notice Simple fixed-price marketplace for PROP tokens.
 *
 * Two trading modes:
 *  1. Primary sale: Owner sells tokens from their own wallet at a fixed price.
 *  2. Secondary listings: Any holder can create a sell listing. Buyers buy from listings.
 *
 * Price is set in ETH (wei). No order book — just fixed price listings.
 */
contract Marketplace is Ownable {
    PropertyToken public immutable propertyToken;

    // Price per 1 full token (1e18 units) in wei — set by owner
    uint256 public pricePerToken;

    struct Listing {
        address seller;
        uint256 amount;    // in token units (1e18 = 1 full token)
        uint256 price;     // price per full token in wei (at listing time)
        bool active;
    }

    Listing[] public listings;

    event TokensBought(address indexed buyer, address indexed seller, uint256 amount, uint256 totalCost);
    event ListingCreated(uint256 indexed listingId, address indexed seller, uint256 amount, uint256 price);
    event ListingCancelled(uint256 indexed listingId, address indexed seller);

    constructor(address _propertyToken, uint256 _pricePerToken, address initialOwner) Ownable(initialOwner) {
        propertyToken = PropertyToken(_propertyToken);
        pricePerToken = _pricePerToken;
    }

    /**
     * @notice Owner updates the primary sale price
     */
    function setPricePerToken(uint256 _price) external onlyOwner {
        pricePerToken = _price;
    }

    /**
     * @notice Buy tokens directly from the owner's wallet (primary sale)
     * @param amount Number of full tokens to buy (e.g. 5 = 5 PROP)
     */
    function buyFromOwner(uint256 amount) external payable {
        require(amount > 0, "Amount must be > 0");
        uint256 tokenUnits = amount * 1e18;
        uint256 cost = (amount * pricePerToken);
        require(msg.value >= cost, "Insufficient ETH sent");

        address ownerAddr = owner();
        require(
            propertyToken.allowance(ownerAddr, address(this)) >= tokenUnits,
            "Owner must approve marketplace"
        );
        require(propertyToken.balanceOf(ownerAddr) >= tokenUnits, "Owner lacks tokens");

        // Transfer tokens from owner to buyer
        propertyToken.transferFrom(ownerAddr, msg.sender, tokenUnits);

        // Pay owner
        (bool ok, ) = payable(ownerAddr).call{value: cost}("");
        require(ok, "Payment to owner failed");

        // Refund excess ETH
        if (msg.value > cost) {
            (bool refund, ) = payable(msg.sender).call{value: msg.value - cost}("");
            require(refund, "Refund failed");
        }

        emit TokensBought(msg.sender, ownerAddr, amount, cost);
    }

    /**
     * @notice Create a secondary market sell listing
     * @param amount Number of full tokens to list
     * @param price Price per full token in wei
     */
    function createListing(uint256 amount, uint256 price) external returns (uint256 listingId) {
        require(amount > 0, "Amount must be > 0");
        require(price > 0, "Price must be > 0");
        uint256 tokenUnits = amount * 1e18;
        require(propertyToken.balanceOf(msg.sender) >= tokenUnits, "Insufficient balance");
        require(
            propertyToken.allowance(msg.sender, address(this)) >= tokenUnits,
            "Must approve marketplace first"
        );

        listingId = listings.length;
        listings.push(Listing({
            seller: msg.sender,
            amount: tokenUnits,
            price: price,
            active: true
        }));

        emit ListingCreated(listingId, msg.sender, amount, price);
    }

    /**
     * @notice Buy tokens from a secondary market listing
     */
    function buyFromListing(uint256 listingId) external payable {
        Listing storage listing = listings[listingId];
        require(listing.active, "Listing not active");
        require(listing.seller != msg.sender, "Cannot buy your own listing");

        // Cost = (listing.amount / 1e18) * listing.price
        uint256 cost = (listing.amount * listing.price) / 1e18;
        require(msg.value >= cost, "Insufficient ETH sent");

        listing.active = false;

        // Transfer tokens from seller to buyer
        propertyToken.transferFrom(listing.seller, msg.sender, listing.amount);

        // Pay seller
        (bool ok, ) = payable(listing.seller).call{value: cost}("");
        require(ok, "Payment to seller failed");

        // Refund excess
        if (msg.value > cost) {
            (bool refund, ) = payable(msg.sender).call{value: msg.value - cost}("");
            require(refund, "Refund failed");
        }

        emit TokensBought(msg.sender, listing.seller, listing.amount / 1e18, cost);
    }

    /**
     * @notice Cancel your own listing
     */
    function cancelListing(uint256 listingId) external {
        Listing storage listing = listings[listingId];
        require(listing.seller == msg.sender, "Not your listing");
        require(listing.active, "Already inactive");
        listing.active = false;
        emit ListingCancelled(listingId, msg.sender);
    }

    /**
     * @notice Returns all listings (caller should filter active ones)
     */
    function getListingCount() external view returns (uint256) {
        return listings.length;
    }

    /**
     * @notice Returns listing details
     */
    function getListing(uint256 id) external view returns (
        address seller,
        uint256 amount,
        uint256 price,
        bool active
    ) {
        Listing storage l = listings[id];
        return (l.seller, l.amount, l.price, l.active);
    }
}
