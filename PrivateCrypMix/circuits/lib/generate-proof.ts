import { buildPoseidon } from 'circomlibjs';
import { groth16 } from 'snarkjs';
import * as crypto from 'crypto';
import * as path from 'path';

// Field size for BN128 curve
const FIELD_SIZE = BigInt('21888242871839275222246405745257275088548364400416034343698204186575808495617');

/**
 * Generate a random field element
 */
export function randomFieldElement(): bigint {
    const bytes = crypto.randomBytes(32);
    const num = BigInt('0x' + bytes.toString('hex'));
    return num % FIELD_SIZE;
}

/**
 * Poseidon hash interface
 */
interface Poseidon {
    (inputs: bigint[]): bigint;
    F: any;
}

let poseidonInstance: Poseidon | null = null;

/**
 * Get or initialize Poseidon hasher
 */
async function getPoseidon(): Promise<Poseidon> {
    if (!poseidonInstance) {
        const poseidon = await buildPoseidon();
        poseidonInstance = ((inputs: bigint[]) => {
            const hash = poseidon(inputs);
            return poseidon.F.toObject(hash);
        }) as Poseidon;
        poseidonInstance.F = poseidon.F;
    }
    return poseidonInstance;
}

/**
 * Deposit data structure
 */
export interface Deposit {
    nullifier: bigint;
    secret: bigint;
    commitment: bigint;
    nullifierHash: bigint;
}

/**
 * Create a new deposit with random nullifier and secret
 */
export async function createDeposit(): Promise<Deposit> {
    const poseidon = await getPoseidon();

    const nullifier = randomFieldElement();
    const secret = randomFieldElement();

    const commitment = poseidon([nullifier, secret]);
    const nullifierHash = poseidon([nullifier]);

    return {
        nullifier,
        secret,
        commitment,
        nullifierHash
    };
}

/**
 * Generate commitment from nullifier and secret
 */
export async function generateCommitment(nullifier: bigint, secret: bigint): Promise<bigint> {
    const poseidon = await getPoseidon();
    return poseidon([nullifier, secret]);
}

/**
 * Generate nullifier hash
 */
export async function generateNullifierHash(nullifier: bigint): Promise<bigint> {
    const poseidon = await getPoseidon();
    return poseidon([nullifier]);
}

/**
 * Merkle tree interface
 */
export interface MerkleTree {
    root: bigint;
    elements: bigint[];
    zeros: bigint[];
    levels: number;
}

/**
 * Create a Merkle tree with the given elements
 */
export async function createMerkleTree(levels: number, elements: bigint[] = []): Promise<MerkleTree> {
    const poseidon = await getPoseidon();

    // Initialize zeros
    const zeros: bigint[] = [BigInt('21663839004416932945382355908790599225266501822907911457504978515578255421292')];
    for (let i = 1; i <= levels; i++) {
        zeros[i] = poseidon([zeros[i - 1], zeros[i - 1]]);
    }

    // Pad elements to power of 2
    const paddedElements = [...elements];
    const size = 2 ** levels;
    while (paddedElements.length < size) {
        paddedElements.push(zeros[0]);
    }

    // Build tree layer by layer
    let layer = paddedElements;
    for (let l = 0; l < levels; l++) {
        const nextLayer: bigint[] = [];
        for (let i = 0; i < layer.length; i += 2) {
            nextLayer.push(poseidon([layer[i], layer[i + 1]]));
        }
        layer = nextLayer;
    }

    return {
        root: layer[0],
        elements: paddedElements,
        zeros,
        levels
    };
}

/**
 * Get Merkle proof for an element at the given index
 */
export async function getMerkleProof(
    tree: MerkleTree,
    index: number
): Promise<{ pathElements: bigint[]; pathIndices: number[] }> {
    const poseidon = await getPoseidon();

    const pathElements: bigint[] = [];
    const pathIndices: number[] = [];

    let currentIndex = index;
    let layer = tree.elements;

    for (let l = 0; l < tree.levels; l++) {
        const isRight = currentIndex % 2;
        const siblingIndex = isRight ? currentIndex - 1 : currentIndex + 1;

        pathIndices.push(isRight);
        pathElements.push(layer[siblingIndex] ?? tree.zeros[l]);

        // Move to next layer
        const nextLayer: bigint[] = [];
        for (let i = 0; i < layer.length; i += 2) {
            nextLayer.push(poseidon([layer[i], layer[i + 1]]));
        }
        layer = nextLayer;
        currentIndex = Math.floor(currentIndex / 2);
    }

    return { pathElements, pathIndices };
}

/**
 * Withdrawal proof inputs
 */
export interface WithdrawInputs {
    root: string;
    nullifierHash: string;
    recipient: string;
    relayer: string;
    fee: string;
    nullifier: string;
    secret: string;
    pathElements: string[];
    pathIndices: number[];
}

/**
 * Generate a withdrawal proof
 */
export async function generateWithdrawProof(
    deposit: Deposit,
    tree: MerkleTree,
    leafIndex: number,
    recipient: string,
    relayer: string = '0x0000000000000000000000000000000000000000',
    fee: bigint = BigInt(0),
    wasmPath: string = path.join(__dirname, '../build/withdraw_js/withdraw.wasm'),
    zkeyPath: string = path.join(__dirname, '../build/withdraw_final.zkey')
): Promise<{ proof: any; publicSignals: string[] }> {
    const { pathElements, pathIndices } = await getMerkleProof(tree, leafIndex);

    const inputs: WithdrawInputs = {
        root: tree.root.toString(),
        nullifierHash: deposit.nullifierHash.toString(),
        recipient: BigInt(recipient).toString(),
        relayer: BigInt(relayer).toString(),
        fee: fee.toString(),
        nullifier: deposit.nullifier.toString(),
        secret: deposit.secret.toString(),
        pathElements: pathElements.map(e => e.toString()),
        pathIndices
    };

    const { proof, publicSignals } = await groth16.fullProve(inputs, wasmPath, zkeyPath);

    return { proof, publicSignals };
}

/**
 * Verify a withdrawal proof
 */
export async function verifyWithdrawProof(
    proof: any,
    publicSignals: string[],
    vkeyPath: string = path.join(__dirname, '../build/verification_key.json')
): Promise<boolean> {
    const vkey = require(vkeyPath);
    return await groth16.verify(vkey, publicSignals, proof);
}

/**
 * Format proof for Solidity
 */
export function formatProofForSolidity(proof: any): {
    a: [string, string];
    b: [[string, string], [string, string]];
    c: [string, string];
} {
    return {
        a: [proof.pi_a[0], proof.pi_a[1]],
        b: [
            [proof.pi_b[0][1], proof.pi_b[0][0]],
            [proof.pi_b[1][1], proof.pi_b[1][0]]
        ],
        c: [proof.pi_c[0], proof.pi_c[1]]
    };
}

/**
 * Convert proof to flat array for contract call
 */
export function proofToFlatArray(proof: any): string[] {
    const formatted = formatProofForSolidity(proof);
    return [
        formatted.a[0],
        formatted.a[1],
        formatted.b[0][0],
        formatted.b[0][1],
        formatted.b[1][0],
        formatted.b[1][1],
        formatted.c[0],
        formatted.c[1]
    ];
}

/**
 * Encode deposit note as a string for user to save
 */
export function encodeDepositNote(deposit: Deposit): string {
    const data = {
        nullifier: deposit.nullifier.toString(16).padStart(64, '0'),
        secret: deposit.secret.toString(16).padStart(64, '0')
    };
    return Buffer.from(JSON.stringify(data)).toString('base64');
}

/**
 * Decode deposit note from string
 */
export async function decodeDepositNote(note: string): Promise<Deposit> {
    const data = JSON.parse(Buffer.from(note, 'base64').toString());
    const nullifier = BigInt('0x' + data.nullifier);
    const secret = BigInt('0x' + data.secret);

    const poseidon = await getPoseidon();
    const commitment = poseidon([nullifier, secret]);
    const nullifierHash = poseidon([nullifier]);

    return {
        nullifier,
        secret,
        commitment,
        nullifierHash
    };
}

export default {
    createDeposit,
    generateCommitment,
    generateNullifierHash,
    createMerkleTree,
    getMerkleProof,
    generateWithdrawProof,
    verifyWithdrawProof,
    formatProofForSolidity,
    proofToFlatArray,
    encodeDepositNote,
    decodeDepositNote,
    randomFieldElement
};
