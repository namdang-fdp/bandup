package com.bandup.modules.control.enumType;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

/** The names are those of ControlApi. */
@Getter
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public enum Setting {
    /** What a month may cost before the warnings at 50, 80 and 100 percent. Stops nothing. */
    AI_BUDGET_USD(0, 10_000, false, false),
    /** From here on no new AI work until next month. */
    AI_CAP_USD(0, 10_000, false, true),
    AI_DAY_USD(0, 1_000, false, false),
    AI_DAY_PACKAGES_USD(0, 1_000, false, false),
    /** What Tom may cost in one day, everybody together. */
    TOM_DAY_USD(0, 1_000, false, false),
    FREE_WRITING_DAY(0, 10_000, true, false),
    FREE_SPEAKING_DAY(0, 10_000, true, false),
    FREE_IMPORT_DAY(0, 10_000, true, false),
    CALL_VIDEO_GB(0, 100_000, true, false),
    CALL_AUDIO_GB(0, 100_000, true, false),
    USD_VND(1_000, 1_000_000, true, false),
    ALERT_CALL_PERCENT(1, 100, true, false),
    /** What a month may take of the free Azure Speech key. Other projects use it too. */
    SPEECH_HOURS(1, 1_000, false, false),
    /** What a month may cost on the paid key. Zero: it is never used. */
    SPEECH_PAID_USD(0, 10_000, false, false),
    /** From here on repeated sentences may not use the paid key. */
    SPEECH_PAID_SHADOWING_USD(0, 10_000, false, false),
    /** From here on new sessions of the free plan may not use the paid key. */
    SPEECH_PAID_FREE_USD(0, 10_000, false, false),
    ALERT_SPEECH_PERCENT(1, 100, true, false),
    ALERT_ERRORS(1, 100_000, true, false),
    ALERT_SLOW_MS(100, 60_000, true, false),
    ALERT_SIGN_INS(1, 100_000, true, false),
    ALERT_JOBS(1, 100_000, true, false);

    int min;
    int max;
    boolean whole;

    /** Empty means no limit. */
    boolean optional;

    public boolean accepts(BigDecimal amount) {
        if (amount == null) return optional;
        return amount.compareTo(BigDecimal.valueOf(min)) >= 0
                && amount.compareTo(BigDecimal.valueOf(max)) <= 0
                && amount.stripTrailingZeros().scale() <= (whole ? 0 : 2);
    }
}
