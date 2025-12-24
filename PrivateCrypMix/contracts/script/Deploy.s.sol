// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/Groth16Verifier.sol";
import "../src/PrivateCrypMix.sol";
import "../src/PrivateCrypMixFactory.sol";

/**
 * @title DeployScript
 * @notice Deployment script for PrivateCrypMix on Polygon
 */
contract DeployScript is Script {
    // Polygon Mainnet addresses
    address constant AAVE_POOL_POLYGON = 0x794a61358D6845594F94dc1DB02A252b5b4814aD;
    address constant CONNEXT_POLYGON = 0x11984dc4465481512eb5b777E44061C158CF2259;

    // Polygon token addresses
    address constant USDC_POLYGON = 0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174;
    address constant USDT_POLYGON = 0xc2132D05D31c914a87C6611C10748AEb04B58e8F;
    address constant DAI_POLYGON = 0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063;
    address constant WETH_POLYGON = 0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619;
    address constant WMATIC_POLYGON = 0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270;

    // Aave aToken addresses on Polygon
    address constant aUSDC_POLYGON = 0x625E7708f30cA75bfd92586e17077590C60eb4cD;
    address constant aUSDT_POLYGON = 0x6ab707Aca953eDAeFBc4fD23bA73294241490620;
    address constant aDAI_POLYGON = 0x82E64f49Ed5EC1bC6e43DAD4FC8Af9bb3A2312EE;
    address constant aWETH_POLYGON = 0xe50fA9b3c56FfB159cB0FCA61F5c9D750e8128c8;
    address constant aWMATIC_POLYGON = 0x6d80113e533a2C0fe82EaBD35f1875DcEA89Ea97;

    // Standard denominations
    uint256 constant USDC_100 = 100 * 1e6;     // 100 USDC
    uint256 constant USDC_1000 = 1000 * 1e6;   // 1000 USDC
    uint256 constant USDC_10000 = 10000 * 1e6; // 10000 USDC

    uint256 constant ETH_01 = 0.1 ether;       // 0.1 ETH
    uint256 constant ETH_1 = 1 ether;          // 1 ETH
    uint256 constant ETH_10 = 10 ether;        // 10 ETH

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(deployerPrivateKey);

        // Deploy the Groth16 verifier
        Groth16Verifier verifier = new Groth16Verifier();
        console.log("Groth16Verifier deployed at:", address(verifier));

        // Deploy the factory
        PrivateCrypMixFactory factory = new PrivateCrypMixFactory(
            address(verifier),
            AAVE_POOL_POLYGON,
            CONNEXT_POLYGON
        );
        console.log("PrivateCrypMixFactory deployed at:", address(factory));

        // Set up aTokens
        factory.setAToken(USDC_POLYGON, aUSDC_POLYGON);
        factory.setAToken(USDT_POLYGON, aUSDT_POLYGON);
        factory.setAToken(DAI_POLYGON, aDAI_POLYGON);
        factory.setAToken(WETH_POLYGON, aWETH_POLYGON);
        factory.setAToken(WMATIC_POLYGON, aWMATIC_POLYGON);

        // Deploy USDC mixers
        address usdcMixer100 = factory.deployMixer(USDC_POLYGON, USDC_100);
        console.log("USDC 100 Mixer deployed at:", usdcMixer100);

        address usdcMixer1000 = factory.deployMixer(USDC_POLYGON, USDC_1000);
        console.log("USDC 1000 Mixer deployed at:", usdcMixer1000);

        address usdcMixer10000 = factory.deployMixer(USDC_POLYGON, USDC_10000);
        console.log("USDC 10000 Mixer deployed at:", usdcMixer10000);

        // Deploy WETH mixers
        address wethMixer01 = factory.deployMixer(WETH_POLYGON, ETH_01);
        console.log("WETH 0.1 Mixer deployed at:", wethMixer01);

        address wethMixer1 = factory.deployMixer(WETH_POLYGON, ETH_1);
        console.log("WETH 1 Mixer deployed at:", wethMixer1);

        address wethMixer10 = factory.deployMixer(WETH_POLYGON, ETH_10);
        console.log("WETH 10 Mixer deployed at:", wethMixer10);

        vm.stopBroadcast();

        // Output deployment summary
        console.log("\n=== Deployment Summary ===");
        console.log("Verifier:", address(verifier));
        console.log("Factory:", address(factory));
        console.log("Total mixers deployed:", factory.getMixerCount());
    }
}

/**
 * @title DeployTestnet
 * @notice Deployment script for Mumbai testnet
 */
contract DeployTestnet is Script {
    // Mumbai testnet addresses
    address constant AAVE_POOL_MUMBAI = 0x0b913A76beFF3887d35073b8e5530755D60F78C7;
    address constant CONNEXT_MUMBAI = 0x2334937846Ab2A3FCE747b32587e1A1A2f6EEC5a;

    // Mumbai test token (mock USDC)
    address constant USDC_MUMBAI = 0xe6b8a5CF854791412c1f6EFC7CAf629f5Df1c747;
    address constant aUSDC_MUMBAI = 0xCdc2854e97798AfDC74BC420BD5060e022D14607;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(deployerPrivateKey);

        // Deploy the Groth16 verifier
        Groth16Verifier verifier = new Groth16Verifier();
        console.log("Groth16Verifier deployed at:", address(verifier));

        // Deploy the factory
        PrivateCrypMixFactory factory = new PrivateCrypMixFactory(
            address(verifier),
            AAVE_POOL_MUMBAI,
            CONNEXT_MUMBAI
        );
        console.log("PrivateCrypMixFactory deployed at:", address(factory));

        // Set up aToken
        factory.setAToken(USDC_MUMBAI, aUSDC_MUMBAI);

        // Deploy test mixer with 100 USDC denomination
        uint256 testDenomination = 100 * 1e6;
        address testMixer = factory.deployMixer(USDC_MUMBAI, testDenomination);
        console.log("Test USDC Mixer deployed at:", testMixer);

        vm.stopBroadcast();
    }
}
