package com.bandup.infrastructure.ai;

import java.math.BigDecimal;

/** How much of Azure Speech a month may take. */
public interface SpeechLimit {
    /** Of the free key. */
    BigDecimal freeHours();

    /** On the paid key, by everybody. Zero: it is never used. */
    BigDecimal paidUsd();

    /** From here on the rest is kept for the speaking room. */
    BigDecimal paidShadowingUsd();

    /** From here on the rest is kept for the rooms of those who pay. */
    BigDecimal paidFreeUsd();
}
