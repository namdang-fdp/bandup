package com.bandup.modules.content.api;

import com.bandup.modules.content.api.dto.AudioClip;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.content.api.dto.TestPaper;
import com.bandup.modules.content.api.dto.WritingTask;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Tests for the modules that use them. Only published and archived ones exist here, any other id is
 * NOT_FOUND. They never change, so an id always means the same questions and answers.
 */
public interface ContentApi {
    TestOutline outline(UUID testId);

    /**
     * The chosen parts without answers. Callers must first check that the learner started them. Ids
     * of other tests are ignored.
     */
    TestPaper paper(UUID testId, Set<UUID> sectionIds);

    /** Answers, explanations and transcripts. Learners may see them only after submitting. */
    TestKey key(UUID testId);

    /** One question of the test, to have the answer graded. */
    WritingTask writingTask(UUID testId, UUID questionId);

    /** Unknown ids are absent from the result. */
    Map<UUID, String> titles(Collection<UUID> testIds);

    /** Listening audio that has a transcript, in the order of the paper. */
    List<AudioClip> clips(UUID testId);
}
