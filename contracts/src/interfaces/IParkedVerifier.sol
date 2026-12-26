// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

/// @notice Verifier for self-parking and un-parking proofs (spec §4.8; Appendix F-R §F-R.25.3).
///         Proves knowledge of a valid Freeholder secret deriving parkTag without revealing
///         the Civis or linking it to any Public Office Account.
interface IParkedVerifier {
    function verifyPark(uint256 parkTag, bytes calldata proof) external view returns (bool);

    function verifyUnpark(uint256 parkTag, bytes calldata proof) external view returns (bool);
}
