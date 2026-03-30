// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./PropertyToken.sol";
import "./RentalDistribution.sol";
import "./Marketplace.sol";

/**
 * @title PropertyFactory
 * @notice Factory to dynamically deploy Tokenized Real Estate properties.
 *         It deploys the PropertyToken, RentalDistribution, and Marketplace,
 *         and transfers ownership of all 3 to the caller.
 */
contract PropertyFactory {
    struct Property {
        string name;
        string location;
        uint256 valueInr;
        address propertyToken;
        address rentalDistribution;
        address marketplace;
        address owner;
    }

    Property[] public properties;

    event PropertyCreated(
        uint256 indexed propertyId,
        string name,
        address propertyToken,
        address rentalDistribution,
        address marketplace,
        address owner
    );

    /**
     * @notice Deploy a new Property
     */
    function createProperty(
        string memory _name,
        string memory _location,
        uint256 _valueInr,
        uint256 _pricePerTokenWei
    ) external {
        // 1. Deploy Property Token (assign ownership & supply to caller)
        PropertyToken pt = new PropertyToken(_name, _location, _valueInr, msg.sender);

        // 2. Deploy Rental Distribution (assign ownership to caller)
        RentalDistribution rd = new RentalDistribution(address(pt), msg.sender);

        // 3. Deploy Marketplace (assign ownership to caller)
        Marketplace mp = new Marketplace(address(pt), _pricePerTokenWei, msg.sender);

        uint256 id = properties.length;
        properties.push(Property({
            name: _name,
            location: _location,
            valueInr: _valueInr,
            propertyToken: address(pt),
            rentalDistribution: address(rd),
            marketplace: address(mp),
            owner: msg.sender
        }));

        emit PropertyCreated(id, _name, address(pt), address(rd), address(mp), msg.sender);
    }

    /**
     * @notice Returns total number of properties deployed
     */
    function getPropertiesCount() external view returns (uint256) {
        return properties.length;
    }

    /**
     * @notice Returns full property struct
     */
    function getProperty(uint256 index) external view returns (Property memory) {
        return properties[index];
    }
}
