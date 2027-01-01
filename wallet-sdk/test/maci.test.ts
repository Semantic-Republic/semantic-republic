import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MACI_VOTE_AGAINST,
  MACI_VOTE_FOR,
  SNARK_SCALAR_FIELD,
  buildKeyChangeCommand,
  buildVoteCommand,
  computeCoordinatorPubKeyHash,
  computeMaciSignupMessage,
  computeMaciSignupScope,
  decryptMaciMessage,
  deriveMaciSharedSecret,
  encryptMaciCommand,
  generateMaciKeypair,
  verifyMaciCommandSignature,
} from "../src/maci.js";

describe("Token-MACI Wallet SDK helpers", () => {
  it("derives deterministic field-bounded signup scopes, messages, and coordinator hashes", () => {
    const coord = generateMaciKeypair();
    const voter = generateMaciKeypair();

    const coordHash = computeCoordinatorPubKeyHash(coord.publicKey);
    const scope = computeMaciSignupScope({
      domain: "SEMANTIC_REPUBLIC",
      chainId: 31337,
      pollId: "poll-1",
    });
    const msg = computeMaciSignupMessage(voter.publicKey);

    assert.ok(coordHash > 0n && coordHash < SNARK_SCALAR_FIELD);
    assert.ok(scope > 0n && scope < SNARK_SCALAR_FIELD);
    assert.ok(msg > 0n && msg < SNARK_SCALAR_FIELD);

    // Different poll IDs yield distinct scopes.
    const scope2 = computeMaciSignupScope({
      domain: "SEMANTIC_REPUBLIC",
      chainId: 31337,
      pollId: "poll-2",
    });
    assert.notEqual(scope, scope2);
  });

  it("encrypts vote and key-change commands into indistinguishable 10-word ciphertexts and supports coercion resistance", () => {
    const pollId = "charter-amendment-42";
    const coord = generateMaciKeypair();
    const keyA = generateMaciKeypair();
    const keyB = generateMaciKeypair();
    const eph1 = generateMaciKeypair();
    const eph2 = generateMaciKeypair();
    const eph3 = generateMaciKeypair();
    const shared1 = deriveMaciSharedSecret(eph1.privateKey, coord.publicKey);
    const shared2 = deriveMaciSharedSecret(eph2.privateKey, coord.publicKey);
    const shared3 = deriveMaciSharedSecret(eph3.privateKey, coord.publicKey);
    assert.equal(shared1, deriveMaciSharedSecret(coord.privateKey, eph1.publicKey));
    assert.equal(shared2, deriveMaciSharedSecret(coord.privateKey, eph2.publicKey));
    assert.equal(shared3, deriveMaciSharedSecret(coord.privateKey, eph3.publicKey));

    // 1. Coercer forces voter to vote AGAINST with initial keyA.
    const coercedVote = buildVoteCommand({
      stateIndex: 1n,
      voterKeypair: keyA,
      voteOption: MACI_VOTE_AGAINST,
      nonce: 1n,
      pollId,
    });
    const enc1 = encryptMaciCommand(coercedVote, shared1, eph1);

    // 2. Voter secretly rotates keyA -> keyB.
    const keyChange = buildKeyChangeCommand({
      stateIndex: 1n,
      oldKeypair: keyA,
      newPubKey: keyB.publicKey,
      nonce: 1n,
      pollId,
    });
    const enc2 = encryptMaciCommand(keyChange, shared2, eph2);

    // 3. Voter casts genuine FOR vote under fresh keyB.
    const genuineVote = buildVoteCommand({
      stateIndex: 1n,
      voterKeypair: keyB,
      voteOption: MACI_VOTE_FOR,
      nonce: 2n,
      pollId,
    });
    const enc3 = encryptMaciCommand(genuineVote, shared3, eph3);

    // All three messages are 10-word BN254 field arrays on-chain.
    for (const m of [enc1, enc2, enc3]) {
      assert.equal(m.encMessage.length, 10);
      for (const word of m.encMessage) {
        assert.ok(word >= 0n && word < SNARK_SCALAR_FIELD);
      }
    }

    // Coordinator decrypts and verifies signatures cleanly.
    const dec1 = decryptMaciMessage(enc1, shared1);
    const dec2 = decryptMaciMessage(enc2, shared2);
    const dec3 = decryptMaciMessage(enc3, shared3);

    assert.equal(verifyMaciCommandSignature(dec1, keyA.publicKey), true);
    assert.equal(verifyMaciCommandSignature(dec2, keyA.publicKey), true);
    assert.equal(verifyMaciCommandSignature(dec3, keyB.publicKey), true);
    // Signature under old keyA does NOT verify against new keyB.
    assert.equal(verifyMaciCommandSignature(dec1, keyB.publicKey), false);

    // Simulate key-rotation resolution: once keyA rotates to keyB, only keyB's vote stands.
    let activeKey = keyA.publicKey;
    let finalVote: bigint | null = null;
    for (const dec of [dec1, dec2, dec3]) {
      if (!verifyMaciCommandSignature(dec, activeKey)) continue;
      if (dec.command.newPubKey[0] !== activeKey[0] || dec.command.newPubKey[1] !== activeKey[1]) {
        activeKey = dec.command.newPubKey;
        finalVote = null; // prior votes under invalidated key are superseded
      } else {
        finalVote = dec.command.voteOption;
      }
    }
    assert.equal(finalVote, MACI_VOTE_FOR);
  });
});
