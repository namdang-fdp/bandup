package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.PaymentOrder;
import com.bandup.modules.billing.enumType.OrderStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface PaymentOrderRepository extends JpaRepository<PaymentOrder, UUID> {
    @EntityGraph(attributePaths = "plan")
    Optional<PaymentOrder> findByIdAndUserId(UUID id, UUID userId);

    @EntityGraph(attributePaths = "plan")
    Page<PaymentOrder> findByUserIdOrderByIdDesc(UUID userId, Pageable page);

    /** Newest first. A missing filter matches every order. */
    @EntityGraph(attributePaths = "plan")
    @Query(
            """
            SELECT o FROM PaymentOrder o
            WHERE (:status IS NULL OR o.status = :status)
              AND (:orderCode IS NULL OR o.orderCode = :orderCode)
            ORDER BY o.id DESC
            """)
    Page<PaymentOrder> search(OrderStatus status, Long orderCode, Pageable page);

    /** An order the buyer can still pay, so asking twice does not make two. */
    @EntityGraph(attributePaths = "plan")
    Optional<PaymentOrder>
            findFirstByUserIdAndPlanIdAndAmountVndAndStatusAndCheckoutUrlNotNullAndExpiresAtAfterOrderByIdDesc(
                    UUID userId, UUID planId, long amountVnd, OrderStatus status, Instant now);

    Optional<PaymentOrder> findByOrderCode(long orderCode);

    List<PaymentOrder> findByStatusAndCreatedAtBeforeOrderByCreatedAt(
            OrderStatus status, Instant before, Limit limit);

    List<PaymentOrder> findByPaidAtGreaterThanEqualAndPaidAtLessThan(Instant from, Instant to);

    List<PaymentOrder> findByRefundedAtGreaterThanEqualAndRefundedAtLessThan(
            Instant from, Instant to);

    @Query(
            """
            SELECT DISTINCT o.userId FROM PaymentOrder o
            WHERE o.userId IN :userIds AND o.paidAt IS NOT NULL
            """)
    Set<UUID> findBuyers(Collection<UUID> userIds);

    long countByProblemNotNull();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<PaymentOrder> findLockedById(UUID id);
}
