// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

/// @notice Verifier for the Heartbeat Circuit (spec §7.2; Appendix F-R §F-R.11).
///         Public signals bind the district, enrolled-group root, revocation-set root,
///         active Death Oracle keys root, heartbeat epoch, epoch-scoped nullifier and
///         the fresh unlinkable commitment to insert into Active[district][epoch].
interface IHeartbeatVerifier {
    struct HeartbeatSignals {
        bytes32 districtId;
        uint256 enrolledRoot;
        uint256 revRoot;
        uint256 oracleKeysRoot;
        uint256 epoch;
        uint256 nullifier;
        uint256 newCommitment;
    }

    function verify(HeartbeatSignals calldata signals, bytes calldata proof) external view returns (bool);
}
