"""Wallet & Royal Coins credit/debit service."""

from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.loyalty_design import CoinTransaction, Wallet, WalletTransaction


def ensure_wallet(db: Session, user_id: str) -> Wallet:
    """Return existing wallet or create an empty one for the user."""
    wallet = db.query(Wallet).filter(Wallet.user_id == user_id).first()
    if not wallet:
        wallet = Wallet(user_id=user_id, balance=0.0, coin_balance=0)
        db.add(wallet)
        db.flush()
    return wallet


def credit_wallet(
    db: Session,
    user_id: str,
    amount: float,
    label: str,
    reference_id: str | None = None,
) -> Wallet:
    """Credit funds to user wallet and log a WalletTransaction."""
    wallet = ensure_wallet(db, user_id)
    amt = round(float(amount), 2)
    if amt <= 0:
        return wallet
    wallet.balance = round(wallet.balance + amt, 2)
    db.add(
        WalletTransaction(
            wallet_id=wallet.id,
            user_id=user_id,
            txn_type="CREDIT",
            amount=amt,
            label=label,
            reference_id=reference_id,
        )
    )
    return wallet


def debit_wallet(
    db: Session,
    user_id: str,
    amount: float,
    label: str,
    reference_id: str | None = None,
) -> Wallet:
    """Debit funds from user wallet if sufficient balance exists."""
    wallet = ensure_wallet(db, user_id)
    amt = round(float(amount), 2)
    if amt <= 0:
        return wallet
    if wallet.balance < amt:
        raise HTTPException(status_code=400, detail="Insufficient wallet balance")
    wallet.balance = round(wallet.balance - amt, 2)
    db.add(
        WalletTransaction(
            wallet_id=wallet.id,
            user_id=user_id,
            txn_type="DEBIT",
            amount=amt,
            label=label,
            reference_id=reference_id,
        )
    )
    return wallet


def credit_coins(
    db: Session,
    user_id: str,
    coins: int,
    label: str,
    reference_id: str | None = None,
) -> Wallet:
    """Award Royal reward coins and record a CoinTransaction."""
    wallet = ensure_wallet(db, user_id)
    count = int(coins)
    if count <= 0:
        return wallet
    wallet.coin_balance += count
    db.add(
        CoinTransaction(
            user_id=user_id,
            txn_type="EARN",
            coins=count,
            label=label,
            reference_id=reference_id,
        )
    )
    return wallet


def spend_coins(
    db: Session,
    user_id: str,
    coins: int,
    label: str,
    reference_id: str | None = None,
) -> Wallet:
    """Spend Royal reward coins and record a CoinTransaction."""
    wallet = ensure_wallet(db, user_id)
    count = int(coins)
    if count <= 0:
        raise HTTPException(status_code=400, detail="Coins must be positive")
    if wallet.coin_balance < count:
        raise HTTPException(status_code=400, detail="Insufficient Royal Coins balance")
    wallet.coin_balance -= count
    db.add(
        CoinTransaction(
            user_id=user_id,
            txn_type="SPEND",
            coins=count,
            label=label,
            reference_id=reference_id,
        )
    )
    return wallet
