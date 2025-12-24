// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/PrivateCrypMix.sol";
import "../src/PrivateCrypMixFactory.sol";
import "../src/Groth16Verifier.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

// Mock ERC20 token for testing
contract MockERC20 is ERC20 {
    constructor() ERC20("Mock USDC", "mUSDC") {
        _mint(msg.sender, 1000000 * 10**6);
    }

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

// Mock aToken for testing
contract MockAToken is ERC20 {
    address public immutable UNDERLYING_ASSET_ADDRESS;

    constructor(address underlying) ERC20("Aave Mock USDC", "amUSDC") {
        UNDERLYING_ASSET_ADDRESS = underlying;
    }

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function burn(address from, uint256 amount) external {
        _burn(from, amount);
    }
}

// Mock Aave Pool for testing
contract MockAavePool {
    MockAToken public aToken;
    MockERC20 public underlying;

    struct ReserveData {
        uint256 configuration;
        uint128 liquidityIndex;
        uint128 currentLiquidityRate;
        uint128 variableBorrowIndex;
        uint128 currentVariableBorrowRate;
        uint128 currentStableBorrowRate;
        uint40 lastUpdateTimestamp;
        uint16 id;
        address aTokenAddress;
        address stableDebtTokenAddress;
        address variableDebtTokenAddress;
        address interestRateStrategyAddress;
        uint128 accruedToTreasury;
        uint128 unbacked;
        uint128 isolationModeTotalDebt;
    }

    constructor(address _underlying, address _aToken) {
        underlying = MockERC20(_underlying);
        aToken = MockAToken(_aToken);
    }

    function supply(
        address asset,
        uint256 amount,
        address onBehalfOf,
        uint16 /* referralCode */
    ) external {
        require(asset == address(underlying), "Invalid asset");
        underlying.transferFrom(msg.sender, address(this), amount);
        aToken.mint(onBehalfOf, amount);
    }

    function withdraw(
        address asset,
        uint256 amount,
        address to
    ) external returns (uint256) {
        require(asset == address(underlying), "Invalid asset");
        aToken.burn(msg.sender, amount);
        underlying.transfer(to, amount);
        return amount;
    }

    function getReserveData(address /* asset */) external view returns (ReserveData memory) {
        return ReserveData({
            configuration: 0,
            liquidityIndex: 1e27,
            currentLiquidityRate: 5e25, // 5% APY
            variableBorrowIndex: 1e27,
            currentVariableBorrowRate: 8e25,
            currentStableBorrowRate: 10e25,
            lastUpdateTimestamp: uint40(block.timestamp),
            id: 1,
            aTokenAddress: address(aToken),
            stableDebtTokenAddress: address(0),
            variableDebtTokenAddress: address(0),
            interestRateStrategyAddress: address(0),
            accruedToTreasury: 0,
            unbacked: 0,
            isolationModeTotalDebt: 0
        });
    }
}

// Mock Connext for testing
contract MockConnext {
    uint32 public constant domain = 1886350457; // Polygon

    event XCalled(
        uint32 destination,
        address to,
        address asset,
        uint256 amount
    );

    function xcall(
        uint32 destination,
        address to,
        address asset,
        address /* delegate */,
        uint256 amount,
        uint256 /* slippage */,
        bytes calldata /* callData */
    ) external payable returns (bytes32) {
        IERC20(asset).transferFrom(msg.sender, address(this), amount);
        emit XCalled(destination, to, asset, amount);
        return keccak256(abi.encodePacked(destination, to, amount, block.timestamp));
    }
}

// Mock verifier that accepts all proofs for testing
contract MockVerifier {
    function verifyProof(
        uint256[8] calldata /* proof */,
        uint256[] calldata /* publicInputs */
    ) external pure returns (bool) {
        return true;
    }
}

contract PrivateCrypMixTest is Test {
    PrivateCrypMix public mixer;
    PrivateCrypMixFactory public factory;
    MockERC20 public token;
    MockAToken public aToken;
    MockAavePool public aavePool;
    MockConnext public connext;
    MockVerifier public verifier;

    address public alice = address(0x1);
    address public bob = address(0x2);
    address public relayer = address(0x3);

    uint256 public constant DENOMINATION = 100 * 1e6; // 100 USDC

    function setUp() public {
        // Deploy mock contracts
        token = new MockERC20();
        aToken = new MockAToken(address(token));
        aavePool = new MockAavePool(address(token), address(aToken));
        connext = new MockConnext();
        verifier = new MockVerifier();

        // Fund the mock Aave pool
        token.mint(address(aavePool), 1000000 * 1e6);

        // Deploy factory
        factory = new PrivateCrypMixFactory(
            address(verifier),
            address(aavePool),
            address(connext)
        );

        // Set aToken
        factory.setAToken(address(token), address(aToken));

        // Deploy mixer
        address mixerAddr = factory.deployMixer(address(token), DENOMINATION);
        mixer = PrivateCrypMix(mixerAddr);

        // Fund test accounts
        token.mint(alice, 10000 * 1e6);
        token.mint(bob, 10000 * 1e6);
    }

    function testDeposit() public {
        bytes32 commitment = keccak256(abi.encodePacked("test_nullifier", "test_secret"));

        vm.startPrank(alice);
        token.approve(address(mixer), DENOMINATION);
        mixer.deposit(commitment);
        vm.stopPrank();

        assertEq(mixer.depositCount(), 1);
        assertEq(mixer.totalDeposited(), DENOMINATION);
        assertGt(mixer.getCommitmentTimestamp(commitment), 0);
    }

    function testMultipleDeposits() public {
        vm.startPrank(alice);
        token.approve(address(mixer), DENOMINATION * 3);

        bytes32 commitment1 = keccak256(abi.encodePacked("nullifier1", "secret1"));
        bytes32 commitment2 = keccak256(abi.encodePacked("nullifier2", "secret2"));
        bytes32 commitment3 = keccak256(abi.encodePacked("nullifier3", "secret3"));

        mixer.deposit(commitment1);
        mixer.deposit(commitment2);
        mixer.deposit(commitment3);
        vm.stopPrank();

        assertEq(mixer.depositCount(), 3);
        assertEq(mixer.totalDeposited(), DENOMINATION * 3);
    }

    function testCannotDepositDuplicateCommitment() public {
        bytes32 commitment = keccak256(abi.encodePacked("test_nullifier", "test_secret"));

        vm.startPrank(alice);
        token.approve(address(mixer), DENOMINATION * 2);
        mixer.deposit(commitment);

        vm.expectRevert(PrivateCrypMix.CommitmentAlreadyExists.selector);
        mixer.deposit(commitment);
        vm.stopPrank();
    }

    function testWithdraw() public {
        // First deposit
        bytes32 commitment = keccak256(abi.encodePacked("test_nullifier", "test_secret"));

        vm.startPrank(alice);
        token.approve(address(mixer), DENOMINATION);
        mixer.deposit(commitment);
        vm.stopPrank();

        // Wait for anonymity period
        vm.warp(block.timestamp + 2 days);

        // Prepare withdrawal proof (mock)
        uint256[8] memory proof;
        bytes32 root = mixer.getLastRoot();
        bytes32 nullifierHash = keccak256(abi.encodePacked("test_nullifier"));

        // Withdraw to bob
        uint256 bobBalanceBefore = token.balanceOf(bob);
        mixer.withdraw(proof, root, nullifierHash, bob, address(0), 0);
        uint256 bobBalanceAfter = token.balanceOf(bob);

        assertGt(bobBalanceAfter, bobBalanceBefore);
        assertEq(mixer.depositCount(), 0);
    }

    function testCannotDoubleSpend() public {
        bytes32 commitment = keccak256(abi.encodePacked("test_nullifier", "test_secret"));

        vm.startPrank(alice);
        token.approve(address(mixer), DENOMINATION);
        mixer.deposit(commitment);
        vm.stopPrank();

        vm.warp(block.timestamp + 2 days);

        uint256[8] memory proof;
        bytes32 root = mixer.getLastRoot();
        bytes32 nullifierHash = keccak256(abi.encodePacked("test_nullifier"));

        // First withdrawal succeeds
        mixer.withdraw(proof, root, nullifierHash, bob, address(0), 0);

        // Second withdrawal with same nullifier fails
        vm.expectRevert(PrivateCrypMix.NullifierAlreadySpent.selector);
        mixer.withdraw(proof, root, nullifierHash, bob, address(0), 0);
    }

    function testWithdrawWithRelayerFee() public {
        bytes32 commitment = keccak256(abi.encodePacked("test_nullifier", "test_secret"));

        vm.startPrank(alice);
        token.approve(address(mixer), DENOMINATION);
        mixer.deposit(commitment);
        vm.stopPrank();

        vm.warp(block.timestamp + 2 days);

        uint256[8] memory proof;
        bytes32 root = mixer.getLastRoot();
        bytes32 nullifierHash = keccak256(abi.encodePacked("test_nullifier"));

        uint256 relayerFee = 1 * 1e6; // 1 USDC fee

        uint256 bobBalanceBefore = token.balanceOf(bob);
        uint256 relayerBalanceBefore = token.balanceOf(relayer);

        mixer.withdraw(proof, root, nullifierHash, bob, relayer, relayerFee);

        uint256 bobBalanceAfter = token.balanceOf(bob);
        uint256 relayerBalanceAfter = token.balanceOf(relayer);

        assertEq(relayerBalanceAfter - relayerBalanceBefore, relayerFee);
        assertGt(bobBalanceAfter, bobBalanceBefore);
    }

    function testCrossChainWithdrawal() public {
        bytes32 commitment = keccak256(abi.encodePacked("test_nullifier", "test_secret"));

        vm.startPrank(alice);
        token.approve(address(mixer), DENOMINATION);
        mixer.deposit(commitment);
        vm.stopPrank();

        vm.warp(block.timestamp + 2 days);

        uint256[8] memory proof;
        bytes32 root = mixer.getLastRoot();
        bytes32 nullifierHash = keccak256(abi.encodePacked("test_nullifier"));

        uint32 ethDomain = 6648936; // Ethereum mainnet

        // Cross-chain withdrawal
        mixer.withdrawCrossChain{value: 0.01 ether}(
            proof,
            root,
            nullifierHash,
            bob,
            address(0),
            0,
            ethDomain
        );

        assertEq(mixer.depositCount(), 0);
    }

    function testEstimateYield() public {
        uint256 oneYear = 365 days;
        uint256 estimatedYield = mixer.estimateYield(oneYear);

        // With 5% APY, yield should be approximately 5% of denomination
        // 100 USDC * 5% = 5 USDC = 5 * 1e6
        assertGt(estimatedYield, 4 * 1e6);
        assertLt(estimatedYield, 6 * 1e6);
    }

    function testFactoryDeployment() public {
        assertEq(factory.getMixerCount(), 1);
        assertEq(factory.getMixer(address(token), DENOMINATION), address(mixer));

        // Deploy another mixer with different denomination
        uint256 newDenom = 1000 * 1e6;
        address newMixer = factory.deployMixer(address(token), newDenom);

        assertEq(factory.getMixerCount(), 2);
        assertEq(factory.getMixer(address(token), newDenom), newMixer);
    }

    function testCannotDeployDuplicateMixer() public {
        vm.expectRevert(PrivateCrypMixFactory.MixerAlreadyExists.selector);
        factory.deployMixer(address(token), DENOMINATION);
    }

    function testMerkleTreeRoot() public {
        bytes32 commitment1 = keccak256(abi.encodePacked("nullifier1", "secret1"));
        bytes32 commitment2 = keccak256(abi.encodePacked("nullifier2", "secret2"));

        bytes32 rootBefore = mixer.getLastRoot();

        vm.startPrank(alice);
        token.approve(address(mixer), DENOMINATION * 2);
        mixer.deposit(commitment1);
        bytes32 rootAfter1 = mixer.getLastRoot();
        mixer.deposit(commitment2);
        bytes32 rootAfter2 = mixer.getLastRoot();
        vm.stopPrank();

        // Each deposit should produce a different root
        assertTrue(rootBefore != rootAfter1);
        assertTrue(rootAfter1 != rootAfter2);

        // All roots should be known
        assertTrue(mixer.isKnownRoot(rootAfter1));
        assertTrue(mixer.isKnownRoot(rootAfter2));
    }

    function testAnonymityPeriodCheck() public {
        bytes32 commitment = keccak256(abi.encodePacked("test_nullifier", "test_secret"));

        assertFalse(mixer.isAnonymityPeriodPassed(commitment));

        vm.startPrank(alice);
        token.approve(address(mixer), DENOMINATION);
        mixer.deposit(commitment);
        vm.stopPrank();

        assertFalse(mixer.isAnonymityPeriodPassed(commitment));

        // Fast forward past anonymity period
        vm.warp(block.timestamp + 2 days);
        assertTrue(mixer.isAnonymityPeriodPassed(commitment));
    }

    function testGetStats() public {
        bytes32 commitment = keccak256(abi.encodePacked("test_nullifier", "test_secret"));

        vm.startPrank(alice);
        token.approve(address(mixer), DENOMINATION);
        mixer.deposit(commitment);
        vm.stopPrank();

        (uint256 count, uint256 total, bytes32 root) = mixer.getStats();

        assertEq(count, 1);
        assertEq(total, DENOMINATION);
        assertGt(uint256(root), 0);
    }
}
