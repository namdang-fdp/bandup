package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.Subscription;
import com.bandup.modules.billing.enumType.SubscriptionStatus;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface SubscriptionRepository extends JpaRepository<Subscription, UUID> {
    @EntityGraph(attributePaths = "plan")
    Optional<Subscription> findByUserIdAndStatus(UUID userId, SubscriptionStatus status);
}
