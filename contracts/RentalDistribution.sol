// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./PropertyToken.sol";

/**
 * @title RentalDistribution
 * @notice Accepts ETH as simulated rental income and allows token holders
 *         to claim dividends proportional to their PROP token balance.
 *
 * Distribution model (pull-based):
 *  - When ETH is deposited, the amount is recorded as a new "epoch"
 *  - Each user can claim their share of each epoch exactly once
 *  - Share = (userBalance / totalSupply) * epochAmount
 */
contract RentalDistribution is Ownable {
    PropertyToken public immutable propertyToken;

    struct Epoch {
        uint256 totalAmount;    // Total ETH deposited in this epoch
        uint256 totalSupply;    // PROP total supply snapshot at deposit time
        uint256 timestamp;
    }

    Epoch[] public epochs;

    // epochIndex => user => claimed
    mapping(uint256 => mapping(address => bool)) public claimed;

    event RentalDeposited(uint256 indexed epochIndex, uint256 amount, uint256 timestamp);
    event DividendClaimed(address indexed user, uint256 indexed epochIndex, uint256 amount);

    constructor(address _propertyToken, address initialOwner) Ownable(initialOwner) {
        propertyToken = PropertyToken(_propertyToken);
    }

    /**
     * @notice Deposit ETH as rental income (called by property owner / simulator)
     * @dev Creates a new epoch with a snapshot of total supply
     */
    function depositRental() external payable {
        require(msg.value > 0, "Must send ETH");
        uint256 epochIndex = epochs.length;
        epochs.push(Epoch({
            totalAmount: msg.value,
            totalSupply: propertyToken.totalSupply(),
            timestamp: block.timestamp
        }));
        emit RentalDeposited(epochIndex, msg.value, block.timestamp);
    }

    /**
     * @notice View pending dividends for a user across all unclaimed epochs
     */
    function pendingDividends(address user) external view returns (uint256 total) {
        uint256 userBalance = propertyToken.balanceOf(user);
        for (uint256 i = 0; i < epochs.length; i++) {
            if (!claimed[i][user] && epochs[i].totalSupply > 0) {
                total += (userBalance * epochs[i].totalAmount) / epochs[i].totalSupply;
            }
        }
    }

    /**
     * @notice Claim dividends for a specific epoch
     */
    function claimEpoch(uint256 epochIndex) external {
        require(epochIndex < epochs.length, "Invalid epoch");
        require(!claimed[epochIndex][msg.sender], "Already claimed");

        Epoch storage epoch = epochs[epochIndex];
        uint256 userBalance = propertyToken.balanceOf(msg.sender);
        require(userBalance > 0, "No tokens held");
        require(epoch.totalSupply > 0, "Zero supply snapshot");

        claimed[epochIndex][msg.sender] = true;

        uint256 share = (userBalance * epoch.totalAmount) / epoch.totalSupply;
        require(share > 0, "Nothing to claim");

        (bool ok, ) = payable(msg.sender).call{value: share}("");
        require(ok, "Transfer failed");

        emit DividendClaimed(msg.sender, epochIndex, share);
    }

    /**
     * @notice Claim ALL pending dividends in one transaction
     */
    function claimAll() external {
        uint256 userBalance = propertyToken.balanceOf(msg.sender);
        require(userBalance > 0, "No tokens held");

        uint256 totalPayout = 0;
        for (uint256 i = 0; i < epochs.length; i++) {
            if (!claimed[i][msg.sender] && epochs[i].totalSupply > 0) {
                claimed[i][msg.sender] = true;
                totalPayout += (userBalance * epochs[i].totalAmount) / epochs[i].totalSupply;
            }
        }
        require(totalPayout > 0, "Nothing to claim");

        (bool ok, ) = payable(msg.sender).call{value: totalPayout}("");
        require(ok, "Transfer failed");

        emit DividendClaimed(msg.sender, type(uint256).max, totalPayout);
    }

    /**
     * @notice Returns total number of epochs (rental deposits)
     */
    function epochCount() external view returns (uint256) {
        return epochs.length;
    }

    /**
     * @notice Returns epoch details
     */
    function getEpoch(uint256 index) external view returns (uint256 totalAmount, uint256 totalSupply, uint256 timestamp) {
        Epoch storage e = epochs[index];
        return (e.totalAmount, e.totalSupply, e.timestamp);
    }
}
