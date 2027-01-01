// SPDX-License-Identifier: Apache-2.0
import { mulPointEscalar } from "@zk-kit/baby-jubjub";
import { derivePublicKey, deriveSecretScalar, signMessage } from "@zk-kit/eddsa-poseidon";
import { LeanIMT } from "@zk-kit/lean-imt";
import { poseidon2, poseidon4, poseidon5, poseidon7 } from "poseidon-lite";

export const SNARK_SCALAR_FIELD =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;
export const MACI_CIPHER_DOMAIN = 0x53524d41434901n;

export const VOTE_AGAINST = 0n;
export const VOTE_FOR = 1n;
export const VOTE_ABSTAIN = 2n;

export const STATE_MAX_DEPTH = 4;
export const MSG_MAX_DEPTH = 4;
export const BATCH_SIZE = 4;
export const MAX_VOTERS = 1 << STATE_MAX_DEPTH;

function modField(x) {
  const r = x % SNARK_SCALAR_FIELD;
  return r >= 0n ? r : r + SNARK_SCALAR_FIELD;
}

export function deterministicKeypair(seedHex) {
  const sk = Buffer.from(seedHex.padEnd(64, "0").slice(0, 64), "hex");
  const pk = derivePublicKey(sk);
  const scalar = BigInt(deriveSecretScalar(sk));
  return {
    privateKey: sk,
    secretScalar: scalar,
    publicKey: [BigInt(pk[0]), BigInt(pk[1])],
  };
}

export function ecdhSharedSecret(secretScalar, otherPubKey) {
  const pt = mulPointEscalar([otherPubKey[0], otherPubKey[1]], secretScalar);
  return BigInt(pt[0]);
}

export function hashStateLeaf({ stateIndex, pubKey, voteOption, voteWeight, nonce }) {
  const idNonce = poseidon2([stateIndex, nonce]);
  const keyHash = poseidon2([pubKey[0], pubKey[1]]);
  const voteHash = poseidon2([voteOption, voteWeight]);
  return poseidon2([poseidon2([idNonce, keyHash]), voteHash]);
}

export function hashMessageLeaf(messageIndex, encPubKey, encMessage) {
  const q03 = poseidon2([
    poseidon2([encMessage[0], encMessage[1]]),
    poseidon2([encMessage[2], encMessage[3]]),
  ]);
  const q47 = poseidon2([
    poseidon2([encMessage[4], encMessage[5]]),
    poseidon2([encMessage[6], encMessage[7]]),
  ]);
  const encHash = poseidon2([poseidon2([q03, q47]), poseidon2([encMessage[8], encMessage[9]])]);
  const pkHash = poseidon2([encPubKey[0], encPubKey[1]]);
  return poseidon2([poseidon2([messageIndex, pkHash]), encHash]);
}

export function hashCommand(cmd) {
  const part1 = poseidon4([cmd.stateIndex, cmd.newPubKey[0], cmd.newPubKey[1], cmd.voteOption]);
  return poseidon7([part1, cmd.voteWeight, cmd.nonce, cmd.pollFieldId, cmd.salt, 0n, 0n]);
}

export function signAndEncrypt(cmd, signerKeypair, coordinatorPubKey, ephKeypair) {
  const digest = hashCommand(cmd);
  const sig = signMessage(signerKeypair.privateKey, digest);

  const packedMeta =
    (cmd.stateIndex & ((1n << 64n) - 1n)) |
    ((cmd.voteOption & ((1n << 16n) - 1n)) << 64n) |
    ((cmd.voteWeight & ((1n << 64n) - 1n)) << 80n) |
    ((cmd.nonce & ((1n << 64n) - 1n)) << 144n);

  const plain = [
    packedMeta,
    cmd.newPubKey[0],
    cmd.newPubKey[1],
    cmd.pollFieldId,
    cmd.salt,
    BigInt(sig.R8[0]),
    BigInt(sig.R8[1]),
    BigInt(sig.S),
    0n,
    0n,
  ];

  const shared = ecdhSharedSecret(ephKeypair.secretScalar, coordinatorPubKey);
  const seed = poseidon4([MACI_CIPHER_DOMAIN, modField(shared), ephKeypair.publicKey[0], ephKeypair.publicKey[1]]);
  const encMessage = plain.map((w, i) => modField(w + poseidon2([seed, BigInt(i)])));

  return {
    encMessage,
    encPubKey: ephKeypair.publicKey,
    cmd,
  };
}

function padSiblings(siblings, maxDepth) {
  const out = siblings.map((s) => BigInt(s));
  while (out.length < maxDepth) out.push(0n);
  return out;
}

/**
 * Builds the full deterministic coercion-resistance scenario:
 *  - Voter A (stateIndex 1) signs up with Key A1.
 *  - Voter B (stateIndex 2) signs up with Key B1.
 *  - Msg 0: Voter A casts coerced AGAINST vote under Key A1 (nonce 1).
 *  - Msg 1: Voter A casts genuine FOR vote under Key A2 (nonce 2).
 *  - Msg 2: Voter A rotates Key A1 -> Key A2 under Key A1 (nonce 1).
 *  - Msg 3: Voter B casts FOR vote under Key B1 (nonce 1).
 *
 * Reverse-order processing (3 -> 2 -> 1 -> 0):
 *  - Msg 3 applies Voter B's FOR vote.
 *  - Msg 2 rotates Voter A's active key to Key A2 (nonce 1).
 *  - Msg 1 applies Voter A's genuine FOR vote under Key A2 (nonce 2).
 *  - Msg 0 fails signature & nonce against Key A2 and safely no-ops.
 * Final tally: 2 For, 0 Against, 0 Abstain, 2 totalBallots.
 */
export function buildCoercionResistanceScenario() {
  const pollIdBytes32 = "0x" + "11".repeat(32);
  const pollFieldId = BigInt(pollIdBytes32) >> 8n;

  const coord = deterministicKeypair("c001d1aa10000001");
  const coordPubKeyHash = poseidon2([coord.publicKey[0], coord.publicKey[1]]);

  const voterAKey1 = deterministicKeypair("a100000000000001");
  const voterAKey2 = deterministicKeypair("a200000000000002");
  const voterBKey1 = deterministicKeypair("b100000000000001");

  const eph0 = deterministicKeypair("e000000000000000");
  const eph1 = deterministicKeypair("e100000000000001");
  const eph2 = deterministicKeypair("e200000000000002");
  const eph3 = deterministicKeypair("e300000000000003");

  // Initial state leaves (signups)
  const states = [
    { stateIndex: 1n, pubKey: voterAKey1.publicKey, voteOption: 0n, voteWeight: 0n, nonce: 0n },
    { stateIndex: 2n, pubKey: voterBKey1.publicKey, voteOption: 0n, voteWeight: 0n, nonce: 0n },
  ];

  const stateTree = new LeanIMT((a, b) => poseidon2([a, b]));
  for (const s of states) {
    stateTree.insert(hashStateLeaf(s));
  }
  const prevStateRoot = stateTree.root;

  // Build encrypted messages in chronological submission order [0, 1, 2, 3]
  const msgs = [
    // Msg 0: Coerced vote AGAINST under Key A1 (will be overturned!)
    signAndEncrypt(
      {
        stateIndex: 1n,
        newPubKey: voterAKey1.publicKey,
        voteOption: VOTE_AGAINST,
        voteWeight: 1n,
        nonce: 1n,
        pollFieldId,
        salt: 10001n,
      },
      voterAKey1,
      coord.publicKey,
      eph0,
    ),
    // Msg 1: Genuine vote FOR under Key A2 (nonce 2, processed after Msg 2 in reverse order)
    signAndEncrypt(
      {
        stateIndex: 1n,
        newPubKey: voterAKey2.publicKey,
        voteOption: VOTE_FOR,
        voteWeight: 1n,
        nonce: 2n,
        pollFieldId,
        salt: 10002n,
      },
      voterAKey2,
      coord.publicKey,
      eph1,
    ),
    // Msg 2: Key-change Key A1 -> Key A2 (nonce 1, processed before Msg 1 & Msg 0 in reverse order)
    signAndEncrypt(
      {
        stateIndex: 1n,
        newPubKey: voterAKey2.publicKey,
        voteOption: 0n,
        voteWeight: 0n,
        nonce: 1n,
        pollFieldId,
        salt: 10003n,
      },
      voterAKey1,
      coord.publicKey,
      eph2,
    ),
    // Msg 3: Voter B votes FOR under Key B1 (nonce 1)
    signAndEncrypt(
      {
        stateIndex: 2n,
        newPubKey: voterBKey1.publicKey,
        voteOption: VOTE_FOR,
        voteWeight: 1n,
        nonce: 1n,
        pollFieldId,
        salt: 10004n,
      },
      voterBKey1,
      coord.publicKey,
      eph3,
    ),
  ];

  const msgTree = new LeanIMT((a, b) => poseidon2([a, b]));
  for (let i = 0; i < msgs.length; i++) {
    msgTree.insert(hashMessageLeaf(BigInt(i), msgs[i].encPubKey, msgs[i].encMessage));
  }
  const messageRoot = msgTree.root;

  const msgDepths = [];
  const msgProofIndices = [];
  const msgSiblings = [];
  for (let i = 0; i < BATCH_SIZE; i++) {
    const proof = msgTree.generateProof(i);
    msgDepths.push(BigInt(proof.siblings.length));
    msgProofIndices.push(BigInt(proof.index));
    msgSiblings.push(padSiblings(proof.siblings, MSG_MAX_DEPTH));
  }

  // Simulate reverse-order processing (slot 3 -> 2 -> 1 -> 0) and record state proofs
  const leafStateIndex = [];
  const leafPubKeyX = [];
  const leafPubKeyY = [];
  const leafVoteOption = [];
  const leafVoteWeight = [];
  const leafNonce = [];
  const stateDepths = [];
  const stateProofIndices = [];
  const stateSiblings = [];

  for (let step = 0; step < BATCH_SIZE; step++) {
    const slot = BATCH_SIZE - 1 - step;
    const cmd = msgs[slot].cmd;
    const treeIdx = Number(cmd.stateIndex - 1n);
    const cur = states[treeIdx];
    const proof = stateTree.generateProof(treeIdx);

    leafStateIndex.push(cur.stateIndex);
    leafPubKeyX.push(cur.pubKey[0]);
    leafPubKeyY.push(cur.pubKey[1]);
    leafVoteOption.push(cur.voteOption);
    leafVoteWeight.push(cur.voteWeight);
    leafNonce.push(cur.nonce);
    stateDepths.push(BigInt(proof.siblings.length));
    stateProofIndices.push(BigInt(proof.index));
    stateSiblings.push(padSiblings(proof.siblings, STATE_MAX_DEPTH));

    // Check validity (mirrors circuit)
    const validNonce = cmd.nonce === cur.nonce + 1n;
    const expectedSigner = slot === 1 ? voterAKey2 : slot === 3 ? voterBKey1 : voterAKey1;
    const validKey = expectedSigner.publicKey[0] === cur.pubKey[0] && expectedSigner.publicKey[1] === cur.pubKey[1];

    if (validNonce && validKey) {
      states[treeIdx] = {
        stateIndex: cur.stateIndex,
        pubKey: cmd.newPubKey,
        voteOption: cmd.voteOption,
        voteWeight: cmd.voteWeight,
        nonce: cmd.nonce,
      };
      stateTree.update(treeIdx, hashStateLeaf(states[treeIdx]));
    }
  }

  const finalStateRoot = stateTree.root;

  const processInput = {
    pollId: pollFieldId.toString(),
    coordinatorPubKeyHash: coordPubKeyHash.toString(),
    messageRoot: messageRoot.toString(),
    prevStateRoot: prevStateRoot.toString(),
    newStateRoot: finalStateRoot.toString(),
    batchStartIndex: "0",
    batchEndIndex: String(msgs.length),
    totalSignups: String(states.length),
    coordinatorPrivKey: coord.secretScalar.toString(),
    encMessages: msgs.map((m) => m.encMessage.map((w) => w.toString())),
    encPubKeys: msgs.map((m) => [m.encPubKey[0].toString(), m.encPubKey[1].toString()]),
    msgDepths: msgDepths.map((x) => x.toString()),
    msgProofIndices: msgProofIndices.map((x) => x.toString()),
    msgSiblings: msgSiblings.map((s) => s.map((x) => x.toString())),
    leafStateIndex: leafStateIndex.map((x) => x.toString()),
    leafPubKeyX: leafPubKeyX.map((x) => x.toString()),
    leafPubKeyY: leafPubKeyY.map((x) => x.toString()),
    leafVoteOption: leafVoteOption.map((x) => x.toString()),
    leafVoteWeight: leafVoteWeight.map((x) => x.toString()),
    leafNonce: leafNonce.map((x) => x.toString()),
    stateDepths: stateDepths.map((x) => x.toString()),
    stateProofIndices: stateProofIndices.map((x) => x.toString()),
    stateSiblings: stateSiblings.map((s) => s.map((x) => x.toString())),
  };

  // Build tally inputs
  const forVotes = 2n;
  const againstVotes = 0n;
  const abstainVotes = 0n;
  const totalBallots = 2n;
  const tallySalt = 999888777666n;
  const metaCommit = poseidon5([pollFieldId, coordPubKeyHash, messageRoot, finalStateRoot, tallySalt]);
  const rawCommit = poseidon5([forVotes, againstVotes, abstainVotes, totalBallots, metaCommit]);
  const tallyCommitmentField = rawCommit >> 8n;
  const tallyCommitmentBytes32 = "0x" + rawCommit.toString(16).padStart(64, "0");

  const pubKeyX = [];
  const pubKeyY = [];
  const voteOption = [];
  const voteWeight = [];
  const nonce = [];
  for (let i = 0; i < MAX_VOTERS; i++) {
    if (i < states.length) {
      pubKeyX.push(states[i].pubKey[0].toString());
      pubKeyY.push(states[i].pubKey[1].toString());
      voteOption.push(states[i].voteOption.toString());
      voteWeight.push(states[i].voteWeight.toString());
      nonce.push(states[i].nonce.toString());
    } else {
      pubKeyX.push("0");
      pubKeyY.push("0");
      voteOption.push("0");
      voteWeight.push("0");
      nonce.push("0");
    }
  }

  const tallyInput = {
    pollId: pollFieldId.toString(),
    coordinatorPubKeyHash: coordPubKeyHash.toString(),
    messageRoot: messageRoot.toString(),
    finalStateRoot: finalStateRoot.toString(),
    forVotes: forVotes.toString(),
    againstVotes: againstVotes.toString(),
    abstainVotes: abstainVotes.toString(),
    totalBallots: totalBallots.toString(),
    tallyCommitment: tallyCommitmentField.toString(),
    totalSignups: String(states.length),
    pubKeyX,
    pubKeyY,
    voteOption,
    voteWeight,
    nonce,
    tallySalt: tallySalt.toString(),
  };

  return {
    pollIdBytes32,
    pollFieldId,
    coord,
    coordPubKeyHash,
    signups: [voterAKey1.publicKey, voterBKey1.publicKey],
    msgs,
    prevStateRoot,
    messageRoot,
    finalStateRoot,
    tallyCommitmentBytes32,
    tallyCommitmentField,
    processInput,
    tallyInput,
  };
}
