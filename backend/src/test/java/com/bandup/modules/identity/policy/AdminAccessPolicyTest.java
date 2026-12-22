package com.bandup.modules.identity.policy;

import static com.bandup.common.security.AdminAccess.GRANTED;
import static com.bandup.common.security.AdminAccess.MFA_REQUIRED;
import static com.bandup.common.security.AdminAccess.REAUTH_REQUIRED;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;

class AdminAccessPolicyTest {
    static final Instant NOW = Instant.parse("2026-12-22T12:00:00Z");
    static final Instant FRESH = NOW.minus(Duration.ofHours(12)).plusSeconds(60);
    static final Instant OLD = NOW.minus(Duration.ofHours(12));

    static AdminAccessPolicy policy(String email, boolean mfa, String url) {
        return new AdminAccessPolicy(email, mfa, url);
    }

    @Test
    void requiresMfaFirstThenARecentSignIn() {
        var policy = policy("", true, "https://bandup.dorriss.com");
        assertThat(policy.evaluate(OLD, false, NOW)).isEqualTo(MFA_REQUIRED);
        assertThat(policy.evaluate(FRESH, false, NOW)).isEqualTo(MFA_REQUIRED);
        assertThat(policy.evaluate(FRESH, true, NOW)).isEqualTo(GRANTED);
        assertThat(policy.evaluate(OLD, true, NOW)).isEqualTo(REAUTH_REQUIRED);
    }

    @Test
    void localCanSkipMfaButNotTheAgeLimit() {
        var policy = policy("", false, "http://localhost:3000");
        assertThat(policy.evaluate(FRESH, false, NOW)).isEqualTo(GRANTED);
        assertThat(policy.evaluate(OLD, false, NOW)).isEqualTo(REAUTH_REQUIRED);
        assertThatThrownBy(() -> policy("", false, "https://bandup.dorriss.com"))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void matchesTheConfiguredEmailOnly() {
        var policy = policy(" Owner@Example.test ", true, "http://localhost:3000");
        assertThat(policy.isInitialAdmin("owner@example.test")).isTrue();
        assertThat(policy.isInitialAdmin("other@example.test")).isFalse();
        assertThat(policy("", true, "http://localhost:3000").isInitialAdmin("")).isFalse();
    }
}
