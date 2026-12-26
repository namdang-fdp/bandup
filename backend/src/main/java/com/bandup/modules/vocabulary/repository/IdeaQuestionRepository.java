package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.IdeaQuestion;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IdeaQuestionRepository extends JpaRepository<IdeaQuestion, UUID> {
    List<IdeaQuestion> findAllByOrderByPosition();

    /** Whoever adds questions locks the first one, so that they take turns. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<IdeaQuestion> findFirstByOrderByPosition();
}
