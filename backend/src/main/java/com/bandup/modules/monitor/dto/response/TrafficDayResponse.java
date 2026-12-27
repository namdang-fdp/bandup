package com.bandup.modules.monitor.dto.response;

import java.time.LocalDate;

public record TrafficDayResponse(
        LocalDate day,
        long people,
        long joined,
        long visits,
        long seconds,
        long calls,
        long failed) {}
