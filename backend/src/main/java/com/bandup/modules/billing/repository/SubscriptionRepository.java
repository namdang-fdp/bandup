package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.Subscription;
import com.bandup.modules.billing.enumType.SubscriptionStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SubscriptionRepository extends JpaRepository<Subscription, UUID> {
    @EntityGraph(attributePaths = "plan")
    Optional<Subscription> findByUserIdAndStatus(UUID userId, SubscriptionStatus status);

    @EntityGraph(attributePaths = "plan")
    List<Subscription> findByStatus(SubscriptionStatus status);

    @EntityGraph(attributePaths = "plan")
    List<Subscription> findByUserIdInAndStatus(Collection<UUID> userIds, SubscriptionStatus status);

    @EntityGraph(attributePaths = "plan")
    List<Subscription> findByStatusAndEndsAtBetween(
            SubscriptionStatus status, Instant from, Instant to);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Subscription> findLockedByUserIdAndStatus(UUID userId, SubscriptionStatus status);
}
