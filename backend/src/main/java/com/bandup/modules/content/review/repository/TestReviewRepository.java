package com.bandup.modules.content.review.repository;

import com.bandup.modules.content.review.entity.TestReview;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface TestReviewRepository extends JpaRepository<TestReview, UUID> {
    List<TestReview> findByTestIdOrderById(UUID testId);
}
