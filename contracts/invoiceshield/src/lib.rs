//! InvoiceShield — risk-gated invoice escrow (Soroban).
//!
//! STATUS: compiled and deployed on Stellar testnet; end-to-end proof
//! (deposit / lock / duplicate-hash rejection / release / dispute /
//! arbiter resolve) in `evidence/soroban-testnet.json`. The classic
//! claimable-balance escrow in `src/escrow.ts` remains as a second rail.
//! This contract adds what claimable balances cannot: an arbiter
//! dispute path and on-chain verdict attestation.
//!
//! Flow: funder `deposit`s the risk-approved advance amount against an
//! invoice hash + verdict; beneficiary `release`s after the lock time;
//! funder `refund`s after the reclaim time if unreleased; either party
//! can `dispute`, freezing release until the arbiter `resolve`s.
#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, token, Address, BytesN, Env,
};

#[derive(Clone)]
#[contracttype]
pub enum Verdict {
    Accept,
    Haircut,
    Convert,
    // Reject is never stored: rejected invoices get no escrow at all.
}

#[derive(Clone)]
#[contracttype]
pub struct Escrow {
    pub funder: Address,
    pub beneficiary: Address,
    pub arbiter: Address,
    pub token: Address,
    pub amount: i128,
    pub invoice_hash: BytesN<32>,
    pub verdict: Verdict,
    pub score: u32,
    pub release_after: u64,
    pub reclaim_after: u64,
    pub disputed: bool,
    pub settled: bool,
}

#[derive(Clone)]
#[contracttype]
pub enum DataKey {
    Escrow(u64),
    NextId,
    InvoiceSeen(BytesN<32>),
}

#[contract]
pub struct InvoiceShield;

#[contractimpl]
impl InvoiceShield {
    pub fn deposit(
        env: Env,
        funder: Address,
        beneficiary: Address,
        arbiter: Address,
        token: Address,
        amount: i128,
        invoice_hash: BytesN<32>,
        verdict: Verdict,
        score: u32,
        release_after: u64,
        reclaim_after: u64,
    ) -> u64 {
        funder.require_auth();
        assert!(amount > 0, "amount must be positive");
        assert!(reclaim_after > release_after, "reclaim must follow release");
        // Double-financing guard: one escrow per invoice hash, ever.
        let seen_key = DataKey::InvoiceSeen(invoice_hash.clone());
        assert!(!env.storage().persistent().has(&seen_key), "invoice already escrowed");

        token::Client::new(&env, &token).transfer(
            &funder,
            &env.current_contract_address(),
            &amount,
        );

        let id: u64 = env.storage().instance().get(&DataKey::NextId).unwrap_or(0);
        env.storage().instance().set(&DataKey::NextId, &(id + 1));
        env.storage().persistent().set(&seen_key, &id);
        env.storage().persistent().set(
            &DataKey::Escrow(id),
            &Escrow {
                funder, beneficiary, arbiter, token, amount, invoice_hash,
                verdict, score, release_after, reclaim_after,
                disputed: false, settled: false,
            },
        );
        id
    }

    pub fn release(env: Env, id: u64) {
        let mut e = Self::load(&env, id);
        e.beneficiary.require_auth();
        assert!(!e.settled && !e.disputed, "not releasable");
        assert!(env.ledger().timestamp() >= e.release_after, "still locked");
        e.settled = true;
        Self::save(&env, id, &e);
        token::Client::new(&env, &e.token).transfer(
            &env.current_contract_address(), &e.beneficiary, &e.amount,
        );
    }

    pub fn refund(env: Env, id: u64) {
        let mut e = Self::load(&env, id);
        e.funder.require_auth();
        assert!(!e.settled && !e.disputed, "not refundable");
        assert!(env.ledger().timestamp() >= e.reclaim_after, "reclaim window not open");
        e.settled = true;
        Self::save(&env, id, &e);
        token::Client::new(&env, &e.token).transfer(
            &env.current_contract_address(), &e.funder, &e.amount,
        );
    }

    pub fn dispute(env: Env, id: u64, caller: Address) {
        caller.require_auth();
        let mut e = Self::load(&env, id);
        assert!(caller == e.funder || caller == e.beneficiary, "party only");
        assert!(!e.settled, "already settled");
        e.disputed = true;
        Self::save(&env, id, &e);
    }

    /// Arbiter splits the escrow: `beneficiary_bps` of amount to the
    /// beneficiary, remainder back to the funder.
    pub fn resolve(env: Env, id: u64, beneficiary_bps: u32) {
        let mut e = Self::load(&env, id);
        e.arbiter.require_auth();
        assert!(e.disputed && !e.settled, "no open dispute");
        assert!(beneficiary_bps <= 10_000, "bps out of range");
        e.settled = true;
        e.disputed = false;
        Self::save(&env, id, &e);
        let client = token::Client::new(&env, &e.token);
        let to_beneficiary = e.amount * beneficiary_bps as i128 / 10_000;
        if to_beneficiary > 0 {
            client.transfer(&env.current_contract_address(), &e.beneficiary, &to_beneficiary);
        }
        let to_funder = e.amount - to_beneficiary;
        if to_funder > 0 {
            client.transfer(&env.current_contract_address(), &e.funder, &to_funder);
        }
    }

    pub fn get(env: Env, id: u64) -> Escrow {
        Self::load(&env, id)
    }

    fn load(env: &Env, id: u64) -> Escrow {
        env.storage().persistent().get(&DataKey::Escrow(id)).expect("unknown escrow")
    }
    fn save(env: &Env, id: u64, e: &Escrow) {
        env.storage().persistent().set(&DataKey::Escrow(id), e);
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::{Address as _, Ledger as _};
    use soroban_sdk::{token, Address, BytesN, Env};

    struct Fixture {
        env: Env,
        client: InvoiceShieldClient<'static>,
        tok: Address,
        funder: Address,
        beneficiary: Address,
        arbiter: Address,
    }

    fn setup() -> Fixture {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(1_000);
        let contract_id = env.register_contract(None, InvoiceShield);
        let client = InvoiceShieldClient::new(&env, &contract_id);
        let admin = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(admin);
        let tok = sac.address();
        let funder = Address::generate(&env);
        token::StellarAssetClient::new(&env, &tok).mint(&funder, &1_000_000);
        Fixture {
            env,
            client,
            tok,
            funder,
            beneficiary: Address::generate(&Env::default()),
            arbiter: Address::generate(&Env::default()),
        }
    }

    fn hash(env: &Env, b: u8) -> BytesN<32> {
        BytesN::from_array(env, &[b; 32])
    }

    #[test]
    fn deposit_then_release_after_lock() {
        let f = setup();
        let id = f.client.deposit(
            &f.funder, &f.beneficiary, &f.arbiter, &f.tok, &250_000,
            &hash(&f.env, 1), &Verdict::Accept, &9741, &1_100, &2_000,
        );
        assert_eq!(id, 0);
        // Still locked at t=1000.
        assert!(f.client.try_release(&id).is_err());
        f.env.ledger().set_timestamp(1_100);
        f.client.release(&id);
        assert_eq!(token::Client::new(&f.env, &f.tok).balance(&f.beneficiary), 250_000);
        // Settled escrows cannot release twice.
        assert!(f.client.try_release(&id).is_err());
    }

    #[test]
    fn duplicate_invoice_hash_rejected() {
        let f = setup();
        let h = hash(&f.env, 2);
        f.client.deposit(
            &f.funder, &f.beneficiary, &f.arbiter, &f.tok, &100_000,
            &h, &Verdict::Haircut, &7153, &1_100, &2_000,
        );
        assert!(f.client.try_deposit(
            &f.funder, &f.beneficiary, &f.arbiter, &f.tok, &100_000,
            &h, &Verdict::Haircut, &7153, &1_100, &2_000,
        ).is_err());
    }

    #[test]
    fn dispute_freezes_and_arbiter_splits() {
        let f = setup();
        let id = f.client.deposit(
            &f.funder, &f.beneficiary, &f.arbiter, &f.tok, &100_000,
            &hash(&f.env, 3), &Verdict::Convert, &5214, &1_100, &2_000,
        );
        f.client.dispute(&id, &f.funder);
        f.env.ledger().set_timestamp(1_500);
        assert!(f.client.try_release(&id).is_err());
        f.client.resolve(&id, &7000);
        assert_eq!(token::Client::new(&f.env, &f.tok).balance(&f.beneficiary), 70_000);
        assert_eq!(token::Client::new(&f.env, &f.tok).balance(&f.funder), 930_000);
    }

    #[test]
    fn refund_after_reclaim_window() {
        let f = setup();
        let id = f.client.deposit(
            &f.funder, &f.beneficiary, &f.arbiter, &f.tok, &50_000,
            &hash(&f.env, 4), &Verdict::Accept, &9000, &1_100, &2_000,
        );
        assert!(f.client.try_refund(&id).is_err());
        f.env.ledger().set_timestamp(2_000);
        f.client.refund(&id);
        assert_eq!(token::Client::new(&f.env, &f.tok).balance(&f.funder), 1_000_000);
    }
}
