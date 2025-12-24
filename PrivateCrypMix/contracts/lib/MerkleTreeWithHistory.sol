// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title MerkleTreeWithHistory
 * @notice A gas-efficient Merkle tree implementation with history
 * @dev Based on Tornado Cash's merkle tree implementation
 */
abstract contract MerkleTreeWithHistory {
    uint256 public constant FIELD_SIZE = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    uint256 public constant ZERO_VALUE = 21663839004416932945382355908790599225266501822907911457504978515578255421292;

    uint32 public immutable levels;

    // Mapping from level => index => hash
    mapping(uint256 => mapping(uint256 => bytes32)) internal filledSubtrees;
    // Mapping from index => root
    mapping(uint256 => bytes32) public roots;

    uint32 public constant ROOT_HISTORY_SIZE = 30;
    uint32 public currentRootIndex = 0;
    uint32 public nextIndex = 0;

    constructor(uint32 _levels) {
        require(_levels > 0, "Levels must be greater than zero");
        require(_levels < 32, "Levels must be less than 32");
        levels = _levels;

        // Initialize zero values for each level
        bytes32 currentZero = bytes32(ZERO_VALUE);
        for (uint32 i = 0; i < _levels; i++) {
            filledSubtrees[i][0] = currentZero;
            currentZero = hashLeftRight(currentZero, currentZero);
        }

        roots[0] = currentZero;
    }

    /**
     * @notice Hash two child nodes to get parent
     * @param left Left child hash
     * @param right Right child hash
     * @return The parent hash
     */
    function hashLeftRight(bytes32 left, bytes32 right) public pure returns (bytes32) {
        require(uint256(left) < FIELD_SIZE, "Left should be inside the field");
        require(uint256(right) < FIELD_SIZE, "Right should be inside the field");

        // Using keccak256 for simplicity, production should use Poseidon or MiMC
        return bytes32(uint256(keccak256(abi.encodePacked(left, right))) % FIELD_SIZE);
    }

    /**
     * @notice Insert a new leaf into the tree
     * @param leaf The commitment to insert
     * @return The index of the inserted leaf
     */
    function _insert(bytes32 leaf) internal returns (uint32) {
        uint32 _nextIndex = nextIndex;
        require(_nextIndex != uint32(2)**levels, "Merkle tree is full");

        uint32 currentIndex = _nextIndex;
        bytes32 currentLevelHash = leaf;
        bytes32 left;
        bytes32 right;

        for (uint32 i = 0; i < levels; i++) {
            if (currentIndex % 2 == 0) {
                left = currentLevelHash;
                right = zeros(i);
                filledSubtrees[i][currentIndex] = currentLevelHash;
            } else {
                left = filledSubtrees[i][currentIndex - 1];
                right = currentLevelHash;
            }
            currentLevelHash = hashLeftRight(left, right);
            currentIndex /= 2;
        }

        uint32 newRootIndex = (currentRootIndex + 1) % ROOT_HISTORY_SIZE;
        currentRootIndex = newRootIndex;
        roots[newRootIndex] = currentLevelHash;
        nextIndex = _nextIndex + 1;

        return _nextIndex;
    }

    /**
     * @notice Check if a root is known
     * @param root The root to check
     * @return Whether the root exists in history
     */
    function isKnownRoot(bytes32 root) public view returns (bool) {
        if (root == 0) return false;

        uint32 _currentRootIndex = currentRootIndex;
        uint32 i = _currentRootIndex;

        do {
            if (root == roots[i]) return true;
            if (i == 0) i = ROOT_HISTORY_SIZE;
            i--;
        } while (i != _currentRootIndex);

        return false;
    }

    /**
     * @notice Get the last recorded root
     * @return The current Merkle root
     */
    function getLastRoot() public view returns (bytes32) {
        return roots[currentRootIndex];
    }

    /**
     * @notice Get zero value for a given level
     * @param level The tree level
     * @return The zero hash at that level
     */
    function zeros(uint256 level) public pure returns (bytes32) {
        if (level == 0) return bytes32(ZERO_VALUE);

        bytes32 currentZero = bytes32(ZERO_VALUE);
        for (uint256 i = 0; i < level; i++) {
            currentZero = bytes32(uint256(keccak256(abi.encodePacked(currentZero, currentZero))) % FIELD_SIZE);
        }
        return currentZero;
    }
}
