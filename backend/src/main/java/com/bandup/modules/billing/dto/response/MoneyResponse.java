package com.bandup.modules.billing.dto.response;

import java.time.LocalDate;
import java.util.List;

/**
 * @param days Vietnamese days without gaps; a refund counts on the day it was recorded
 * @param plans people with a running paid plan
 * @param problems orders somebody has to look at
 */
public record MoneyResponse(List<MoneyDay> days, List<PlanPeople> plans, long problems) {
    public record MoneyDay(LocalDate day, long paidVnd, long refundedVnd, int orders) {}

    /** Gifts are plans an administrator granted. */
    public record PlanPeople(String planCode, String planName, long paid, long gifts) {}
}
