package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.SubmittedCard;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SubmittedCardRepository extends JpaRepository<SubmittedCard, UUID> {
    /** In the order of the deck. */
    List<SubmittedCard> findBySubmissionIdOrderById(UUID submissionId);
}
