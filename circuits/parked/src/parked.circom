pragma circom 2.1.5;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/babyjub.circom";
include "circomlib/circuits/comparators.circom";

// ParkedSet Circuit (spec §4.8; Appendix F-R §F-R.25.3; Invariant 22).
// Proves knowledge of a valid Freeholder identitySecret deriving parkTag = Poseidon(identitySecret, "sr-park")
// without revealing the Civis or linking it to any Public Office Account.
// Public input actionType separates self-park (1) from un-park (2) proofs so a park proof
// cannot be replayed as an un-park proof or vice versa.
template Parked() {
    // Public signals: [parkTag, actionType] (1 = park, 2 = unpark).
    signal input parkTag;
    signal input actionType;

    // Private: Freeholder identity secret.
    signal input identitySecret;

    var PARK_DOMAIN = 32495161806254699; // "sr-park"
    var l = 2736030358979909402780800718157159386076813972158567259200215660948447373041;

    // 1. Valid non-zero Freeholder identity secret (Semaphore v4 subgroup order l).
    signal secretOk <== LessThan(251)([identitySecret, l]);
    secretOk === 1;
    signal secretInv <-- identitySecret != 0 ? 1 / identitySecret : 0;
    identitySecret * secretInv === 1;

    // Derive BabyJubJub public key to confirm valid Semaphore v4 key material.
    signal (ax, ay) <== BabyPbk()(identitySecret);
    signal pkCheck <== Poseidon(2)([ax, ay]);
    signal pkCheckInv <-- pkCheck != 0 ? 1 / pkCheck : 0;
    pkCheck * pkCheckInv === 1;

    // 2. Park tag derivation: Poseidon(identitySecret, "sr-park"), non-zero.
    signal computedTag <== Poseidon(2)([identitySecret, PARK_DOMAIN]);
    computedTag === parkTag;
    signal tagInv <-- parkTag != 0 ? 1 / parkTag : 0;
    parkTag * tagInv === 1;

    // 3. Action type domain separation: strictly 1 (park) or 2 (unpark), bound to identitySecret.
    (actionType - 1) * (actionType - 2) === 0;
    signal actionBinding <== Poseidon(2)([identitySecret, actionType]);
    signal actionBindingInv <-- actionBinding != 0 ? 1 / actionBinding : 0;
    actionBinding * actionBindingInv === 1;
}

component main {public [parkTag, actionType]} = Parked();
