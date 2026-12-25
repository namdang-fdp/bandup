package com.bandup.modules.identity.policy;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.regex.Pattern;

/** Which addresses /u/{handle} a learner may take, and how often they may change theirs. */
@Component
public class HandlePolicy {
    /** The length comes first, so a very long value fails before the groups are tried. */
    public static final String FORMAT = "(?=.{3,30}$)[a-z0-9]+(-[a-z0-9]+)*";

    private static final Duration CHANGE_EVERY = Duration.ofDays(30);

    /** Names that would pass for the people who run BandUp, or for a part of the site. */
    private static final Pattern RESERVED =
            Pattern.compile(
                    ".*(bandup|band-up).*|me|null|undefined|settings|privacy"
                            + "|(.*-)?(admin|administrator|mod|moderator|official|staff"
                            + "|support|help|system|root|security|quantri|quan-tri"
                            + "|quantrivien|hotro|ho-tro)(-.*)?");

    public boolean isWellFormed(String handle) {
        return handle.matches(FORMAT);
    }

    public boolean isReserved(String handle) {
        return RESERVED.matcher(handle).matches();
    }

    /**
     * Null when it can change now. The first correction is free: changedAt stays null until then.
     */
    public Instant changeableAt(Instant changedAt, Instant now) {
        if (changedAt == null) return null;
        Instant next = changedAt.plus(CHANGE_EVERY);
        return now.isBefore(next) ? next : null;
    }
}
