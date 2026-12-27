package com.bandup.infrastructure.ai;

import java.math.BigDecimal;
import java.util.Optional;

/** What a month of AI may cost at most. Empty: no limit. */
public interface AiLimit {
    Optional<BigDecimal> monthlyUsd();
}
