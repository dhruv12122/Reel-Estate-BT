// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title PropertyToken
 * @notice ERC-20 token representing fractional ownership of a real estate property.
 *         Total supply is 100 tokens. Each token = 1% ownership.
 *         All tokens are minted to the owner (developer/property issuer) on deployment.
 */
contract PropertyToken is ERC20, Ownable {
    // Property metadata (display only)
    string public propertyName;
    string public propertyAddress;
    uint256 public propertyValueInr; // e.g. 10 crore = 10_00_00_000

    uint256 public constant TOTAL_TOKENS = 100 * 1e18; // 100 tokens, 18 decimals

    event PropertyTokenized(
        string name,
        string propertyAddress,
        uint256 valueInr,
        uint256 totalTokens
    );

    constructor(
        string memory _propertyName,
        string memory _propertyAddr,
        uint256 _propertyValueInr,
        address initialOwner
    ) ERC20("PropertyToken", "PROP") Ownable(initialOwner) {
        propertyName = _propertyName;
        propertyAddress = _propertyAddr;
        propertyValueInr = _propertyValueInr;

        // Mint all 100 tokens to the specified owner
        _mint(initialOwner, TOTAL_TOKENS);

        emit PropertyTokenized(_propertyName, _propertyAddr, _propertyValueInr, TOTAL_TOKENS);
    }

    /**
     * @notice Returns the token balance as a percentage of total supply (0–100)
     * @param account Address to check
     */
    function ownershipPercent(address account) external view returns (uint256) {
        return (balanceOf(account) * 100) / totalSupply();
    }
}
