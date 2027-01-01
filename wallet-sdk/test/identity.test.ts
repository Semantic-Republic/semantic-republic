import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CitizenCredential,
  InMemoryCredentialStorage,
  WalletKeyStore,
} from "../src/identity.js";

test("create produces unique credentials with non-zero commitments", () => {
  const a = CitizenCredential.create({ label: "Citizen A", districtId: "district-1" });
  const b = CitizenCredential.create({ label: "Citizen B", districtId: "district-1" });
  assert.notEqual(a.commitment, 0n);
  assert.notEqual(b.commitment, 0n);
  assert.notEqual(a.commitment, b.commitment);
  assert.notEqual(a.secretScalar, b.secretScalar);
});

test("fromTestSeed is deterministic and rejects empty seeds", () => {
  const a1 = CitizenCredential.fromTestSeed("citizen-a");
  const a2 = CitizenCredential.fromTestSeed("citizen-a");
  const b = CitizenCredential.fromTestSeed("citizen-b");
  assert.equal(a1.commitment, a2.commitment);
  assert.equal(a1.secretScalar, a2.secretScalar);
  assert.notEqual(a1.commitment, b.commitment);
  assert.throws(() => CitizenCredential.fromTestSeed(""), /non-empty/);
});

test("toPublicView and JSON.stringify never expose secret key material", () => {
  const cred = CitizenCredential.fromTestSeed("citizen-secret-check", {
    label: "Test",
    districtId: "district-1",
  });
  const pub = cred.toPublicView();
  const json = JSON.stringify(cred);
  const record = cred.toRecord();

  assert.equal(pub.commitment, cred.commitment.toString());
  assert.equal((pub as unknown as Record<string, unknown>).exportedPrivateKey, undefined);
  assert.equal((pub as unknown as Record<string, unknown>).secretScalar, undefined);
  assert.ok(!json.includes(record.exportedPrivateKey), "exportedPrivateKey must not appear in JSON.stringify");
  assert.ok(!json.includes(cred.secretScalar.toString()), "secretScalar must not appear in JSON.stringify");
});

test("epoch identities are distinct from enrolled identity and persisted across serialization", async () => {
  const cred = CitizenCredential.fromTestSeed("citizen-a", { districtId: "district-1" });
  const ep0 = cred.getOrCreateEpochIdentity(0n);
  const ep1 = cred.getOrCreateEpochIdentity(1n);

  assert.notEqual(ep0.secretScalar, cred.secretScalar);
  assert.notEqual(ep0.commitment, cred.commitment);
  assert.notEqual(ep0.commitment, ep1.commitment);
  assert.equal(cred.getOrCreateEpochIdentity(0n).commitment, ep0.commitment);

  const storage = new InMemoryCredentialStorage();
  const store = new WalletKeyStore(storage);
  await store.save(cred);

  const exportedJson = storage.exportJson();
  const restoredStorage = InMemoryCredentialStorage.importJson(exportedJson);
  const restoredStore = new WalletKeyStore(restoredStorage);
  const loaded = await restoredStore.load(cred.id);

  assert.ok(loaded);
  assert.equal(loaded.commitment, cred.commitment);
  assert.equal(loaded.secretScalar, cred.secretScalar);
  assert.equal(loaded.getOrCreateEpochIdentity(0n).commitment, ep0.commitment);
  assert.equal(loaded.getOrCreateEpochIdentity(1n).commitment, ep1.commitment);

  const publicList = await restoredStore.listPublic();
  assert.equal(publicList.length, 1);
  assert.equal(publicList[0].commitment, cred.commitment.toString());
});

test("fromRecord rejects tampered commitment", () => {
  const cred = CitizenCredential.fromTestSeed("citizen-tamper");
  const bad = { ...cred.toRecord(), commitment: (cred.commitment + 1n).toString() };
  assert.throws(() => CitizenCredential.fromRecord(bad), /commitment does not match/);
});
