import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const StakingRewardsModule = buildModule("StakingRewardsModule", (m) => {
  const stakingToken = m.contract(
    "ERC20Mock",
    ["Staking Token", "STK"],
    {
      id: "StakingTokenMock",
    }
  );

  const rewardsToken = m.contract(
    "ERC20Mock",
    ["Rewards Token", "RWD"],
    {
      id: "RewardsTokenMock",
    }
  );

  const stakingRewards = m.contract(
    "StakingRewards",
    [stakingToken, rewardsToken],
    {
      id: "StakingRewards",
    }
  );

  return { stakingToken, rewardsToken, stakingRewards };
});

export default StakingRewardsModule;
