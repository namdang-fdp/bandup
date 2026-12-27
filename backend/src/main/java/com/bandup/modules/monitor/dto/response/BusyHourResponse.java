package com.bandup.modules.monitor.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record BusyHourResponse(
        @Schema(description = "1 is Monday") int weekday,
        @Schema(description = "0 to 23, in Vietnam") int hour,
        @Schema(description = "People on the site, all weeks together") long people) {}
