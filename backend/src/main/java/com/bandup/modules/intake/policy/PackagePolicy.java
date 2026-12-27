package com.bandup.modules.intake.policy;

import com.bandup.infrastructure.ratelimit.RateLimit;

/** How much one sender may send. Sending the same package again does not count. */
public final class PackagePolicy {
    private static final RateLimit PACKAGES = new RateLimit("intake-package", 20, 20);
    private static final RateLimit BULK_PACKAGES = new RateLimit("intake-package-bulk", 60, 500);

    /** Compares every question with the published ones, and stores nothing that could count. */
    public static final RateLimit CHECKS = new RateLimit("intake-check", 20, 500);

    /** Each one is checked like a new item. */
    public static final RateLimit EDITS = new RateLimit("intake-edit", 30, 1000);

    private PackagePolicy() {}

    public static int items(boolean bulk) {
        return bulk ? 200 : 20;
    }

    public static RateLimit packages(boolean bulk) {
        return bulk ? BULK_PACKAGES : PACKAGES;
    }
}
