// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "./IERC20.sol";

contract StakingRewards {
	/// @notice Token that users will stake into the contract.
	IERC20 public immutable stakingToken;

	/// @notice Token used to distribute rewards.
	IERC20 public immutable rewardsToken;

	/// @notice Address allowed to configure rewards.
	address public owner;

	/// @notice Duration of the reward period in seconds.
	uint public duration;

	/// @notice Timestamp when rewards distribution ends.
	uint public finishAt;

	/// @notice Last timestamp when reward calculation was updated.
	uint public updatedAt;

	/// @notice Reward tokens distributed per second.
	uint public rewardRate;

	/// @notice Stored reward per token, updated on staking or reward updates.
	uint public rewardPerTokenStored;

	/**
     * @notice Tracks how much reward per token a user has already been paid for.
     * Used to calculate incremental rewards since the last update.
     */
	mapping(address => uint) public userRewardPerTokenPaid;

	/**
     * @notice Accumulated rewards for users that are ready to claim.
     * This is the reward already calculated for users individually.
     */
	mapping(address => uint) public rewards;

	/// @notice Total amount of tokens staked in the contract.
	uint public totalSupply;

	/// @notice User balances of staked tokens.
	mapping(address => uint) public balanceOf;

	/// @dev Only contract owner can execute restricted functions.
	modifier onlyOwner() {
		require(msg.sender == owner, "not owner");
		_;
	}

	/**
     * @dev Updates global and user-level reward accounting.
     * Always called before stake/withdraw/claim/updateReward.
     *
     * `_account == address(0)` means only global update is performed.
     */
	modifier updateReward(address _account) {
		rewardPerTokenStored = rewardPerToken();
		updatedAt = lastTimeRewardApplicable();

		if (_account != address(0)) {
			rewards[_account] = earned(_account);
			userRewardPerTokenPaid[_account] = rewardPerTokenStored;
		}

		_;
	}

	constructor(address _stakingToken, address _rewardsToken) {
		owner = msg.sender;
		stakingToken = IERC20(_stakingToken);
		rewardsToken = IERC20(_rewardsToken);
	}

	/**
     * @notice Sets new reward distribution duration.
     * @dev Can only be changed after previous reward period finishes.
     */
	function setRewardsDuration(uint _duration) external onlyOwner {
		require(finishAt < block.timestamp, "reward duration not finished");
		duration = _duration;
	}

	/// @notice Supply the contract with reward tokens and define reward distribution.
	function notifyRewardAmount(uint _amount) external onlyOwner updateReward(address(0)) {
		if (block.timestamp > finishAt) {
			rewardRate = _amount / duration;
		} else {
			uint remainingRewards = rewardRate * (finishAt - block.timestamp);
			rewardRate = (remainingRewards + _amount) / duration;
		}

		require(rewardRate > 0, "reward rate = 0");
		require(
			rewardRate * duration <= rewardsToken.balanceOf(address(this)),
			"reward amount > balance"
		);

		finishAt = block.timestamp + duration;
		updatedAt = block.timestamp;
	}

	/// @notice Stake tokens and start earning rewards.
	function stake(uint _amount) external updateReward(msg.sender) {
		require(_amount > 0, "amount = 0");
		stakingToken.transferFrom(msg.sender, address(this), _amount);
		balanceOf[msg.sender] += _amount;
		totalSupply += _amount;
	}

	/// @notice Withdraw staked tokens. Rewards remain accumulated.
	function withdraw(uint _amount) external updateReward(msg.sender) {
		require(_amount > 0, "amount = 0");
		balanceOf[msg.sender] -= _amount;
		totalSupply -= _amount;
		stakingToken.transfer(msg.sender, _amount);
	}

	/// @notice Returns the timestamp up to which rewards should be calculated.
	function lastTimeRewardApplicable() public view returns (uint) {
		return _min(block.timestamp, finishAt);
	}

	 /**
     * @notice Returns accumulated reward-per-token at current state.
     * It grows over time and proportionally to rewardRate & staked supply.
     */
	function rewardPerToken() public view returns (uint) {
		if (totalSupply == 0) {
			return rewardPerTokenStored;
		}
		return rewardPerTokenStored + (rewardRate *
			(lastTimeRewardApplicable() - updatedAt) * 1e18
		) / totalSupply;
	}

	/// @notice Calculates total rewards earned by a user.
	function earned(address _account) public view returns (uint) {
		return (balanceOf[_account] *
			(rewardPerToken() - userRewardPerTokenPaid[_account])) / 1e18 + rewards[_account];
	}

	/// @notice Claim accumulated reward tokens.
	function getReward() external updateReward(msg.sender) {
		uint reward = rewards[msg.sender];
		if (reward > 0) {
			rewards[msg.sender] = 0;
			rewardsToken.transfer(msg.sender, reward);
		}
	}

	function _min(uint x, uint y) private pure returns (uint) {
		return x <= y ? x: y;
	}
}
