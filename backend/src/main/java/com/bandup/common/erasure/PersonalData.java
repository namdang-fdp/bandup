package com.bandup.common.erasure;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * What one part of the system keeps about people. Each module implements it for its own schema, so
 * identity can delete an account without knowing any of them. What happens to which column is
 * written in docs/architecture/personal-data.md.
 */
public interface PersonalData {
    /**
     * Every part, in the order they are erased: whoever reads a module goes before that module, and
     * the account itself goes last. The first one makes sure nothing brings the rows back.
     */
    List<String> ORDER =
            List.of(
                    "platform",
                    "room",
                    "community",
                    "engagement",
                    "analytics",
                    "practice",
                    "vocabulary",
                    "content",
                    "intake",
                    "town",
                    "monitor",
                    "control",
                    "billing",
                    "ai",
                    "auth",
                    "identity");

    /** One name of {@link #ORDER}. */
    String part();

    /** What an administrator sees before deciding, by the name of what is counted. */
    Map<String, Long> count(UUID userId);

    /**
     * Deletes or anonymises everything of this person and nothing of anybody else. Never called in
     * a transaction, and called again after a failure: a second time must change nothing more.
     */
    void erase(UUID userId);
}
