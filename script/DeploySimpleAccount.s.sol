// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;
import "forge-std/Script.sol";
import "../src/SimpleAccount.sol";

contract DeploySimpleAccount is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address owner = vm.addr(deployerPrivateKey);
        vm.startBroadcast(deployerPrivateKey);
        SimpleAccount simpleAccount = new SimpleAccount(owner);

        console.log("SimpleAccount deployed at:", address(simpleAccount));
        console.log("Owner:", owner);

        vm.stopBroadcast();
    }
}
