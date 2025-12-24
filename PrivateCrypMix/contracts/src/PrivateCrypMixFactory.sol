// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./PrivateCrypMix.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title PrivateCrypMixFactory
 * @notice Factory contract for deploying mixer instances with different denominations
 */
contract PrivateCrypMixFactory is Ownable {
    // ============ State ============

    /// @notice Mapping of token => denomination => mixer address
    mapping(address => mapping(uint256 => address)) public mixers;

    /// @notice Array of all deployed mixer addresses
    address[] public allMixers;

    /// @notice Supported denominations for each token
    mapping(address => uint256[]) public tokenDenominations;

    /// @notice Addresses of external contracts
    address public verifier;
    address public aavePool;
    address public connext;

    /// @notice Mapping of token to its aToken
    mapping(address => address) public aTokens;

    // ============ Events ============

    event MixerDeployed(
        address indexed mixer,
        address indexed token,
        uint256 denomination
    );

    event VerifierUpdated(address indexed newVerifier);
    event AavePoolUpdated(address indexed newAavePool);
    event ConnextUpdated(address indexed newConnext);
    event ATokenSet(address indexed token, address indexed aToken);

    // ============ Errors ============

    error MixerAlreadyExists();
    error InvalidAddress();
    error ATokenNotSet();

    // ============ Constructor ============

    constructor(
        address _verifier,
        address _aavePool,
        address _connext
    ) Ownable(msg.sender) {
        if (_verifier == address(0) || _aavePool == address(0) || _connext == address(0)) {
            revert InvalidAddress();
        }

        verifier = _verifier;
        aavePool = _aavePool;
        connext = _connext;
    }

    // ============ External Functions ============

    /**
     * @notice Deploy a new mixer for a token/denomination pair
     * @param token The ERC20 token address
     * @param denomination The fixed deposit amount
     * @return mixer The address of the deployed mixer
     */
    function deployMixer(
        address token,
        uint256 denomination
    ) external onlyOwner returns (address mixer) {
        if (mixers[token][denomination] != address(0)) {
            revert MixerAlreadyExists();
        }

        address aToken = aTokens[token];
        if (aToken == address(0)) {
            revert ATokenNotSet();
        }

        mixer = address(new PrivateCrypMix(
            verifier,
            aavePool,
            connext,
            denomination,
            token,
            aToken
        ));

        mixers[token][denomination] = mixer;
        allMixers.push(mixer);
        tokenDenominations[token].push(denomination);

        emit MixerDeployed(mixer, token, denomination);
    }

    /**
     * @notice Set the aToken for a given underlying token
     * @param token The underlying token address
     * @param aToken The corresponding aToken address
     */
    function setAToken(address token, address aToken) external onlyOwner {
        if (token == address(0) || aToken == address(0)) {
            revert InvalidAddress();
        }
        aTokens[token] = aToken;
        emit ATokenSet(token, aToken);
    }

    /**
     * @notice Update the verifier address
     * @param newVerifier New verifier contract address
     */
    function setVerifier(address newVerifier) external onlyOwner {
        if (newVerifier == address(0)) revert InvalidAddress();
        verifier = newVerifier;
        emit VerifierUpdated(newVerifier);
    }

    /**
     * @notice Update the Aave pool address
     * @param newAavePool New Aave pool contract address
     */
    function setAavePool(address newAavePool) external onlyOwner {
        if (newAavePool == address(0)) revert InvalidAddress();
        aavePool = newAavePool;
        emit AavePoolUpdated(newAavePool);
    }

    /**
     * @notice Update the Connext address
     * @param newConnext New Connext contract address
     */
    function setConnext(address newConnext) external onlyOwner {
        if (newConnext == address(0)) revert InvalidAddress();
        connext = newConnext;
        emit ConnextUpdated(newConnext);
    }

    // ============ View Functions ============

    /**
     * @notice Get mixer address for a token/denomination pair
     * @param token The token address
     * @param denomination The denomination
     * @return The mixer address
     */
    function getMixer(address token, uint256 denomination) external view returns (address) {
        return mixers[token][denomination];
    }

    /**
     * @notice Get all denominations for a token
     * @param token The token address
     * @return Array of denominations
     */
    function getDenominations(address token) external view returns (uint256[] memory) {
        return tokenDenominations[token];
    }

    /**
     * @notice Get total number of deployed mixers
     * @return Count of all mixers
     */
    function getMixerCount() external view returns (uint256) {
        return allMixers.length;
    }

    /**
     * @notice Get all mixer addresses
     * @return Array of mixer addresses
     */
    function getAllMixers() external view returns (address[] memory) {
        return allMixers;
    }
}
