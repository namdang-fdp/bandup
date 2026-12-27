package com.bandup.modules.monitor.policy;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/** Days and months of the numbers are those of the owner. */
public final class VietnamPolicy {
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private VietnamPolicy() {}

    public static LocalDate day(Instant at) {
        return LocalDate.ofInstant(at, ZONE);
    }

    public static Instant start(LocalDate day) {
        return day.atStartOfDay(ZONE).toInstant();
    }

    /** Refuses windows that are upside down or longer than {@code most} days. */
    public static void check(LocalDate from, LocalDate to, int most) {
        if (from.isAfter(to) || from.plusDays(most).isBefore(to))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
    }
}
