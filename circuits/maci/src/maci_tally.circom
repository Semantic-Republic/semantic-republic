// SPDX-License-Identifier: Apache-2.0
pragma circom 2.1.5;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
include "./maci_common.circom";

// Computes one voter's state leaf and validated ballot contributions.
template MaciTallyLeaf() {
    signal input index;
    signal input totalSignups;
    signal input pubKeyX;
    signal input pubKeyY;
    signal input voteOption;
    signal input voteWeight;
    signal input nonce;

    signal output leaf;
    signal output cFor;
    signal output cAgainst;
    signal output cAbstain;
    signal output voted;

    signal isActive <== LessThan(16)([index, totalSignups]);

    component leafHasher = MaciStateLeaf();
    leafHasher.stateIndex <== index + 1;
    leafHasher.pubKeyX <== pubKeyX;
    leafHasher.pubKeyY <== pubKeyY;
    leafHasher.voteOption <== voteOption;
    leafHasher.voteWeight <== voteWeight;
    leafHasher.nonce <== nonce;
    leaf <== leafHasher.leaf;

    // Enforce binary voteWeight (0 or 1) for active voters.
    voted <== isActive * voteWeight;
    voted * (1 - voteWeight) === 0;

    signal optAgainst <== IsEqual()([voteOption, 0]);
    signal optFor <== IsEqual()([voteOption, 1]);
    signal optAbstain <== IsEqual()([voteOption, 2]);

    cAgainst <== voted * optAgainst;
    cFor <== voted * optFor;
    cAbstain <== voted * optAbstain;

    // Every counted ballot must select a valid option in {0, 1, 2}.
    cAgainst + cFor + cAbstain === voted;
}

// Computes one bottom-up LeanIMT level over 2*PAIRS input nodes.
template MaciLeanImtLevel(PAIRS) {
    signal input inCount;
    signal input inNodes[2 * PAIRS];
    signal output outCount;
    signal output outNodes[PAIRS];

    component countBits = Num2Bits(16);
    countBits.in <== inCount + 1;
    component nextCountNum = Bits2Num(15);
    for (var b = 0; b < 15; b++) {
        nextCountNum.in[b] <== countBits.out[b + 1];
    }
    outCount <== nextCountNum.out;

    signal hasRight[PAIRS];
    signal pairHash[PAIRS];
    for (var j = 0; j < PAIRS; j++) {
        hasRight[j] <== LessThan(16)([2 * j + 1, inCount]);
        pairHash[j] <== Poseidon(2)([inNodes[2 * j], inNodes[2 * j + 1]]);
        outNodes[j] <== inNodes[2 * j] + hasRight[j] * (pairHash[j] - inNodes[2 * j]);
    }
}

// Receipt-free Token-MACI final tally verifier.
// Public inputs match IMaciVerifier.TallySignals and Groth16MaciVerifier.verifyTally.
template MaciTally(STATE_MAX_DEPTH) {
    var MAX_VOTERS = 1 << STATE_MAX_DEPTH;

    // Public signals (9) in exact Groth16MaciVerifier order.
    signal input pollId;
    signal input coordinatorPubKeyHash;
    signal input messageRoot;
    signal input finalStateRoot;
    signal input forVotes;
    signal input againstVotes;
    signal input abstainVotes;
    signal input totalBallots;
    signal input tallyCommitment;

    // Private inputs: signup count, final voter state leaves, and commitment salt.
    signal input totalSignups;
    signal input pubKeyX[MAX_VOTERS];
    signal input pubKeyY[MAX_VOTERS];
    signal input voteOption[MAX_VOTERS];
    signal input voteWeight[MAX_VOTERS];
    signal input nonce[MAX_VOTERS];
    signal input tallySalt;

    // 1 <= totalSignups <= MAX_VOTERS
    signal signupsGe1 <== GreaterEqThan(16)([totalSignups, 1]);
    signupsGe1 === 1;
    signal signupsLeMax <== LessEqThan(16)([totalSignups, MAX_VOTERS]);
    signupsLeMax === 1;

    // 1. Compute all state leaves and tally votes for active signups [0..totalSignups-1].
    component tallyLeaves[MAX_VOTERS];
    signal leaves[MAX_VOTERS];

    var sumFor = 0;
    var sumAgainst = 0;
    var sumAbstain = 0;
    var sumBallots = 0;

    for (var i = 0; i < MAX_VOTERS; i++) {
        tallyLeaves[i] = MaciTallyLeaf();
        tallyLeaves[i].index <== i;
        tallyLeaves[i].totalSignups <== totalSignups;
        tallyLeaves[i].pubKeyX <== pubKeyX[i];
        tallyLeaves[i].pubKeyY <== pubKeyY[i];
        tallyLeaves[i].voteOption <== voteOption[i];
        tallyLeaves[i].voteWeight <== voteWeight[i];
        tallyLeaves[i].nonce <== nonce[i];

        leaves[i] <== tallyLeaves[i].leaf;
        sumFor += tallyLeaves[i].cFor;
        sumAgainst += tallyLeaves[i].cAgainst;
        sumAbstain += tallyLeaves[i].cAbstain;
        sumBallots += tallyLeaves[i].voted;
    }

    // 2. Enforce exact tally totals and conservation invariants.
    sumFor === forVotes;
    sumAgainst === againstVotes;
    sumAbstain === abstainVotes;
    sumBallots === totalBallots;
    forVotes + againstVotes + abstainVotes === totalBallots;

    signal ballotsLeSignups <== LessEqThan(16)([totalBallots, totalSignups]);
    ballotsLeSignups === 1;

    // 3. Reconstruct exact bottom-up LeanIMT root over totalSignups leaves.
    signal levelNodes[STATE_MAX_DEPTH + 1][MAX_VOTERS];
    signal levelCounts[STATE_MAX_DEPTH + 1];
    levelCounts[0] <== totalSignups;
    for (var i = 0; i < MAX_VOTERS; i++) {
        levelNodes[0][i] <== leaves[i];
    }

    component levels[STATE_MAX_DEPTH];
    for (var l = 0; l < STATE_MAX_DEPTH; l++) {
        var pairs = MAX_VOTERS >> (l + 1);
        levels[l] = MaciLeanImtLevel(pairs);
        levels[l].inCount <== levelCounts[l];
        for (var j = 0; j < 2 * pairs; j++) {
            levels[l].inNodes[j] <== levelNodes[l][j];
        }
        levelCounts[l + 1] <== levels[l].outCount;
        for (var j = 0; j < pairs; j++) {
            levelNodes[l + 1][j] <== levels[l].outNodes[j];
        }
        for (var j = pairs; j < MAX_VOTERS; j++) {
            levelNodes[l + 1][j] <== 0;
        }
    }

    levelNodes[STATE_MAX_DEPTH][0] === finalStateRoot;

    // 4. Bind tallyCommitment == Poseidon(for, against, abstain, total, Poseidon(pollId, coordHash, msgRoot, finalStateRoot, salt)) >> 8.
    signal metaCommit <== Poseidon(5)([pollId, coordinatorPubKeyHash, messageRoot, finalStateRoot, tallySalt]);
    signal rawCommit <== Poseidon(5)([forVotes, againstVotes, abstainVotes, totalBallots, metaCommit]);

    component commitBits = Num2Bits(254);
    commitBits.in <== rawCommit;
    component shiftedCommit = Bits2Num(246);
    for (var b = 0; b < 246; b++) {
        shiftedCommit.in[b] <== commitBits.out[b + 8];
    }
    shiftedCommit.out === tallyCommitment;
}

component main {
    public [
        pollId,
        coordinatorPubKeyHash,
        messageRoot,
        finalStateRoot,
        forVotes,
        againstVotes,
        abstainVotes,
        totalBallots,
        tallyCommitment
    ]
} = MaciTally(4);
