pragma circom 2.1.6;

include "node_modules/circomlib/circuits/poseidon.circom";
include "node_modules/circomlib/circuits/bitify.circom";
include "node_modules/circomlib/circuits/comparators.circom";

/**
 * MerkleTreeChecker - Verifies a Merkle proof
 * @param levels - The depth of the Merkle tree
 */
template MerkleTreeChecker(levels) {
    signal input leaf;
    signal input root;
    signal input pathElements[levels];
    signal input pathIndices[levels];

    signal output computedRoot;

    component hashers[levels];
    signal hashes[levels + 1];
    hashes[0] <== leaf;

    for (var i = 0; i < levels; i++) {
        hashers[i] = Poseidon(2);

        // pathIndices[i] determines if the current hash goes left (0) or right (1)
        var isRight = pathIndices[i];

        // If isRight == 0: left = hashes[i], right = pathElements[i]
        // If isRight == 1: left = pathElements[i], right = hashes[i]
        hashers[i].inputs[0] <== hashes[i] + isRight * (pathElements[i] - hashes[i]);
        hashers[i].inputs[1] <== pathElements[i] + isRight * (hashes[i] - pathElements[i]);

        hashes[i + 1] <== hashers[i].out;
    }

    computedRoot <== hashes[levels];

    // Assert that the computed root matches the expected root
    root === computedRoot;
}

/**
 * CommitmentHasher - Computes the commitment from nullifier and secret
 * commitment = Poseidon(nullifier, secret)
 * nullifierHash = Poseidon(nullifier)
 */
template CommitmentHasher() {
    signal input nullifier;
    signal input secret;

    signal output commitment;
    signal output nullifierHash;

    component commitmentHasher = Poseidon(2);
    commitmentHasher.inputs[0] <== nullifier;
    commitmentHasher.inputs[1] <== secret;
    commitment <== commitmentHasher.out;

    component nullifierHasher = Poseidon(1);
    nullifierHasher.inputs[0] <== nullifier;
    nullifierHash <== nullifierHasher.out;
}

/**
 * Withdraw - Main circuit for privacy-preserving withdrawal proof
 *
 * Public inputs:
 * - root: Merkle root of the commitment tree
 * - nullifierHash: Hash of the nullifier to prevent double-spending
 * - recipient: Address receiving the withdrawal
 * - relayer: Address of the relayer (can be 0)
 * - fee: Relayer fee amount
 *
 * Private inputs:
 * - nullifier: Random value known only to the depositor
 * - secret: Random value known only to the depositor
 * - pathElements: Merkle proof path elements
 * - pathIndices: Merkle proof path indices (left/right)
 */
template Withdraw(levels) {
    // Public inputs
    signal input root;
    signal input nullifierHash;
    signal input recipient;
    signal input relayer;
    signal input fee;

    // Private inputs
    signal input nullifier;
    signal input secret;
    signal input pathElements[levels];
    signal input pathIndices[levels];

    // Compute commitment and nullifier hash
    component hasher = CommitmentHasher();
    hasher.nullifier <== nullifier;
    hasher.secret <== secret;

    // Verify nullifier hash matches
    hasher.nullifierHash === nullifierHash;

    // Verify Merkle proof
    component tree = MerkleTreeChecker(levels);
    tree.leaf <== hasher.commitment;
    tree.root <== root;
    for (var i = 0; i < levels; i++) {
        tree.pathElements[i] <== pathElements[i];
        tree.pathIndices[i] <== pathIndices[i];
    }

    // Add constraints to ensure recipient, relayer, and fee are used
    // (prevents them from being optimized away)
    signal recipientSquare;
    recipientSquare <== recipient * recipient;

    signal relayerSquare;
    relayerSquare <== relayer * relayer;

    signal feeSquare;
    feeSquare <== fee * fee;
}

// Instantiate the circuit with 20 levels (supports ~1 million deposits)
component main {public [root, nullifierHash, recipient, relayer, fee]} = Withdraw(20);
