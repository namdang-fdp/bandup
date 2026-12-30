package com.bandup.infrastructure.ai;

import lombok.AccessLevel;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Which keys of Azure Speech a learner may use now. ai-service takes the one that is free. None
 * means that speech is off until next month.
 *
 * <p>A speaking session that has begun may end, so the bill can end above the limit by what the
 * open rooms still cost.
 */
@Component
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeechGate {
    /** Nobody spends money without knowing how much is spent already. */
    private static final SpeechUse UNKNOWN = new SpeechUse(0, BigDecimal.valueOf(Long.MAX_VALUE));

    SpeechLimit limit;
    MonthlyReading<SpeechUse> used;

    public SpeechGate(AiServiceAdapter ai, SpeechLimit limit) {
        this.limit = limit;
        used = new MonthlyReading<>(now -> SpeechUse.of(ai, now), UNKNOWN);
    }

    /** For one sentence that is repeated. */
    public List<SpeechAccount> shadowing() {
        return accounts(limit.paidShadowingUsd().min(limit.paidUsd()));
    }

    /** For a new speaking session. */
    public List<SpeechAccount> rooms() {
        return accounts(limit.paidUsd());
    }

    /** For a new speaking session of the free plan. */
    public List<SpeechAccount> trials() {
        return accounts(limit.paidFreeUsd().min(limit.paidUsd()));
    }

    private List<SpeechAccount> accounts(BigDecimal most) {
        var now = used.get(Instant.now());
        var allowed = new ArrayList<SpeechAccount>();
        if (now.freeUnder(limit.freeHours())) allowed.add(SpeechAccount.FREE);
        if (now.paidUsd().compareTo(most) < 0) allowed.add(SpeechAccount.PAID);
        return List.copyOf(allowed);
    }
}
