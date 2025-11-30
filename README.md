# Staking Rewards Smart Contract (Hardhat v3 + viem)

This project implements and tests a classic **staking rewards smart contract**, written in Solidity and verified using the Hardhat v3 toolchain with viem.

The system allows users to stake ERC-20 tokens and receive reward tokens over time. The longer the stake remains, the more rewards accumulate.

---

## 🚀 Features

- Stake ERC-20 tokens
- Withdraw staked tokens
- Claim accumulated rewards
- Reward distribution based on time and stake proportion
- Owner-only reward configuration
- Fully tested using Hardhat + viem
- Includes a custom ERC-20 mock token for testing

---

## ▶ Example Reward Flow
1. Owner configures reward duration
2. Owner transfers reward tokens to the contract
3. User stakes tokens
4. Time advances
5. User calls getReward()
6. Rewards are transferred to the user

---

## 🧱 Tech Stack

- Solidity `^0.8.30`
- Hardhat `v3`
- TypeScript
- viem
