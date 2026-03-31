// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./SybilOracle.sol";

/**
 * @title ExampleAirdrop
 * @notice Demonstrates how a project integrates Sybil Shield.
 *         One line added to the claim function gates bot wallets.
 */
contract ExampleAirdrop {
    SybilOracle public oracle;
    address public token;
    mapping(address => bool) public claimed;
    mapping(address => uint256) public allocations;

    constructor(address _oracle, address _token) {
        oracle = SybilOracle(_oracle);
        token = _token;
    }

    function claim() external {
        require(!claimed[msg.sender], "Already claimed");
        require(allocations[msg.sender] > 0, "No allocation");

        // === SYBIL SHIELD INTEGRATION — one line ===
        require(oracle.isHuman(msg.sender), "SybilShield: bot detected");

        claimed[msg.sender] = true;

        // Transfer tokens (simplified — use SafeERC20 in production)
        (bool ok, ) = token.call(
            abi.encodeWithSignature(
                "transfer(address,uint256)",
                msg.sender,
                allocations[msg.sender]
            )
        );
        require(ok, "Transfer failed");
    }
}
