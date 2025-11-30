import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { network } from "hardhat";

const { viem, networkHelpers } = await network.connect();

describe("StakingRewards", () => {
  async function deployStakingFixture() {
    const [ownerWallet, userWallet, otherWallet] =
      await viem.getWalletClients();

    const stakingToken = await viem.deployContract("ERC20Mock", [
      "Staking Token",
      "STK",
    ]);

    const rewardsToken = await viem.deployContract("ERC20Mock", [
      "Rewards Token",
      "RWD",
    ]);

    const stakingRewards = await viem.deployContract("StakingRewards", [
      stakingToken.address,
      rewardsToken.address,
    ]);

    const initialStake = 1_000n;
    const rewardsSupply = 10_000n;

    await stakingToken.write.mint([userWallet.account.address, initialStake]);

    await rewardsToken.write.mint([
      ownerWallet.account.address,
      rewardsSupply,
    ]);

    return {
      ownerWallet,
      userWallet,
      otherWallet,
      stakingToken,
      rewardsToken,
      stakingRewards,
      initialStake,
      rewardsSupply,
    };
  }

  it("should initialize correctly", async () => {
    const {
      ownerWallet,
      stakingRewards,
      stakingToken,
      rewardsToken,
    } = await networkHelpers.loadFixture(deployStakingFixture);

    const owner = await stakingRewards.read.owner();
    const stakingTokenAddress = await stakingRewards.read.stakingToken();
    const rewardsTokenAddress = await stakingRewards.read.rewardsToken();

    assert.equal(owner.toLowerCase(), ownerWallet.account.address.toLowerCase());
    assert.equal(
      stakingTokenAddress.toLowerCase(),
      stakingToken.address.toLowerCase()
    );
    assert.equal(
      rewardsTokenAddress.toLowerCase(),
      rewardsToken.address.toLowerCase()
    );

    const duration = await stakingRewards.read.duration();
    const finishAt = await stakingRewards.read.finishAt();
    const updatedAt = await stakingRewards.read.updatedAt();
    const rewardRate = await stakingRewards.read.rewardRate();
    const rewardPerTokenStored = await stakingRewards.read.rewardPerTokenStored();
    const totalSupply = await stakingRewards.read.totalSupply();

    assert.equal(duration, 0n);
    assert.equal(finishAt, 0n);
    assert.equal(updatedAt, 0n);
    assert.equal(rewardRate, 0n);
    assert.equal(rewardPerTokenStored, 0n);
    assert.equal(totalSupply, 0n);
  });

  it("setRewardsDuration: only owner can call it", async () => {
    const { stakingRewards, userWallet } =
      await networkHelpers.loadFixture(deployStakingFixture);

    await viem.assertions.revertWith(
      stakingRewards.write.setRewardsDuration([1_000n], {
        account: userWallet.account,
      }),
      "not owner"
    );
  });

  it("setRewardsDuration: updates duration", async () => {
    const { stakingRewards, ownerWallet } =
      await networkHelpers.loadFixture(deployStakingFixture);

    await stakingRewards.write.setRewardsDuration([1_000n], {
      account: ownerWallet.account,
    });

    const duration = await stakingRewards.read.duration();
    assert.equal(duration, 1_000n);
  });


  it("notifyRewardAmount: reverts if contract does not have enough reward tokens", async () => {
    const { stakingRewards, rewardsToken, ownerWallet } =
      await networkHelpers.loadFixture(deployStakingFixture);

    await stakingRewards.write.setRewardsDuration([1_000n], {
      account: ownerWallet.account,
    });

    await viem.assertions.revertWith(
      stakingRewards.write.notifyRewardAmount([1_000n], {
        account: ownerWallet.account,
      }),
      "reward amount > balance"
    );

    const contractBalance = await rewardsToken.read.balanceOf([
      stakingRewards.address,
    ]);
    assert.equal(contractBalance, 0n);
  });

  it("notifyRewardAmount: sets rewardRate, finishAt and updatedAt", async () => {
    const {
      stakingRewards,
      rewardsToken,
      rewardsSupply,
      ownerWallet,
    } = await networkHelpers.loadFixture(deployStakingFixture);

    await stakingRewards.write.setRewardsDuration([1_000n], {
      account: ownerWallet.account,
    });

    await rewardsToken.write.transfer(
      [stakingRewards.address, rewardsSupply],
      { account: ownerWallet.account }
    );

    const amount = 1_000n;

    await stakingRewards.write.notifyRewardAmount([amount], {
      account: ownerWallet.account,
    });

    const rewardRate = await stakingRewards.read.rewardRate();
    const finishAt = await stakingRewards.read.finishAt();
    const updatedAt = await stakingRewards.read.updatedAt();

    assert.equal(rewardRate, amount / 1_000n);
    assert.equal(finishAt - updatedAt, 1_000n);
  });

  it("stake: reverts if amount = 0", async () => {
    const { stakingRewards, userWallet } =
      await networkHelpers.loadFixture(deployStakingFixture);

    await viem.assertions.revertWith(
      stakingRewards.write.stake([0n], { account: userWallet.account }),
      "amount = 0"
    );
  });

  it("stake/withdraw: updates user balance and totalSupply", async () => {
    const {
      stakingRewards,
      stakingToken,
      initialStake,
      userWallet,
    } = await networkHelpers.loadFixture(deployStakingFixture);

    const stakeAmount = 100n;

    await stakingToken.write.approve(
      [stakingRewards.address, stakeAmount],
      { account: userWallet.account }
    );

    await stakingRewards.write.stake([stakeAmount], {
      account: userWallet.account,
    });

    let userStake = await stakingRewards.read.balanceOf([
      userWallet.account.address,
    ]);
    let totalSupply = await stakingRewards.read.totalSupply();
    let userTokenBalance = await stakingToken.read.balanceOf([
      userWallet.account.address,
    ]);

    assert.equal(userStake, stakeAmount);
    assert.equal(totalSupply, stakeAmount);
    assert.equal(userTokenBalance, initialStake - stakeAmount);

    await stakingRewards.write.withdraw([stakeAmount], {
      account: userWallet.account,
    });

    userStake = await stakingRewards.read.balanceOf([
      userWallet.account.address,
    ]);
    totalSupply = await stakingRewards.read.totalSupply();
    userTokenBalance = await stakingToken.read.balanceOf([
      userWallet.account.address,
    ]);

    assert.equal(userStake, 0n);
    assert.equal(totalSupply, 0n);
    assert.equal(userTokenBalance, initialStake);
  });

  it("accumulates rewards over time and user can claim them via getReward", async () => {
    const {
      stakingRewards,
      stakingToken,
      rewardsToken,
      rewardsSupply,
      ownerWallet,
      userWallet,
    } = await networkHelpers.loadFixture(deployStakingFixture);

    const duration = 1_000n;
    const rewardAmount = 1_000n;

    await stakingRewards.write.setRewardsDuration([duration], {
      account: ownerWallet.account,
    });

    await rewardsToken.write.transfer(
      [stakingRewards.address, rewardsSupply],
      { account: ownerWallet.account }
    );

    await stakingRewards.write.notifyRewardAmount([rewardAmount], {
      account: ownerWallet.account,
    });

    const stakeAmount = 100n;

    await stakingToken.write.approve(
      [stakingRewards.address, stakeAmount],
      { account: userWallet.account }
    );

    await stakingRewards.write.stake([stakeAmount], {
      account: userWallet.account,
    });

    // Fast-forward ~10 seconds
    await networkHelpers.time.increase(10);

    const earnedBefore = await stakingRewards.read.earned([
      userWallet.account.address,
    ]);

    assert.ok(
      earnedBefore > 0n && earnedBefore <= rewardAmount,
      `expected earnedBefore > 0 and <= ${rewardAmount}, got ${earnedBefore}`
    );

    const beforeRewardBalance = await rewardsToken.read.balanceOf([
      userWallet.account.address,
    ]);

    await stakingRewards.write.getReward({ account: userWallet.account });

    const afterRewardBalance = await rewardsToken.read.balanceOf([
      userWallet.account.address,
    ]);
    const storedReward = await stakingRewards.read.rewards([
      userWallet.account.address,
    ]);

    const paid = afterRewardBalance - beforeRewardBalance;

    assert.ok(paid > 0n, `expected paid > 0, got ${paid}`);

    assert.ok(
      paid >= earnedBefore,
      `expected paid >= earnedBefore, earnedBefore=${earnedBefore}, paid=${paid}`
    );

    assert.ok(
      paid <= rewardAmount,
      `expected paid <= rewardAmount (${rewardAmount}), got ${paid}`
    );

    assert.equal(storedReward, 0n);
  });
});
