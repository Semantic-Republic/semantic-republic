// SPDX-License-Identifier: Apache-2.0
pragma circom 2.1.5;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/escalarmulfix.circom";
include "@zk-kit/binary-merkle-root.circom/src/binary-merkle-root.circom";
include "./maci_common.circom";

// Processes one encrypted MACI message slot against the current state root.
// Valid messages update the targeted voter's state leaf; invalid, stale-key,
// out-of-range, or malformed messages safely no-op without reverting.
template MaciProcessSingleMessage(STATE_MAX_DEPTH, MSG_MAX_DEPTH) {
    signal input pollId;
    signal input messageRoot;
    signal input totalSignups;
    signal input coordPrivKeyBits[253];

    signal input msgIdx;
    signal input isActive;
    signal input encMessage[10];
    signal input encPubKey[2];
    signal input msgDepth;
    signal input msgProofIndex;
    signal input msgSiblings[MSG_MAX_DEPTH];

    signal input currentStateRoot;
    signal input leafStateIndex;
    signal input leafPubKeyX;
    signal input leafPubKeyY;
    signal input leafVoteOption;
    signal input leafVoteWeight;
    signal input leafNonce;
    signal input stateDepth;
    signal input stateProofIndex;
    signal input stateSiblings[STATE_MAX_DEPTH];

    signal output nextStateRoot;

    // 1. Verify message inclusion in on-chain messageRoot when active.
    component msgLeaf = MaciMessageLeaf();
    msgLeaf.messageIndex <== msgIdx;
    msgLeaf.encPubKeyX <== encPubKey[0];
    msgLeaf.encPubKeyY <== encPubKey[1];
    for (var w = 0; w < 10; w++) {
        msgLeaf.encMessage[w] <== encMessage[w];
    }

    signal msgDepthOk <== LessEqThan(8)([msgDepth, MSG_MAX_DEPTH]);
    msgDepthOk === 1;

    component msgProof = BinaryMerkleRoot(MSG_MAX_DEPTH);
    msgProof.leaf <== msgLeaf.leaf;
    msgProof.depth <== msgDepth;
    msgProof.index <== msgProofIndex;
    for (var d = 0; d < MSG_MAX_DEPTH; d++) {
        msgProof.siblings[d] <== msgSiblings[d];
    }
    isActive * (msgProof.out - messageRoot) === 0;

    // 2. Decrypt 10-word ciphertext via BabyJubjub ECDH + Poseidon keystream.
    component decryptor = MaciPoseidonDecrypt();
    for (var b = 0; b < 253; b++) {
        decryptor.coordPrivKeyBits[b] <== coordPrivKeyBits[b];
    }
    decryptor.encPubKeyX <== encPubKey[0];
    decryptor.encPubKeyY <== encPubKey[1];
    for (var w = 0; w < 10; w++) {
        decryptor.encMessage[w] <== encMessage[w];
    }

    // 3. Unpack word 0: stateIndex (64) | voteOption (16) | voteWeight (64) | nonce (64).
    component metaBits = Num2Bits_strict();
    metaBits.in <== decryptor.plain[0];

    component stateIdxNum = Bits2Num(64);
    for (var k = 0; k < 64; k++) {
        stateIdxNum.in[k] <== metaBits.out[k];
    }
    component voteOptNum = Bits2Num(16);
    for (var k = 0; k < 16; k++) {
        voteOptNum.in[k] <== metaBits.out[64 + k];
    }
    component voteWgtNum = Bits2Num(64);
    for (var k = 0; k < 64; k++) {
        voteWgtNum.in[k] <== metaBits.out[80 + k];
    }
    component nonceNum = Bits2Num(64);
    for (var k = 0; k < 64; k++) {
        nonceNum.in[k] <== metaBits.out[144 + k];
    }

    var upperSum = 0;
    for (var k = 208; k < 254; k++) {
        upperSum += metaBits.out[k];
    }
    signal metaUpperClean <== IsZero()(upperSum);

    signal cmdStateIndex <== stateIdxNum.out;
    signal cmdVoteOption <== voteOptNum.out;
    signal cmdVoteWeight <== voteWgtNum.out;
    signal cmdNonce <== nonceNum.out;
    signal cmdNewPubKeyX <== decryptor.plain[1];
    signal cmdNewPubKeyY <== decryptor.plain[2];
    signal cmdPollFieldId <== decryptor.plain[3];
    signal cmdSalt <== decryptor.plain[4];
    signal sigR8x <== decryptor.plain[5];
    signal sigR8y <== decryptor.plain[6];
    signal sigS <== decryptor.plain[7];

    // 4. Enforce genuine voter state lookup whenever message targets a registered voter (anti-censorship).
    signal idxGe1 <== GreaterEqThan(64)([cmdStateIndex, 1]);
    signal idxLeSignups <== LessEqThan(64)([cmdStateIndex, totalSignups]);
    signal idxInRange <== idxGe1 * idxLeSignups;
    signal mustLookup <== isActive * idxInRange;

    mustLookup * (cmdStateIndex - leafStateIndex) === 0;

    component oldLeaf = MaciStateLeaf();
    oldLeaf.stateIndex <== leafStateIndex;
    oldLeaf.pubKeyX <== leafPubKeyX;
    oldLeaf.pubKeyY <== leafPubKeyY;
    oldLeaf.voteOption <== leafVoteOption;
    oldLeaf.voteWeight <== leafVoteWeight;
    oldLeaf.nonce <== leafNonce;

    signal stateDepthOk <== LessEqThan(8)([stateDepth, STATE_MAX_DEPTH]);
    stateDepthOk === 1;

    component oldStateProof = BinaryMerkleRoot(STATE_MAX_DEPTH);
    oldStateProof.leaf <== oldLeaf.leaf;
    oldStateProof.depth <== stateDepth;
    oldStateProof.index <== stateProofIndex;
    for (var d = 0; d < STATE_MAX_DEPTH; d++) {
        oldStateProof.siblings[d] <== stateSiblings[d];
    }
    mustLookup * (oldStateProof.out - currentStateRoot) === 0;

    // 5. Non-reverting command & EdDSA-Poseidon signature validation.
    component cmdHash = MaciCommandHash();
    cmdHash.stateIndex <== cmdStateIndex;
    cmdHash.newPubKeyX <== cmdNewPubKeyX;
    cmdHash.newPubKeyY <== cmdNewPubKeyY;
    cmdHash.voteOption <== cmdVoteOption;
    cmdHash.voteWeight <== cmdVoteWeight;
    cmdHash.nonce <== cmdNonce;
    cmdHash.pollFieldId <== cmdPollFieldId;
    cmdHash.salt <== cmdSalt;

    component sigCheck = EdDSAPoseidonCheck();
    sigCheck.Ax <== leafPubKeyX;
    sigCheck.Ay <== leafPubKeyY;
    sigCheck.R8x <== sigR8x;
    sigCheck.R8y <== sigR8y;
    sigCheck.S <== sigS;
    sigCheck.M <== cmdHash.digest;

    signal pollMatch <== IsEqual()([cmdPollFieldId, pollId]);
    signal nonceMatch <== IsEqual()([cmdNonce, leafNonce + 1]);
    signal weightDiff <== cmdVoteWeight * (1 - cmdVoteWeight);
    signal weightValid <== IsZero()(weightDiff);
    signal optionValid <== LessEqThan(16)([cmdVoteOption, 2]);
    signal newPkValid <== BabyJubValidPubKey()(cmdNewPubKeyX, cmdNewPubKeyY);

    signal vA <== mustLookup * decryptor.encPubValid;
    signal vB <== metaUpperClean * pollMatch;
    signal vC <== nonceMatch * weightValid;
    signal vD <== optionValid * newPkValid;
    signal vAB <== vA * vB;
    signal vCD <== vC * vD;
    signal vABCD <== vAB * vCD;
    signal cmdValid <== vABCD * sigCheck.valid;

    // 6. Conditionally update state tree root (no-op on invalid/stale/coerced message).
    component newLeaf = MaciStateLeaf();
    newLeaf.stateIndex <== leafStateIndex;
    newLeaf.pubKeyX <== cmdNewPubKeyX;
    newLeaf.pubKeyY <== cmdNewPubKeyY;
    newLeaf.voteOption <== cmdVoteOption;
    newLeaf.voteWeight <== cmdVoteWeight;
    newLeaf.nonce <== cmdNonce;

    component newStateProof = BinaryMerkleRoot(STATE_MAX_DEPTH);
    newStateProof.leaf <== newLeaf.leaf;
    newStateProof.depth <== stateDepth;
    newStateProof.index <== stateProofIndex;
    for (var d = 0; d < STATE_MAX_DEPTH; d++) {
        newStateProof.siblings[d] <== stateSiblings[d];
    }

    nextStateRoot <== currentStateRoot + cmdValid * (newStateProof.out - currentStateRoot);
}

// Receipt-free Token-MACI batch message processor.
// Public inputs match IMaciVerifier.ProcessMessagesSignals and Groth16MaciVerifier.verifyProcessMessages.
template MaciProcessMessages(STATE_MAX_DEPTH, MSG_MAX_DEPTH, BATCH_SIZE) {
    // Public signals (8) in exact Groth16MaciVerifier order.
    signal input pollId;
    signal input coordinatorPubKeyHash;
    signal input messageRoot;
    signal input prevStateRoot;
    signal input newStateRoot;
    signal input batchStartIndex;
    signal input batchEndIndex;
    signal input totalSignups;

    // Private coordinator BabyJubjub secret scalar.
    signal input coordinatorPrivKey;

    // Private encrypted messages for slots [0..BATCH_SIZE-1] in chronological order (batchStartIndex + slot).
    signal input encMessages[BATCH_SIZE][10];
    signal input encPubKeys[BATCH_SIZE][2];
    signal input msgDepths[BATCH_SIZE];
    signal input msgProofIndices[BATCH_SIZE];
    signal input msgSiblings[BATCH_SIZE][MSG_MAX_DEPTH];

    // Private voter state leaves and LeanIMT proofs for each reverse-order step [0..BATCH_SIZE-1].
    signal input leafStateIndex[BATCH_SIZE];
    signal input leafPubKeyX[BATCH_SIZE];
    signal input leafPubKeyY[BATCH_SIZE];
    signal input leafVoteOption[BATCH_SIZE];
    signal input leafVoteWeight[BATCH_SIZE];
    signal input leafNonce[BATCH_SIZE];
    signal input stateDepths[BATCH_SIZE];
    signal input stateProofIndices[BATCH_SIZE];
    signal input stateSiblings[BATCH_SIZE][STATE_MAX_DEPTH];

    var BASE8[2] = [
        5299619240641551281634865583518297030282874472190772894086521144482721001553,
        16950150798460657717958625567821834550301663161624707787222815936182638968203
    ];

    // 1. Bind coordinator private key to public coordinatorPubKeyHash.
    component coordBits = Num2Bits(253);
    coordBits.in <== coordinatorPrivKey;

    component coordPub = EscalarMulFix(253, BASE8);
    for (var b = 0; b < 253; b++) {
        coordPub.e[b] <== coordBits.out[b];
    }
    signal derivedCoordHash <== Poseidon(2)([coordPub.out[0], coordPub.out[1]]);
    derivedCoordHash === coordinatorPubKeyHash;

    // 2. Validate batch range: 1 <= batchEndIndex - batchStartIndex <= BATCH_SIZE.
    signal batchLen <== batchEndIndex - batchStartIndex;
    signal rangeGt <== LessThan(32)([batchStartIndex, batchEndIndex]);
    rangeGt === 1;
    signal rangeLe <== LessEqThan(32)([batchLen, BATCH_SIZE]);
    rangeLe === 1;

    // 3. Process messages in reverse order: step = 0 processes slot = BATCH_SIZE - 1 down to slot = 0.
    signal stateRoots[BATCH_SIZE + 1];
    stateRoots[0] <== prevStateRoot;

    signal slotActive[BATCH_SIZE];
    component processors[BATCH_SIZE];

    for (var step = 0; step < BATCH_SIZE; step++) {
        var slot = BATCH_SIZE - 1 - step;
        slotActive[step] <== LessThan(32)([slot, batchLen]);

        processors[step] = MaciProcessSingleMessage(STATE_MAX_DEPTH, MSG_MAX_DEPTH);
        processors[step].pollId <== pollId;
        processors[step].messageRoot <== messageRoot;
        processors[step].totalSignups <== totalSignups;
        for (var b = 0; b < 253; b++) {
            processors[step].coordPrivKeyBits[b] <== coordBits.out[b];
        }
        processors[step].msgIdx <== batchStartIndex + slot;
        processors[step].isActive <== slotActive[step];
        for (var w = 0; w < 10; w++) {
            processors[step].encMessage[w] <== encMessages[slot][w];
        }
        processors[step].encPubKey[0] <== encPubKeys[slot][0];
        processors[step].encPubKey[1] <== encPubKeys[slot][1];
        processors[step].msgDepth <== msgDepths[slot];
        processors[step].msgProofIndex <== msgProofIndices[slot];
        for (var d = 0; d < MSG_MAX_DEPTH; d++) {
            processors[step].msgSiblings[d] <== msgSiblings[slot][d];
        }

        processors[step].currentStateRoot <== stateRoots[step];
        processors[step].leafStateIndex <== leafStateIndex[step];
        processors[step].leafPubKeyX <== leafPubKeyX[step];
        processors[step].leafPubKeyY <== leafPubKeyY[step];
        processors[step].leafVoteOption <== leafVoteOption[step];
        processors[step].leafVoteWeight <== leafVoteWeight[step];
        processors[step].leafNonce <== leafNonce[step];
        processors[step].stateDepth <== stateDepths[step];
        processors[step].stateProofIndex <== stateProofIndices[step];
        for (var d = 0; d < STATE_MAX_DEPTH; d++) {
            processors[step].stateSiblings[d] <== stateSiblings[step][d];
        }

        stateRoots[step + 1] <== processors[step].nextStateRoot;
    }

    stateRoots[BATCH_SIZE] === newStateRoot;
}

component main {
    public [
        pollId,
        coordinatorPubKeyHash,
        messageRoot,
        prevStateRoot,
        newStateRoot,
        batchStartIndex,
        batchEndIndex,
        totalSignups
    ]
} = MaciProcessMessages(4, 4, 4);
