// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title SybilOracle
 * @notice On-chain oracle that stores wallet humanity scores.
 *         Scores are updated off-chain by the Sybil Shield scoring engine
 *         and written on-chain by an authorized updater.
 *
 *         Airdrop/claim contracts call `isHuman(wallet)` to gate claims.
 */
contract SybilOracle {
    address public owner;
    address public updater;

    // Wallet address => humanity score (0-100). 0 = unknown/unscored.
    mapping(address => uint8) public scores;

    // Score threshold for isHuman() — default 60 (configurable per integration)
    uint8 public defaultThreshold = 60;

    event ScoreUpdated(address indexed wallet, uint8 score);
    event BatchScoresUpdated(uint256 count);
    event ThresholdUpdated(uint8 newThreshold);
    event UpdaterChanged(address indexed newUpdater);
    event OwnerChanged(address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyUpdater() {
        require(msg.sender == updater || msg.sender == owner, "Not authorized");
        _;
    }

    constructor(address _updater) {
        owner = msg.sender;
        updater = _updater;
    }

    /// @notice Check if a wallet is considered human (score >= threshold)
    /// @param wallet The wallet address to check
    /// @return True if the wallet's score meets the default threshold
    function isHuman(address wallet) external view returns (bool) {
        return scores[wallet] >= defaultThreshold;
    }

    /// @notice Check if a wallet meets a custom threshold
    /// @param wallet The wallet address to check
    /// @param threshold Custom minimum score
    /// @return True if the wallet's score meets the custom threshold
    function isHumanWithThreshold(
        address wallet,
        uint8 threshold
    ) external view returns (bool) {
        return scores[wallet] >= threshold;
    }

    /// @notice Get the raw score for a wallet
    /// @param wallet The wallet address
    /// @return The humanity score (0-100), 0 if unscored
    function getScore(address wallet) external view returns (uint8) {
        return scores[wallet];
    }

    /// @notice Update a single wallet's score
    function updateScore(address wallet, uint8 score) external onlyUpdater {
        require(score <= 100, "Score must be 0-100");
        scores[wallet] = score;
        emit ScoreUpdated(wallet, score);
    }

    /// @notice Batch update scores — gas efficient for bulk updates
    function updateScores(
        address[] calldata wallets,
        uint8[] calldata _scores
    ) external onlyUpdater {
        require(wallets.length == _scores.length, "Length mismatch");
        for (uint256 i = 0; i < wallets.length; i++) {
            require(_scores[i] <= 100, "Score must be 0-100");
            scores[wallets[i]] = _scores[i];
        }
        emit BatchScoresUpdated(wallets.length);
    }

    function setDefaultThreshold(uint8 _threshold) external onlyOwner {
        require(_threshold <= 100, "Threshold must be 0-100");
        defaultThreshold = _threshold;
        emit ThresholdUpdated(_threshold);
    }

    function setUpdater(address _updater) external onlyOwner {
        updater = _updater;
        emit UpdaterChanged(_updater);
    }

    function transferOwnership(address _newOwner) external onlyOwner {
        require(_newOwner != address(0), "Zero address");
        owner = _newOwner;
        emit OwnerChanged(_newOwner);
    }
}
