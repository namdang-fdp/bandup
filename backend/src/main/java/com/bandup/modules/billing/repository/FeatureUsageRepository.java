package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.FeatureUsage;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface FeatureUsageRepository extends JpaRepository<FeatureUsage, UUID> {
    Optional<FeatureUsage> findByUserIdAndFeatureCodeAndPeriodStart(
            UUID userId, String featureCode, Instant periodStart);
}
