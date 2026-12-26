pragma circom 2.1.5;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/babyjub.circom";
include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/eddsaposeidon.circom";
include "@zk-kit/binary-merkle-root.circom/src/binary-merkle-root.circom";

// Heartbeat Circuit (spec §6.2, §7.2; Appendix F-R §F-R.11).
// Proves, without revealing which enrolled Freeholder is refreshing:
//  1. Possession of identitySecret behind a leaf in Enrolled[districtId] (Semaphore v4 LeanIMT, depth <= 20).
//  2. Two distinct active Death Oracles (leaves in oracleKeysRoot, LeanIMT depth <= 10) signed
//     no-match attestations over Poseidon(ORACLE_NOMATCH_DOMAIN, revTag, revRoot, epoch),
//     where revTag = Poseidon(identitySecret, REV_DOMAIN).
//  3. Correct deterministic epoch-scoped nullifier = Poseidon(HB_NULLIFIER_DOMAIN, identitySecret, districtId, epoch),
//     with nullifier != 0.
//  4. Possession of a fresh unlinkable active secret (newIdentitySecret != identitySecret)
//     deriving newCommitment for Active[districtId][epoch] (Semaphore v4 derivation).
template Heartbeat(ENROLLED_MAX_DEPTH, ORACLE_MAX_DEPTH) {
    // Public signals matching IHeartbeatVerifier.HeartbeatSignals in order.
    signal input districtId;
    signal input enrolledRoot;
    signal input revRoot;
    signal input oracleKeysRoot;
    signal input epoch;
    signal input nullifier;
    signal input newCommitment;

    // Private: enrolled citizen identity and Merkle proof in Enrolled[districtId].
    signal input identitySecret;
    signal input enrolledDepth;
    signal input enrolledIndex;
    signal input enrolledSiblings[ENROLLED_MAX_DEPTH];

    // Private: fresh active-epoch identity secret.
    signal input newIdentitySecret;

    // Private: two distinct Death Oracle keys, memberships in oracleKeysRoot, and EdDSA-Poseidon signatures.
    signal input oracle1Ax;
    signal input oracle1Ay;
    signal input oracle1Depth;
    signal input oracle1Index;
    signal input oracle1Siblings[ORACLE_MAX_DEPTH];
    signal input oracle1R8x;
    signal input oracle1R8y;
    signal input oracle1S;

    signal input oracle2Ax;
    signal input oracle2Ay;
    signal input oracle2Depth;
    signal input oracle2Index;
    signal input oracle2Siblings[ORACLE_MAX_DEPTH];
    signal input oracle2R8x;
    signal input oracle2R8y;
    signal input oracle2S;

    // Domain separation constants (ASCII big-endian field elements).
    var REV_DOMAIN = 126934225937782; // "sr-rev"
    var HB_NULLIFIER_DOMAIN = 495836817506; // "sr-hb"
    var ORACLE_NOMATCH_DOMAIN = 39284240101195654548494736573484691121000; // "sr-oracle-nomatch"
    var l = 2736030358979909402780800718157159386076813972158567259200215660948447373041;

    // 1. Enrolled identity possession & membership in Enrolled[districtId].
    signal secretOk <== LessThan(251)([identitySecret, l]);
    secretOk === 1;
    signal (ax, ay) <== BabyPbk()(identitySecret);
    signal enrolledLeaf <== Poseidon(2)([ax, ay]);
    signal computedEnrolledRoot <== BinaryMerkleRoot(ENROLLED_MAX_DEPTH)(
        enrolledLeaf, enrolledDepth, enrolledIndex, enrolledSiblings
    );
    computedEnrolledRoot === enrolledRoot;

    // 2. Revocation tag derivation and 2-of-N distinct Death Oracle no-match attestations.
    signal revTag <== Poseidon(2)([identitySecret, REV_DOMAIN]);
    signal noMatchMsg <== Poseidon(4)([ORACLE_NOMATCH_DOMAIN, revTag, revRoot, epoch]);

    signal oracleLeaf1 <== Poseidon(2)([oracle1Ax, oracle1Ay]);
    signal oracleRoot1 <== BinaryMerkleRoot(ORACLE_MAX_DEPTH)(
        oracleLeaf1, oracle1Depth, oracle1Index, oracle1Siblings
    );
    oracleRoot1 === oracleKeysRoot;
    EdDSAPoseidonVerifier()(1, oracle1Ax, oracle1Ay, oracle1S, oracle1R8x, oracle1R8y, noMatchMsg);

    signal oracleLeaf2 <== Poseidon(2)([oracle2Ax, oracle2Ay]);
    signal oracleRoot2 <== BinaryMerkleRoot(ORACLE_MAX_DEPTH)(
        oracleLeaf2, oracle2Depth, oracle2Index, oracle2Siblings
    );
    oracleRoot2 === oracleKeysRoot;
    EdDSAPoseidonVerifier()(1, oracle2Ax, oracle2Ay, oracle2S, oracle2R8x, oracle2R8y, noMatchMsg);

    // Enforce distinct oracles (2-of-N threshold, Invariant 11).
    signal sameOracle <== IsEqual()([oracleLeaf1, oracleLeaf2]);
    sameOracle === 0;

    // 3. Epoch-scoped heartbeat nullifier (non-zero).
    signal computedNullifier <== Poseidon(4)([HB_NULLIFIER_DOMAIN, identitySecret, districtId, epoch]);
    computedNullifier === nullifier;
    signal nullifierInv <-- nullifier != 0 ? 1 / nullifier : 0;
    nullifier * nullifierInv === 1;

    // 4. Fresh unlinkable active-epoch commitment (Semaphore v4 derivation).
    signal newSecretOk <== LessThan(251)([newIdentitySecret, l]);
    newSecretOk === 1;
    signal sameSecret <== IsEqual()([identitySecret, newIdentitySecret]);
    sameSecret === 0;
    signal (newAx, newAy) <== BabyPbk()(newIdentitySecret);
    signal computedNewCommitment <== Poseidon(2)([newAx, newAy]);
    computedNewCommitment === newCommitment;
}

component main {public [districtId, enrolledRoot, revRoot, oracleKeysRoot, epoch, nullifier, newCommitment]} = Heartbeat(20, 10);
