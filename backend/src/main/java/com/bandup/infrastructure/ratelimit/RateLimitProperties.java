package com.bandup.infrastructure.ratelimit;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** Limits on every API request. Modules declare stricter ones for costly actions. */
@Validated
@ConfigurationProperties("bandup.rate-limit")
public record RateLimitProperties(
        @Valid @NotNull Threshold anonymous, @Valid @NotNull Threshold user) {
    public record Threshold(@Positive int perMinute, @Positive int perDay) {
        public RateLimit named(String name) {
            return new RateLimit(name, perMinute, perDay);
        }
    }
}
