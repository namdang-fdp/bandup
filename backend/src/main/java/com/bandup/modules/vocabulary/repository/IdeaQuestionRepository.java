package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.IdeaQuestion;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface IdeaQuestionRepository extends JpaRepository<IdeaQuestion, UUID> {
    List<IdeaQuestion> findAllByOrderByPosition();
}
