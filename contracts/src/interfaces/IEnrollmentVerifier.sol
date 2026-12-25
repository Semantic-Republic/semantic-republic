// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

/// @notice Verifier for the Enrollment Circuit (spec §7.1). Public signals bind the active Attester-key root,
///         district, DUN, identity commitment and issuance month. Implementations are registered by the
///         Upgrade Gate (spec §16.7); none ships until ADR-002/ADR-003 select the proof systems.
interface IEnrollmentVerifier {
    struct EnrollmentSignals {
        uint256 attesterRoot;
        bytes32 districtId;
        bytes32 dun;
        uint256 identityCommitment;
        uint32 epochMonth;
    }

    function verify(EnrollmentSignals calldata signals, bytes calldata proof) external view returns (bool);
}
