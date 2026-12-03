// SPDX-License-Identifier: MIT
pragma solidity 0.8.38;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @notice Demo utility token used to pay for premium courses in Edu-Bchain.
/// @dev 18 decimals, initial supply minted to the deployer. Testnet only.
contract EduToken is ERC20, Ownable {
    constructor(address initialOwner, uint256 initialSupply)
        ERC20("Edu-Bchain Token", "EDU")
        Ownable(initialOwner)
    {
        _mint(initialOwner, initialSupply);
    }

    function mint(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert();
        _mint(to, amount);
    }
}
