pragma circom 2.1.5;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/babyjub.circom";
include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/eddsaposeidon.circom";
include "@zk-kit/binary-merkle-root.circom/src/binary-merkle-root.circom";

// Enrollment Circuit (spec §7.1).
// Proves, without revealing which Attester signed or any personal data:
//  1. an active accredited Attester key (leaf in the on-chain Attester-key tree) signed the credential
//     M = Poseidon(dun, districtId, epochMonth, identityCommitment);
//  2. the prover holds the identity secret behind identityCommitment (Semaphore v4 derivation),
//     so a stolen credential cannot be enrolled to burn someone else's DUN.
// The key leaf commits to the hybrid key: Poseidon(Ax, Ay, pqKeyHash). The ML-DSA half of the Attester
// signature is checked off-chain by the custodian/relayer and in the PQ twin (ADR-003).
template Enrollment(MAX_DEPTH) {
    // public
    signal input attesterRoot;
    signal input districtId;
    signal input dun;
    signal input identityCommitment;
    signal input epochMonth;

    // private: attester key and signature
    signal input attesterAx;
    signal input attesterAy;
    signal input pqKeyHash;
    signal input sigR8x;
    signal input sigR8y;
    signal input sigS;
    // private: attester key membership
    signal input keyDepth;
    signal input keyIndex;
    signal input keySiblings[MAX_DEPTH];
    // private: citizen identity
    signal input identitySecret;

    // 1a. key membership
    signal leaf <== Poseidon(3)([attesterAx, attesterAy, pqKeyHash]);
    signal root <== BinaryMerkleRoot(MAX_DEPTH)(leaf, keyDepth, keyIndex, keySiblings);
    root === attesterRoot;

    // 1b. attester signature over the credential
    signal m <== Poseidon(4)([dun, districtId, epochMonth, identityCommitment]);
    EdDSAPoseidonVerifier()(1, attesterAx, attesterAy, sigS, sigR8x, sigR8y, m);

    // 2. identity possession (same derivation as Semaphore v4)
    var l = 2736030358979909402780800718157159386076813972158567259200215660948447373041;
    signal secretOk <== LessThan(251)([identitySecret, l]);
    secretOk === 1;
    signal (ax, ay) <== BabyPbk()(identitySecret);
    signal c <== Poseidon(2)([ax, ay]);
    c === identityCommitment;

    // DUN must be non-zero
    signal dunInv <-- dun != 0 ? 1 / dun : 0;
    dun * dunInv === 1;
}

component main {public [attesterRoot, districtId, dun, identityCommitment, epochMonth]} = Enrollment(10);
