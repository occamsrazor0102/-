// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title IVerifier
 * @notice Interface for zkSNARK proof verification
 */
interface IVerifier {
    /**
     * @notice Verifies a zkSNARK proof
     * @param proof The proof data (typically 8 elements for Groth16)
     * @param publicInputs The public inputs to the circuit
     * @return True if the proof is valid
     */
    function verifyProof(
        uint256[8] calldata proof,
        uint256[] calldata publicInputs
    ) external view returns (bool);
}
