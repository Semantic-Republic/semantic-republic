// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {Semaphore} from "@semaphore-protocol/contracts/Semaphore.sol";
import {SemaphoreVerifier} from "@semaphore-protocol/contracts/base/SemaphoreVerifier.sol";
import {ISemaphoreFull as ISemaphore} from "../src/interfaces/ISemaphoreFull.sol";
import {ISemaphoreVerifier} from "@semaphore-protocol/contracts/interfaces/ISemaphoreVerifier.sol";

abstract contract Base is Test {
    ISemaphore internal semaphore;
    address internal gov = makeAddr("governance");
    address internal panel = makeAddr("integrityPanel");
    address internal stranger = makeAddr("stranger");

    function setUp() public virtual {
        SemaphoreVerifier v = new SemaphoreVerifier();
        semaphore = ISemaphore(address(new Semaphore(ISemaphoreVerifier(address(v)))));
    }
}
