// SPDX-License-Identifier: Apache-2.0
pragma circom 2.1.5;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/babyjub.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/compconstant.circom";
include "circomlib/circuits/escalarmulany.circom";
include "circomlib/circuits/escalarmulfix.circom";

// Non-reverting BabyJubjub curve equation check: a*x^2 + y^2 == 1 + d*x^2*y^2.
template BabyJubOnCurve() {
    signal input x;
    signal input y;
    signal output valid;

    var a = 168700;
    var d = 168696;

    signal x2 <== x * x;
    signal y2 <== y * y;
    signal x2y2 <== x2 * y2;

    signal lhs <== a * x2 + y2;
    signal rhs <== 1 + d * x2y2;

    valid <== IsEqual()([lhs, rhs]);
}

// Non-reverting check that (x, y) is a non-identity point on BabyJubjub (x != 0).
template BabyJubValidPubKey() {
    signal input x;
    signal input y;
    signal output valid;

    signal onCurve <== BabyJubOnCurve()(x, y);
    signal xIsZero <== IsZero()(x);
    valid <== onCurve * (1 - xIsZero);
}

// Matches TokenMaciVotingEngine.stateLeafOf and wallet-sdk hashMaciStateLeaf.
template MaciStateLeaf() {
    signal input stateIndex;
    signal input pubKeyX;
    signal input pubKeyY;
    signal input voteOption;
    signal input voteWeight;
    signal input nonce;
    signal output leaf;

    signal idNonce <== Poseidon(2)([stateIndex, nonce]);
    signal keyHash <== Poseidon(2)([pubKeyX, pubKeyY]);
    signal voteHash <== Poseidon(2)([voteOption, voteWeight]);
    signal left <== Poseidon(2)([idNonce, keyHash]);
    leaf <== Poseidon(2)([left, voteHash]);
}

// Matches TokenMaciVotingEngine.messageLeafOf and wallet-sdk hashMaciMessageLeaf.
template MaciMessageLeaf() {
    signal input messageIndex;
    signal input encPubKeyX;
    signal input encPubKeyY;
    signal input encMessage[10];
    signal output leaf;

    signal p01 <== Poseidon(2)([encMessage[0], encMessage[1]]);
    signal p23 <== Poseidon(2)([encMessage[2], encMessage[3]]);
    signal p45 <== Poseidon(2)([encMessage[4], encMessage[5]]);
    signal p67 <== Poseidon(2)([encMessage[6], encMessage[7]]);
    signal p89 <== Poseidon(2)([encMessage[8], encMessage[9]]);

    signal q03 <== Poseidon(2)([p01, p23]);
    signal q47 <== Poseidon(2)([p45, p67]);
    signal q07 <== Poseidon(2)([q03, q47]);
    signal encHash <== Poseidon(2)([q07, p89]);

    signal pkHash <== Poseidon(2)([encPubKeyX, encPubKeyY]);
    signal header <== Poseidon(2)([messageIndex, pkHash]);
    leaf <== Poseidon(2)([header, encHash]);
}

// Matches wallet-sdk hashMaciCommand.
template MaciCommandHash() {
    signal input stateIndex;
    signal input newPubKeyX;
    signal input newPubKeyY;
    signal input voteOption;
    signal input voteWeight;
    signal input nonce;
    signal input pollFieldId;
    signal input salt;
    signal output digest;

    signal part1 <== Poseidon(4)([stateIndex, newPubKeyX, newPubKeyY, voteOption]);
    digest <== Poseidon(7)([part1, voteWeight, nonce, pollFieldId, salt, 0, 0]);
}

// Decrypts a 10-word MACI ciphertext using BabyJubjub ECDH + Poseidon keystream.
// Non-reverting: invalid ephemeral points safely substitute BASE8 and output encPubValid = 0.
template MaciPoseidonDecrypt() {
    signal input coordPrivKeyBits[253];
    signal input encPubKeyX;
    signal input encPubKeyY;
    signal input encMessage[10];
    signal output plain[10];
    signal output encPubValid;

    var BASE8[2] = [
        5299619240641551281634865583518297030282874472190772894086521144482721001553,
        16950150798460657717958625567821834550301663161624707787222815936182638968203
    ];
    var MACI_CIPHER_DOMAIN = 23452914827872513; // 0x53524d41434901

    encPubValid <== BabyJubValidPubKey()(encPubKeyX, encPubKeyY);

    signal safeX <== BASE8[0] + encPubValid * (encPubKeyX - BASE8[0]);
    signal safeY <== BASE8[1] + encPubValid * (encPubKeyY - BASE8[1]);

    component ecdh = EscalarMulAny(253);
    for (var i = 0; i < 253; i++) {
        ecdh.e[i] <== coordPrivKeyBits[i];
    }
    ecdh.p[0] <== safeX;
    ecdh.p[1] <== safeY;

    signal seed <== Poseidon(4)([MACI_CIPHER_DOMAIN, ecdh.out[0], encPubKeyX, encPubKeyY]);

    signal ks[10];
    for (var j = 0; j < 10; j++) {
        ks[j] <== Poseidon(2)([seed, j]);
        plain[j] <== encMessage[j] - ks[j];
    }
}

// Non-reverting boolean EdDSA-Poseidon verifier.
// Returns valid = 1 iff signature (R8, S) verifies message M under public key (Ax, Ay),
// and valid = 0 for any invalid, stale-key, or malformed signature without reverting witness generation.
template EdDSAPoseidonCheck() {
    signal input Ax;
    signal input Ay;
    signal input R8x;
    signal input R8y;
    signal input S;
    signal input M;
    signal output valid;

    var BASE8[2] = [
        5299619240641551281634865583518297030282874472190772894086521144482721001553,
        16950150798460657717958625567821834550301663161624707787222815936182638968203
    ];

    // Check S < SubOrder without reverting when S >= 2^253.
    component sBits = Num2Bits_strict();
    sBits.in <== S;

    component sComp = CompConstant(2736030358979909402780800718157159386076813972158567259200215660948447373040);
    for (var i = 0; i < 254; i++) {
        sComp.in[i] <== sBits.out[i];
    }
    signal sValid <== (1 - sComp.out) * (1 - sBits.out[253]);

    // Check A and R8 are valid curve points; substitute safe points if malformed.
    signal aValidCurve <== BabyJubValidPubKey()(Ax, Ay);
    signal safeAx <== BASE8[0] + aValidCurve * (Ax - BASE8[0]);
    signal safeAy <== BASE8[1] + aValidCurve * (Ay - BASE8[1]);

    signal r8ValidCurve <== BabyJubOnCurve()(R8x, R8y);
    signal safeR8x <== r8ValidCurve * R8x;
    signal safeR8y <== 1 + r8ValidCurve * (R8y - 1);

    // h = Poseidon(R8x, R8y, Ax, Ay, M)
    signal h <== Poseidon(5)([safeR8x, safeR8y, safeAx, safeAy, M]);
    component hBits = Num2Bits_strict();
    hBits.in <== h;

    // right2 = h * 8 * A
    component dbl1 = BabyDbl();
    dbl1.x <== safeAx;
    dbl1.y <== safeAy;
    component dbl2 = BabyDbl();
    dbl2.x <== dbl1.xout;
    dbl2.y <== dbl1.yout;
    component dbl3 = BabyDbl();
    dbl3.x <== dbl2.xout;
    dbl3.y <== dbl2.yout;

    signal dbl3IsZero <== IsZero()(dbl3.xout);
    signal aSubgroupValid <== 1 - dbl3IsZero;

    component mulAny = EscalarMulAny(254);
    for (var i = 0; i < 254; i++) {
        mulAny.e[i] <== hBits.out[i];
    }
    mulAny.p[0] <== dbl3.xout;
    mulAny.p[1] <== dbl3.yout;

    // right = R8 + right2
    component addRight = BabyAdd();
    addRight.x1 <== safeR8x;
    addRight.y1 <== safeR8y;
    addRight.x2 <== mulAny.out[0];
    addRight.y2 <== mulAny.out[1];

    // left = S * BASE8
    component mulFix = EscalarMulFix(253, BASE8);
    for (var i = 0; i < 253; i++) {
        mulFix.e[i] <== sBits.out[i];
    }

    signal eqX <== IsEqual()([mulFix.out[0], addRight.xout]);
    signal eqY <== IsEqual()([mulFix.out[1], addRight.yout]);

    signal c1 <== sValid * aValidCurve;
    signal c2 <== r8ValidCurve * aSubgroupValid;
    signal c3 <== eqX * eqY;
    signal c12 <== c1 * c2;
    valid <== c12 * c3;
}
