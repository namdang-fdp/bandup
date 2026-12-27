package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.dto.request.AddIdeaQuestionsRequest;
import com.bandup.modules.vocabulary.dto.response.IdeaOverviewResponse;
import com.bandup.modules.vocabulary.dto.response.ManagedIdeaQuestionResponse;

import java.util.List;
import java.util.UUID;

/** Which questions learners can answer. Callers check the idea:manage permission. */
public interface IdeaQuestionService {
    /** Learners see them at once. Skips those they see already and returns the others. */
    List<IdeaOverviewResponse.Question> add(AddIdeaQuestionsRequest request);

    /** Only while nobody has answered it. */
    void delete(UUID questionId);

    ManagedIdeaQuestionResponse get(UUID questionId);

    /** Whatever it was before. Does nothing when learners see it already. */
    void publish(UUID questionId);

    /** Learners no longer see it, and can still read what they answered. */
    void archive(UUID questionId);
}
