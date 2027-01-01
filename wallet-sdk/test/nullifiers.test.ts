import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ACTIONS_DOMAIN,
  computeActionScope,
  deriveHeartbeatNullifier,
  deriveOracleNoMatchMessage,
  deriveRevocationTag,
  districtFieldId,
  hashActionPayload,
  toBytes32Id,
} from "../src/nullifiers.js";
import { CitizenCredential } from "../src/identity.js";

test("computeActionScope is deterministic and domain-separated across chain, action, and context", () => {
  const base = computeActionScope({
    domain: DEFAULT_ACTIONS_DOMAIN,
    chainId: 31337n,
    actionType: "vote",
    contextId: "proposal-1",
  });
  const same = computeActionScope({
    domain: DEFAULT_ACTIONS_DOMAIN,
    chainId: 31337,
    actionType: toBytes32Id("vote"),
    contextId: toBytes32Id("proposal-1"),
  });
  assert.equal(base, same);

  // Must fit in 248 bits (shifted right 8 bits from keccak256).
  assert.ok(base < 1n << 248n);

  const diffContext = computeActionScope({
    domain: DEFAULT_ACTIONS_DOMAIN,
    chainId: 31337n,
    actionType: "vote",
    contextId: "proposal-2",
  });
  const diffAction = computeActionScope({
    domain: DEFAULT_ACTIONS_DOMAIN,
    chainId: 31337n,
    actionType: "petition",
    contextId: "proposal-1",
  });
  const diffChain = computeActionScope({
    domain: DEFAULT_ACTIONS_DOMAIN,
    chainId: 421614n,
    actionType: "vote",
    contextId: "proposal-1",
  });
  const diffDomain = computeActionScope({
    domain: "sr.other",
    chainId: 31337n,
    actionType: "vote",
    contextId: "proposal-1",
  });

  assert.notEqual(base, diffContext);
  assert.notEqual(base, diffAction);
  assert.notEqual(base, diffChain);
  assert.notEqual(base, diffDomain);
});

test("hashActionPayload binds payload bytes and rejects empty input", () => {
  const h1 = hashActionPayload("approve");
  const h2 = hashActionPayload("reject");
  assert.notEqual(h1, h2);
  assert.ok(h1 < 1n << 248n);
  assert.throws(() => hashActionPayload(""), /non-empty/);
  assert.throws(() => hashActionPayload(new Uint8Array()), /non-empty/);
});

test("heartbeat nullifier and revocation tag are deterministic and unlinkable across epochs/districts", () => {
  const a = CitizenCredential.fromTestSeed("hb-citizen-a");
  const b = CitizenCredential.fromTestSeed("hb-citizen-b");

  const revA = deriveRevocationTag(a.secretScalar);
  const revB = deriveRevocationTag(b.secretScalar);
  assert.notEqual(revA, 0n);
  assert.notEqual(revA, revB);

  const hb0 = deriveHeartbeatNullifier({ identitySecret: a.secretScalar, districtId: "district-1", epoch: 0n });
  const hb1 = deriveHeartbeatNullifier({ identitySecret: a.secretScalar, districtId: "district-1", epoch: 1n });
  const hbOtherDistrict = deriveHeartbeatNullifier({ identitySecret: a.secretScalar, districtId: "district-2", epoch: 0n });
  const hbCitizenB = deriveHeartbeatNullifier({ identitySecret: b.secretScalar, districtId: "district-1", epoch: 0n });

  assert.notEqual(hb0, hb1);
  assert.notEqual(hb0, hbOtherDistrict);
  assert.notEqual(hb0, hbCitizenB);
  assert.notEqual(districtFieldId("district-1"), districtFieldId("district-2"));

  const msg0 = deriveOracleNoMatchMessage({ revTag: revA, revRoot: 0n, epoch: 0n });
  const msg1 = deriveOracleNoMatchMessage({ revTag: revA, revRoot: 0n, epoch: 1n });
  assert.notEqual(msg0, msg1);
});
