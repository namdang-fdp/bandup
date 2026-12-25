package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.ReviewLog;
import com.bandup.modules.vocabulary.entity.ReviewState;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ReviewLogRepository extends JpaRepository<ReviewLog, UUID> {
    List<ReviewLog> findByReviewStateInAndAnswerIdIn(
            Collection<ReviewState> states, Collection<UUID> answerIds);

    /** In the order in which they were counted. */
    List<ReviewLog> findByReviewStateInOrderById(Collection<ReviewState> states);
}
