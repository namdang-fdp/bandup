package com.bandup.modules.content.api;

import com.bandup.modules.content.api.dto.ClipMedia;
import com.bandup.modules.content.api.dto.ExamPaper;
import com.bandup.modules.content.api.dto.FlagReceipt;
import com.bandup.modules.content.api.dto.ListeningClip;
import com.bandup.modules.content.api.dto.ListeningSource;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.api.dto.TestName;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.content.api.dto.TestPaper;
import com.bandup.modules.content.api.dto.WritingTask;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Tests for the modules that use them. Only published and archived ones exist here, any other id is
 * NOT_FOUND. Their questions and answers never change, so an id always means the same ones. Titles
 * and topics of parts may be corrected.
 */
public interface ContentApi {
    TestOutline outline(UUID testId);

    /**
     * The chosen parts without answers. Callers must first check that the learner started them. Ids
     * of other tests are ignored.
     */
    TestPaper paper(UUID testId, Set<UUID> sectionIds);

    /** The same for a mock exam: whoever asks decides when a recording may be heard. */
    ExamPaper examPaper(UUID testId, Set<UUID> sectionIds);

    /** Answers, explanations and transcripts. Learners may see them only after submitting. */
    TestKey key(UUID testId);

    /** One question of the test, to have the answer graded. */
    WritingTask writingTask(UUID testId, UUID questionId);

    /**
     * Tells reviewers what a learner found wrong with a question, or without one with the whole
     * test. The only write here. Callers must first check that the learner started the test, and
     * accept WRONG_ANSWER only after submitting. Gives the open report back when there is one.
     */
    FlagReceipt flag(UUID testId, UUID questionId, UUID reporterId, String reason, String note);

    /** Unknown ids are absent from the result. */
    Map<UUID, String> titles(Collection<UUID> testIds);

    /** Every published or archived test, oldest first. For jobs that look one up by its name. */
    List<TestName> testNames();

    /** False once the account of whoever made the test was deleted. */
    boolean exists(UUID testId);

    /**
     * This test and every published or archived version before and after it, oldest first. A new
     * version of a test has its own id.
     */
    List<UUID> versions(UUID testId);

    /**
     * For each id the version of that test learners can take now, itself when it is that one. Ids
     * of tests without one are absent.
     */
    Map<UUID, UUID> publishedVersions(Collection<UUID> testIds);

    /**
     * Refuses with TEST_UNDER_EXAM while this learner is taking any version of the test as a mock
     * exam. For everything that shows answers, or questions the learner has not reached.
     */
    void checkExamSeal(UUID userId, UUID testId);

    /** Whether {@link #checkExamSeal} would refuse, for a list where only one entry is affected. */
    boolean underExam(UUID userId, UUID testId);

    /** Like {@link #checkExamSeal}, until the speaking part of that exam is over too. */
    void checkSpeakingSeal(UUID userId, UUID testId);

    /** Every open test with a listening part and every published lesson. */
    List<ListeningSource> listeningSources();

    /** What has a transcript, in the order of the paper. Empty once the source is not open. */
    List<ListeningClip> listeningClips(UUID sourceId);

    /** For the learner's browser. NOT_FOUND once the source is not open. */
    ClipMedia clipMedia(UUID sourceId, UUID clipId);

    /**
     * For ai-service only, on the internal host, for ten minutes. Empty when the clip has several
     * files: one time axis cannot describe them.
     */
    Optional<String> clipMediaForAi(UUID sourceId, UUID clipId);

    /** Signed pictures by lesson id. Clips without one are absent. */
    Map<UUID, String> clipPosters(Collection<UUID> clipIds);
}
