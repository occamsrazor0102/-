// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title IConnext
 * @notice Interface for Connext cross-chain transfers
 */
interface IConnext {
    /**
     * @notice Initiates a cross-chain transfer
     * @param destination The domain ID of the destination chain
     * @param to The address receiving funds on the destination
     * @param asset The address of the asset to transfer
     * @param delegate The address that can revert or forceLocal on destination
     * @param amount The amount to transfer
     * @param slippage Maximum acceptable slippage in BPS (e.g., 30 = 0.3%)
     * @param callData Data to execute on the destination (empty for simple transfers)
     * @return The transfer ID
     */
    function xcall(
        uint32 destination,
        address to,
        address asset,
        address delegate,
        uint256 amount,
        uint256 slippage,
        bytes calldata callData
    ) external payable returns (bytes32);

    /**
     * @notice Initiates a cross-chain transfer with relayer fee
     * @param destination The domain ID of the destination chain
     * @param to The address receiving funds on the destination
     * @param asset The address of the asset to transfer
     * @param delegate The address that can revert or forceLocal on destination
     * @param amount The amount to transfer
     * @param slippage Maximum acceptable slippage in BPS
     * @param callData Data to execute on the destination
     * @param relayerFee Fee paid to relayers for destination execution
     * @return The transfer ID
     */
    function xcall(
        uint32 destination,
        address to,
        address asset,
        address delegate,
        uint256 amount,
        uint256 slippage,
        bytes calldata callData,
        uint256 relayerFee
    ) external payable returns (bytes32);

    /**
     * @notice Returns the domain ID for the current chain
     */
    function domain() external view returns (uint32);
}

/**
 * @title ConnextDomains
 * @notice Library containing Connext domain IDs for supported chains
 */
library ConnextDomains {
    uint32 constant POLYGON = 1886350457;
    uint32 constant ETHEREUM = 6648936;
    uint32 constant ARBITRUM = 1634886255;
    uint32 constant OPTIMISM = 1869640809;
    uint32 constant BSC = 6450786;
    uint32 constant GNOSIS = 6778479;
}
