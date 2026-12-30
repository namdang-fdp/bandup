package com.bandup.modules.control.api;

import com.bandup.modules.control.api.dto.Announcement;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * What the administrators decided. Ask before taking on new work, never in the middle of it, so
 * that switching something off loses nobody's work. Every call reads the database: a decision holds
 * from the next request on, and when it cannot be read the request fails.
 */
public interface ControlApi {
    String ROOMS = "ROOMS";
    String CALLS = "CALLS";
    String ALLEY = "ALLEY";
    String SPEAKING_ROOM = "SPEAKING_ROOM";
    String WRITING_GRADING = "WRITING_GRADING";
    String IDEA_FEEDBACK = "IDEA_FEEDBACK";
    String SHADOWING = "SHADOWING";
    String TEST_IMPORT = "TEST_IMPORT";
    String TEST_GENERATION = "TEST_GENERATION";
    String TRANSCRIPT_DRAFT = "TRANSCRIPT_DRAFT";
    String WORD_MEANINGS = "WORD_MEANINGS";

    /** Talking with Tom, the guest of the café in the alley. */
    String TOM = "TOM";

    /** Starting a whole test. An exam under way goes on, with its speaking part. */
    String MOCK_EXAM = "MOCK_EXAM";

    /** All AI at once. The features above that use it are closed with it. */
    String AI = "AI";

    String SIGN_UP = "SIGN_UP";

    String AI_BUDGET_USD = "AI_BUDGET_USD";
    String AI_CAP_USD = "AI_CAP_USD";
    String AI_DAY_USD = "AI_DAY_USD";
    String AI_DAY_PACKAGES_USD = "AI_DAY_PACKAGES_USD";
    String TOM_DAY_USD = "TOM_DAY_USD";
    String FREE_WRITING_DAY = "FREE_WRITING_DAY";
    String FREE_SPEAKING_DAY = "FREE_SPEAKING_DAY";
    String FREE_IMPORT_DAY = "FREE_IMPORT_DAY";
    String CALL_VIDEO_GB = "CALL_VIDEO_GB";
    String CALL_AUDIO_GB = "CALL_AUDIO_GB";
    String ALERT_CALL_PERCENT = "ALERT_CALL_PERCENT";
    String SPEECH_HOURS = "SPEECH_HOURS";
    String SPEECH_PAID_USD = "SPEECH_PAID_USD";
    String SPEECH_PAID_SHADOWING_USD = "SPEECH_PAID_SHADOWING_USD";
    String SPEECH_PAID_FREE_USD = "SPEECH_PAID_FREE_USD";
    String ALERT_SPEECH_PERCENT = "ALERT_SPEECH_PERCENT";
    String ALERT_ERRORS = "ALERT_ERRORS";
    String ALERT_SLOW_MS = "ALERT_SLOW_MS";
    String ALERT_SIGN_INS = "ALERT_SIGN_INS";
    String ALERT_JOBS = "ALERT_JOBS";

    /** May this person start something new with the feature? */
    boolean open(String feature, UUID userId);

    /** Is it open to at least one person? For work that belongs to nobody, such as a clock. */
    boolean running(String feature);

    /** Everything open to this person. */
    Set<String> openTo(UUID userId);

    /** Empty: no limit. */
    Optional<BigDecimal> amount(String setting);

    Optional<Announcement> announcement();

    /**
     * Notes what an administrator did, in the caller's transaction. No personal data in the detail:
     * the row stays when the account goes.
     */
    void record(UUID actorId, String action, UUID targetId, String detail);
}
