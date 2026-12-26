import test, { after } from "node:test";

after(async () => {
  if (globalThis.curve_bn128) await globalThis.curve_bn128.terminate();
});
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import * as snarkjs from "snarkjs";
import { poseidon2 } from "poseidon-lite";
import { Identity } from "@semaphore-protocol/identity";
import { id } from "ethers";

const R1CS = "build/parked.r1cs";
const WASM = "build/parked_js/parked.wasm";
const ZKEY = "build/parked.zkey";
const VKEY = "build/vkey.json";
const PARK_DOMAIN = 32495161806254699n;

function ensureCompiled() {
  if (!existsSync(R1CS) || !existsSync(WASM)) {
    mkdirSync("build", { recursive: true });
    execFileSync("circom", [
      "src/parked.circom",
      "--r1cs",
      "--wasm",
      "-l",
      "node_modules",
      "-l",
      "node_modules/circomlib/circuits",
      "-o",
      "build",
    ], { stdio: "inherit" });
  }
}

async function ensureDevZkey() {
  if (existsSync(ZKEY) && existsSync(VKEY)) return;
  const pot0 = "build/dev_pot13_0.ptau";
  const pot1 = "build/dev_pot13_1.ptau";
  const potFinal = "build/dev_pot13.ptau";
  const z0 = "build/dev_p0.zkey";
  await snarkjs.powersOfTau.newAccumulator(await snarkjs.curves.getCurveFromName("bn128"), 13, pot0);
  await snarkjs.powersOfTau.contribute(pot0, pot1, "test-dev", "sr-parked-test-entropy");
  await snarkjs.powersOfTau.preparePhase2(pot1, potFinal);
  await snarkjs.zKey.newZKey(R1CS, potFinal, z0);
  await snarkjs.zKey.contribute(z0, ZKEY, "test-dev", "sr-parked-phase2-entropy");
  const vk = await snarkjs.zKey.exportVerificationKey(ZKEY);
  const { writeFileSync } = await import("node:fs");
  writeFileSync(VKEY, JSON.stringify(vk, null, 2));
  for (const f of [pot0, pot1, potFinal, z0]) rmSync(f, { force: true });
}

function buildInput(seed, actionType) {
  const ident = new Identity(id(seed));
  const parkTag = poseidon2([ident.secretScalar, PARK_DOMAIN]);
  return {
    parkTag,
    actionType,
    identitySecret: ident.secretScalar,
  };
}

async function checkWitness(input, wtnsPath) {
  await snarkjs.wtns.calculate(input, WASM, wtnsPath);
  const ok = await snarkjs.wtns.check(R1CS, wtnsPath);
  rmSync(wtnsPath, { force: true });
  return ok;
}

test("parked circuit: valid park (1) and unpark (2) witnesses satisfy R1CS", async () => {
  ensureCompiled();
  assert.equal(await checkWitness(buildInput("park-unit-a", 1n), "build/test_park_1.wtns"), true);
  assert.equal(await checkWitness(buildInput("park-unit-a", 2n), "build/test_park_2.wtns"), true);
});

test("parked circuit: rejects invalid actionType (0 or 3)", async () => {
  ensureCompiled();
  await assert.rejects(() => checkWitness(buildInput("park-unit-a", 0n), "build/test_park_a0.wtns"));
  await assert.rejects(() => checkWitness(buildInput("park-unit-a", 3n), "build/test_park_a3.wtns"));
});

test("parked circuit: rejects wrong parkTag or wrong secret", async () => {
  ensureCompiled();
  const badTag = buildInput("park-unit-a", 1n);
  badTag.parkTag = badTag.parkTag + 1n;
  await assert.rejects(() => checkWitness(badTag, "build/test_park_badtag.wtns"));

  const badSecret = buildInput("park-unit-a", 1n);
  badSecret.identitySecret = new Identity(id("park-unit-b")).secretScalar;
  await assert.rejects(() => checkWitness(badSecret, "build/test_park_badsec.wtns"));
});

test("parked circuit: rejects zero identitySecret", async () => {
  ensureCompiled();
  const zeroInput = {
    parkTag: poseidon2([0n, PARK_DOMAIN]),
    actionType: 1n,
    identitySecret: 0n,
  };
  await assert.rejects(() => checkWitness(zeroInput, "build/test_park_zero.wtns"));
});

test("parked circuit: full Groth16 prove/verify and cross-action domain separation", async () => {
  ensureCompiled();
  await ensureDevZkey();
  const vk = JSON.parse(readFileSync(VKEY, "utf8"));

  const parkIn = buildInput("park-unit-groth16", 1n);
  const unparkIn = buildInput("park-unit-groth16", 2n);

  const { proof: parkProof, publicSignals: parkPub } = await snarkjs.groth16.fullProve(parkIn, WASM, ZKEY);
  const { proof: unparkProof, publicSignals: unparkPub } = await snarkjs.groth16.fullProve(unparkIn, WASM, ZKEY);

  assert.equal(await snarkjs.groth16.verify(vk, parkPub, parkProof), true);
  assert.equal(await snarkjs.groth16.verify(vk, unparkPub, unparkProof), true);

  // Cross-action replay must fail: park proof with actionType=2, unpark proof with actionType=1
  assert.equal(await snarkjs.groth16.verify(vk, [parkPub[0], "2"], parkProof), false);
  assert.equal(await snarkjs.groth16.verify(vk, [unparkPub[0], "1"], unparkProof), false);

  // Tampered parkTag must fail
  assert.equal(await snarkjs.groth16.verify(vk, [(BigInt(parkPub[0]) + 1n).toString(), "1"], parkProof), false);
});
