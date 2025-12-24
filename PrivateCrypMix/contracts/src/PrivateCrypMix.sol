// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../lib/MerkleTreeWithHistory.sol";
import "../interfaces/IVerifier.sol";
import "../interfaces/IAave.sol";
import "../interfaces/IConnext.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title PrivateCrypMix
 * @notice Cross-chain privacy-preserving crypto mixer with yield generation
 * @dev Combines Tornado-style privacy with Aave yield and Connext cross-chain transfers
 */
contract PrivateCrypMix is MerkleTreeWithHistory, ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    // ============ Constants ============
    uint256 public constant MERKLE_TREE_HEIGHT = 20;
    uint256 public constant MIN_ANONYMITY_PERIOD = 1 days;
    uint256 public constant MAX_SLIPPAGE_BPS = 300; // 3% max slippage for cross-chain

    // ============ Immutables ============
    IVerifier public immutable verifier;
    IAavePool public immutable aavePool;
    IConnext public immutable connext;
    uint256 public immutable denomination;
    IERC20 public immutable token;
    IAToken public immutable aToken;

    // ============ State ============

    /// @notice Mapping of commitment hashes to deposit timestamps
    mapping(bytes32 => uint256) public commitments;

    /// @notice Mapping of nullifier hashes to spent status
    mapping(bytes32 => bool) public nullifierHashes;

    /// @notice Total deposited amount (for yield calculation)
    uint256 public totalDeposited;

    /// @notice Number of deposits (for statistics)
    uint256 public depositCount;

    // ============ Events ============

    event Deposit(
        bytes32 indexed commitment,
        uint32 leafIndex,
        uint256 timestamp,
        uint256 denomination
    );

    event Withdrawal(
        address indexed recipient,
        bytes32 nullifierHash,
        address indexed relayer,
        uint256 amount,
        uint256 yield,
        uint32 destinationDomain
    );

    event YieldClaimed(
        uint256 totalYield,
        uint256 timestamp
    );

    // ============ Errors ============

    error InvalidDenomination();
    error CommitmentAlreadyExists();
    error InvalidMerkleRoot();
    error NullifierAlreadySpent();
    error AnonymityPeriodNotPassed();
    error InvalidWithdrawalProof();
    error InvalidRecipient();
    error CrossChainTransferFailed();
    error InsufficientRelayerFee();

    // ============ Constructor ============

    /**
     * @notice Initialize the mixer
     * @param _verifier Address of the zkSNARK verifier contract
     * @param _aavePool Address of Aave V3 Pool
     * @param _connext Address of Connext bridge
     * @param _denomination Fixed deposit amount
     * @param _token Address of the ERC20 token to mix
     * @param _aToken Address of the corresponding aToken
     */
    constructor(
        address _verifier,
        address _aavePool,
        address _connext,
        uint256 _denomination,
        address _token,
        address _aToken
    ) MerkleTreeWithHistory(uint32(MERKLE_TREE_HEIGHT)) Ownable(msg.sender) {
        if (_denomination == 0) revert InvalidDenomination();

        verifier = IVerifier(_verifier);
        aavePool = IAavePool(_aavePool);
        connext = IConnext(_connext);
        denomination = _denomination;
        token = IERC20(_token);
        aToken = IAToken(_aToken);
    }

    // ============ External Functions ============

    /**
     * @notice Deposit tokens into the mixer
     * @param commitment The Pedersen hash of (nullifier, secret)
     * @dev User must approve this contract to spend their tokens first
     */
    function deposit(bytes32 commitment) external nonReentrant {
        if (commitments[commitment] != 0) revert CommitmentAlreadyExists();

        // Transfer tokens from user
        token.safeTransferFrom(msg.sender, address(this), denomination);

        // Approve and supply to Aave for yield generation
        token.approve(address(aavePool), denomination);
        aavePool.supply(address(token), denomination, address(this), 0);

        // Insert commitment into Merkle tree
        uint32 leafIndex = _insert(commitment);

        // Record commitment timestamp for anonymity period
        commitments[commitment] = block.timestamp;
        totalDeposited += denomination;
        depositCount++;

        emit Deposit(commitment, leafIndex, block.timestamp, denomination);
    }

    /**
     * @notice Withdraw tokens from the mixer to the same chain
     * @param proof zkSNARK proof
     * @param root Merkle root to verify against
     * @param nullifierHash Hash of the nullifier to prevent double-spending
     * @param recipient Address to receive funds
     * @param relayer Address of the relayer (or zero)
     * @param fee Relayer fee
     */
    function withdraw(
        uint256[8] calldata proof,
        bytes32 root,
        bytes32 nullifierHash,
        address recipient,
        address relayer,
        uint256 fee
    ) external nonReentrant {
        _processWithdrawal(proof, root, nullifierHash, recipient, relayer, fee, 0);
    }

    /**
     * @notice Withdraw tokens from the mixer to another chain via Connext
     * @param proof zkSNARK proof
     * @param root Merkle root to verify against
     * @param nullifierHash Hash of the nullifier to prevent double-spending
     * @param recipient Address to receive funds on destination chain
     * @param relayer Address of the relayer (or zero)
     * @param fee Relayer fee
     * @param destinationDomain Connext domain ID of the destination chain
     */
    function withdrawCrossChain(
        uint256[8] calldata proof,
        bytes32 root,
        bytes32 nullifierHash,
        address recipient,
        address relayer,
        uint256 fee,
        uint32 destinationDomain
    ) external payable nonReentrant {
        if (destinationDomain == 0) revert InvalidRecipient();
        _processWithdrawal(proof, root, nullifierHash, recipient, relayer, fee, destinationDomain);
    }

    // ============ View Functions ============

    /**
     * @notice Get the current yield rate from Aave
     * @return The current liquidity rate (in ray units - 1e27)
     */
    function getCurrentYieldRate() external view returns (uint128) {
        IAavePool.ReserveData memory data = aavePool.getReserveData(address(token));
        return data.currentLiquidityRate;
    }

    /**
     * @notice Estimate yield for a deposit over a given period
     * @param period Duration in seconds
     * @return Estimated yield amount
     */
    function estimateYield(uint256 period) external view returns (uint256) {
        IAavePool.ReserveData memory data = aavePool.getReserveData(address(token));
        uint256 rate = data.currentLiquidityRate;

        // APY calculation: yield = principal * rate * time / (365 days * 1e27)
        return (denomination * rate * period) / (365 days * 1e27);
    }

    /**
     * @notice Get total accrued yield across all deposits
     * @return Total yield available in the contract
     */
    function getTotalAccruedYield() external view returns (uint256) {
        uint256 aTokenBalance = aToken.balanceOf(address(this));
        if (aTokenBalance > totalDeposited) {
            return aTokenBalance - totalDeposited;
        }
        return 0;
    }

    /**
     * @notice Check if a commitment exists
     * @param commitment The commitment to check
     * @return Timestamp of the deposit (0 if not exists)
     */
    function getCommitmentTimestamp(bytes32 commitment) external view returns (uint256) {
        return commitments[commitment];
    }

    /**
     * @notice Check if the anonymity period has passed for a commitment
     * @param commitment The commitment to check
     * @return True if the anonymity period has passed
     */
    function isAnonymityPeriodPassed(bytes32 commitment) external view returns (bool) {
        uint256 depositTime = commitments[commitment];
        if (depositTime == 0) return false;
        return block.timestamp >= depositTime + MIN_ANONYMITY_PERIOD;
    }

    /**
     * @notice Get mixer statistics
     * @return _depositCount Total number of deposits
     * @return _totalDeposited Total value deposited
     * @return _currentRoot Current Merkle root
     */
    function getStats() external view returns (
        uint256 _depositCount,
        uint256 _totalDeposited,
        bytes32 _currentRoot
    ) {
        return (depositCount, totalDeposited, getLastRoot());
    }

    // ============ Internal Functions ============

    /**
     * @notice Process a withdrawal (same-chain or cross-chain)
     */
    function _processWithdrawal(
        uint256[8] calldata proof,
        bytes32 root,
        bytes32 nullifierHash,
        address recipient,
        address relayer,
        uint256 fee,
        uint32 destinationDomain
    ) internal {
        // Validate inputs
        if (recipient == address(0)) revert InvalidRecipient();
        if (!isKnownRoot(root)) revert InvalidMerkleRoot();
        if (nullifierHashes[nullifierHash]) revert NullifierAlreadySpent();

        // Verify the zkSNARK proof
        uint256[] memory publicInputs = new uint256[](3);
        publicInputs[0] = uint256(root);
        publicInputs[1] = uint256(nullifierHash);
        publicInputs[2] = uint256(uint160(recipient));

        if (!verifier.verifyProof(proof, publicInputs)) {
            revert InvalidWithdrawalProof();
        }

        // Mark nullifier as spent
        nullifierHashes[nullifierHash] = true;

        // Calculate yield share for this withdrawal
        uint256 totalATokens = aToken.balanceOf(address(this));
        uint256 yieldShare = 0;

        if (totalATokens > totalDeposited && depositCount > 0) {
            uint256 totalYield = totalATokens - totalDeposited;
            yieldShare = totalYield / depositCount;
        }

        // Withdraw from Aave
        uint256 withdrawAmount = denomination + yieldShare;
        aavePool.withdraw(address(token), withdrawAmount, address(this));

        // Update accounting
        totalDeposited -= denomination;
        depositCount--;

        // Calculate amounts after relayer fee
        uint256 recipientAmount = withdrawAmount - fee;

        if (destinationDomain == 0) {
            // Same-chain withdrawal
            token.safeTransfer(recipient, recipientAmount);

            if (fee > 0 && relayer != address(0)) {
                token.safeTransfer(relayer, fee);
            }
        } else {
            // Cross-chain withdrawal via Connext
            _executeCrossChainTransfer(
                recipient,
                recipientAmount,
                destinationDomain,
                relayer,
                fee
            );
        }

        emit Withdrawal(
            recipient,
            nullifierHash,
            relayer,
            recipientAmount,
            yieldShare,
            destinationDomain
        );
    }

    /**
     * @notice Execute cross-chain transfer via Connext
     */
    function _executeCrossChainTransfer(
        address recipient,
        uint256 amount,
        uint32 destinationDomain,
        address relayer,
        uint256 fee
    ) internal {
        // Approve Connext to spend tokens
        token.approve(address(connext), amount);

        // Calculate relayer fee for cross-chain (paid in native token)
        uint256 relayerFee = msg.value;

        // Execute cross-chain transfer
        bytes32 transferId = connext.xcall{value: relayerFee}(
            destinationDomain,
            recipient,
            address(token),
            msg.sender, // delegate who can intervene
            amount,
            MAX_SLIPPAGE_BPS,
            bytes("") // no calldata for simple transfer
        );

        // Pay relayer fee if applicable
        if (fee > 0 && relayer != address(0)) {
            token.safeTransfer(relayer, fee);
        }
    }

    // ============ Admin Functions ============

    /**
     * @notice Emergency function to rescue stuck tokens (only non-user funds)
     * @param tokenAddress Address of token to rescue
     * @param amount Amount to rescue
     * @dev Only rescues excess tokens beyond user deposits
     */
    function rescueTokens(address tokenAddress, uint256 amount) external onlyOwner {
        if (tokenAddress == address(aToken)) {
            uint256 excess = aToken.balanceOf(address(this)) - totalDeposited;
            require(amount <= excess, "Cannot rescue user funds");
        }
        IERC20(tokenAddress).safeTransfer(owner(), amount);
    }
}
