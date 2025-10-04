# Blockchain-Based-Crop-Insurance# 🌾 Blockchain-Based Crop Insurance

Welcome to a revolutionary way to protect farmers from unpredictable weather! This Web3 project uses the Stacks blockchain and Clarity smart contracts to provide automated, transparent crop insurance. Farmers can purchase policies, and payouts are triggered automatically based on verified weather events from trusted oracles—no more delays, disputes, or paperwork.

This solves the real-world problem of crop losses due to droughts, floods, or storms, where traditional insurance often fails due to slow claims processing and lack of trust. By leveraging blockchain, we ensure fair, instant payouts while reducing fraud and administrative costs.

## ✨ Features

🌧️ Automated payouts triggered by verified weather data  
💰 Premium payments in STX or custom tokens  
📊 Transparent policy tracking and claim history  
🔒 Secure oracle integration for real-time weather verification  
🤝 Pooling of funds from multiple insurers for liquidity  
⚖️ Dispute resolution mechanism for edge cases  
📈 Analytics for risk assessment and premium calculation  
🚫 Anti-fraud measures to prevent duplicate claims  

## 🛠 How It Works

**For Farmers**  
- Register your farm details and choose coverage.  
- Pay premiums into the insurance pool.  
- If a weather event (e.g., drought below rainfall threshold) is verified by the oracle, your payout is automatically released.  
- Track your policy and claims in real-time.  

**For Insurers/Providers**  
- Contribute to liquidity pools to underwrite policies.  
- Earn yields from premiums if no claims are triggered.  
- Monitor weather data and pool performance.  

**For Verifiers/Oracles**  
- Feed authenticated weather data into the system.  
- Trigger smart contract events based on predefined thresholds (e.g., rainfall < 50mm in a month).  

The system uses decentralized oracles (like Chainlink or custom Stacks integrations) to fetch weather data from sources such as NOAA or local sensors, ensuring tamper-proof triggers.

## 📜 Smart Contracts

This project involves 8 Clarity smart contracts for modularity, security, and scalability:  

1. **UserRegistry.clar**: Handles farmer and insurer registrations, storing profiles and KYC-like verifications.  
2. **PolicyCreator.clar**: Allows creation of insurance policies with customizable terms (e.g., crop type, coverage amount, duration).  
3. **PremiumPayment.clar**: Manages premium collections, escrow, and token transfers into liquidity pools.  
4. **WeatherOracle.clar**: Integrates with external oracles to receive and validate weather data events.  
5. **ClaimVerifier.clar**: Automatically checks claims against oracle data and policy terms to approve or reject.  
6. **PayoutDistributor.clar**: Executes payouts to farmers from the insurance pool upon verified claims.  
7. **DisputeResolver.clar**: Enables arbitration for disputed claims, involving multisig or DAO voting.  
8. **LiquidityPool.clar**: Manages pooled funds, yields for insurers, and risk calculations.  

Each contract is designed to interact seamlessly, with events emitted for transparency. Deploy them on the Stacks testnet first for testing!

## 🚀 Getting Started

1. Install the Clarinet toolkit for Clarity development.  
2. Clone this repo and deploy the contracts using `clarinet deploy`.  
3. Interact via the Stacks Wallet or custom frontend.  
4. Test with mock oracle data for weather simulations.  

Protect your harvest with blockchain—let's make farming resilient! 🚜