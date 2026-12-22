package com.bandup.modules.identity.policy;

import com.bandup.common.security.AdminAccess;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** When the ADMIN role may be used, and who receives it first. */
@Component
public class AdminAccessPolicy {
    private static final Duration MAX_SESSION_AGE = Duration.ofHours(12);

    private final String initialEmail;
    private final boolean mfaRequired;

    public AdminAccessPolicy(
            @Value("${bandup.admin.initial-email}") String initialEmail,
            @Value("${bandup.admin.mfa-required}") boolean mfaRequired,
            @Value("${bandup.auth.app-url}") String appUrl) {
        if (!mfaRequired && appUrl.startsWith("https://")) {
            throw new IllegalStateException("ADMIN_MFA_REQUIRED=false is for local use only");
        }
        this.initialEmail = initialEmail.strip();
        this.mfaRequired = mfaRequired;
    }

    /** signedInAt is the sign-in time; renewing a session does not move it. */
    public AdminAccess evaluate(Instant signedInAt, boolean mfa, Instant now) {
        if (mfaRequired && !mfa) return AdminAccess.MFA_REQUIRED;
        return now.isBefore(signedInAt.plus(MAX_SESSION_AGE))
                ? AdminAccess.GRANTED
                : AdminAccess.REAUTH_REQUIRED;
    }

    public boolean isInitialAdmin(String email) {
        return !initialEmail.isEmpty() && initialEmail.equalsIgnoreCase(email);
    }
}
