package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.IdeaQuestion;
import com.bandup.modules.vocabulary.enumType.IdeaQuestionStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IdeaQuestionRepository extends JpaRepository<IdeaQuestion, UUID> {
    List<IdeaQuestion> findByStatusOrderByPosition(IdeaQuestionStatus status);

    /** What learners may answer. */
    Optional<IdeaQuestion> findByIdAndStatus(UUID id, IdeaQuestionStatus status);

    Optional<IdeaQuestion> findFirstByOrderByPositionDesc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<IdeaQuestion> findLockedById(UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<IdeaQuestion> findLockedByIntakeItemId(UUID intakeItemId);

    boolean existsByIntakeItemId(UUID intakeItemId);

    List<IdeaQuestion> findByIntakeItemIdIn(Collection<UUID> intakeItemIds);

    /** Whoever adds questions locks the first one, so that they take turns. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<IdeaQuestion> findFirstByOrderByPosition();
}
