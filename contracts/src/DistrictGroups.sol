// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {ISemaphoreFull as ISemaphore} from "./interfaces/ISemaphoreFull.sol";
import {Roles} from "./Roles.sol";

/// @title DistrictGroups
/// @notice Semaphore v4 membership groups per district (spec §4.4). Holds identity commitments only:
///         no names, no addresses, no member list beyond the commitments needed for proofs (F-R.8).
/// @dev This contract is the Semaphore admin of every group it creates; no person administers a group.
///      Only the enrollment gate may add members; only the revoker (RevocationRegistry / re-bind flow) may
///      remove them. There is no transfer function of any kind: membership is not an asset (Invariant 15).
contract DistrictGroups is Roles {
    ISemaphore public immutable semaphore;

    address public enrollmentGate;
    address public revoker;

    /// @notice districtId => Semaphore group id of the Enrolled group (0 = none; ids are offset by 1).
    mapping(bytes32 => uint256) private _enrolledGroupPlusOne;

    /// @notice True if a district whose ID maps to this field value (districtId >> 8) exists.
    /// @dev Enrollment proofs carry only districtId >> 8, so two districts with the same field value
    ///      would accept each other's proofs.
    mapping(uint256 => bool) public districtFieldUsed;

    event DistrictCreated(bytes32 indexed districtId, uint256 groupId);
    event RolesUpdated(address enrollmentGate, address revoker);
    event BatchInserted(bytes32 indexed districtId, uint256 count, uint256 newRoot);
    event MemberRemoved(bytes32 indexed districtId, uint256 newRoot);

    error NotEnrollmentGate();
    error NotRevoker();
    error DistrictExists();
    error UnknownDistrict();
    error EmptyBatch();
    error ZeroDistrictField();
    error DistrictFieldInUse();

    constructor(address governance_, ISemaphore semaphore_) Roles(governance_) {
        if (address(semaphore_) == address(0)) revert ZeroAddress();
        semaphore = semaphore_;
    }

    function setRoles(address gate, address revoker_) external onlyGovernance {
        if (gate == address(0) || revoker_ == address(0)) revert ZeroAddress();
        enrollmentGate = gate;
        revoker = revoker_;
        emit RolesUpdated(gate, revoker_);
    }

    function createDistrict(bytes32 districtId) external onlyGovernance returns (uint256 groupId) {
        if (_enrolledGroupPlusOne[districtId] != 0) revert DistrictExists();
        uint256 field = uint256(districtId) >> 8;
        if (field == 0) revert ZeroDistrictField();
        if (districtFieldUsed[field]) revert DistrictFieldInUse();
        districtFieldUsed[field] = true;
        groupId = semaphore.createGroup(address(this));
        _enrolledGroupPlusOne[districtId] = groupId + 1;
        emit DistrictCreated(districtId, groupId);
    }

    /// @notice Insert a batch of commitments (batched to break timing links, F-R.8(b)).
    function insertBatch(bytes32 districtId, uint256[] calldata commitments) external {
        if (msg.sender != enrollmentGate) revert NotEnrollmentGate();
        if (commitments.length == 0) revert EmptyBatch();
        uint256 gid = groupOf(districtId);
        semaphore.addMembers(gid, commitments);
        emit BatchInserted(districtId, commitments.length, semaphore.getMerkleTreeRoot(gid));
    }

    function removeMember(bytes32 districtId, uint256 commitment, uint256[] calldata siblings) external {
        if (msg.sender != revoker) revert NotRevoker();
        uint256 gid = groupOf(districtId);
        semaphore.removeMember(gid, commitment, siblings);
        emit MemberRemoved(districtId, semaphore.getMerkleTreeRoot(gid));
    }

    function groupOf(bytes32 districtId) public view returns (uint256) {
        uint256 g = _enrolledGroupPlusOne[districtId];
        if (g == 0) revert UnknownDistrict();
        return g - 1;
    }

    function root(bytes32 districtId) external view returns (uint256) {
        return semaphore.getMerkleTreeRoot(groupOf(districtId));
    }

    function size(bytes32 districtId) external view returns (uint256) {
        return semaphore.getMerkleTreeSize(groupOf(districtId));
    }
}
