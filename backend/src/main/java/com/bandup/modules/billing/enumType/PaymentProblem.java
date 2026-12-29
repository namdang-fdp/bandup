package com.bandup.modules.billing.enumType;

/** Money that arrived but does not fit the order. */
public enum PaymentProblem {
    PAID_IN_PART,
    MISMATCH,
    /** Paid after the account was deleted. */
    BUYER_ERASED
}
