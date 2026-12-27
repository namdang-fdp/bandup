package com.bandup.modules.monitor.policy;

import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.AiServiceAdapter;

import java.time.Instant;

/** The free part of Azure Speech is counted in seconds of sound and costs nothing in the ledger. */
public final class SpeechPolicy {
    private static final String PROVIDER = "azure-speech";
    private static final String UNIT = "SECOND";

    private SpeechPolicy() {}

    /** Of this Vietnamese month. */
    public static long seconds(AiServiceAdapter ai, Instant now) {
        return ai.usage(AiGate.startOfMonth(now), now, null).stream()
                .filter(row -> row.provider().equals(PROVIDER) && row.unit().equals(UNIT))
                .mapToLong(AiServiceAdapter.Usage::inputQuantity)
                .sum();
    }
}
