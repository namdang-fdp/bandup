package com.bandup.modules.content.review.repository;

import com.bandup.modules.content.review.entity.TestReview;
import com.bandup.modules.content.review.enumType.ReviewAction;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TestReviewRepository extends JpaRepository<TestReview, UUID> {
    List<TestReview> findByTestIdOrderById(UUID testId);

    List<TestReview> findByTestIdInAndActionOrderById(
            Collection<UUID> testIds, ReviewAction action);

    Optional<TestReview> findFirstByTestIdAndActionOrderByIdDesc(UUID testId, ReviewAction action);
}
