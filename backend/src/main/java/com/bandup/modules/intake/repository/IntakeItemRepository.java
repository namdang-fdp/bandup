package com.bandup.modules.intake.repository;

import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.entity.IntakeItem;
import com.bandup.modules.intake.entity.ItemSummary;
import com.bandup.modules.intake.enumType.ItemState;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface IntakeItemRepository extends JpaRepository<IntakeItem, UUID> {
    String SUMMARY =
            """
            SELECT i.id, i.packageId, i.ref, i.state, i.checkedVersion, i.solvedVersion, i.findings
            FROM IntakeItem i
            """;

    List<IntakeItem> findByPackageIdOrderByOrderIndex(UUID packageId);

    @Query(SUMMARY + "WHERE i.packageId = :packageId ORDER BY i.orderIndex")
    List<ItemSummary> summaries(UUID packageId);

    @Query(SUMMARY + "WHERE i.packageId IN :packageIds ORDER BY i.packageId, i.orderIndex")
    List<ItemSummary> summaries(Collection<UUID> packageIds);

    /** Does nothing to an item that is already done, so two jobs may work on one package. */
    @Modifying
    @Transactional
    @Query(
            """
            UPDATE IntakeItem i
            SET i.state = :state, i.findings = :findings, i.checkedVersion = :version,
                i.updatedAt = :now
            WHERE i.id = :id AND i.state = PENDING
            """)
    int finish(
            UUID id, ItemState state, List<IntakeFinding> findings, Integer version, Instant now);

    boolean existsByIdAndPackageId(UUID id, UUID packageId);

    /** What the machine noticed, with what it noticed later. */
    @Modifying
    @Transactional
    @Query("UPDATE IntakeItem i SET i.findings = :findings, i.updatedAt = :now WHERE i.id = :id")
    void note(UUID id, List<IntakeFinding> findings, Instant now);

    /** The content was replaced, and the machine looked at it again. */
    @Modifying
    @Transactional
    @Query(
            """
            UPDATE IntakeItem i
            SET i.findings = :findings, i.checkedVersion = :version, i.updatedAt = :now
            WHERE i.id = :id
            """)
    void changed(UUID id, List<IntakeFinding> findings, Integer version, Instant now);

    /** AI has solved all of this version. */
    @Modifying
    @Transactional
    @Query("UPDATE IntakeItem i SET i.solvedVersion = :version WHERE i.id = :id")
    void solved(UUID id, int version);

    @Query(
            """
            SELECT DISTINCT i.packageId FROM IntakeItem i
            WHERE i.state = PENDING AND i.updatedAt < :before
            """)
    List<UUID> findPackagesWaitingSince(Instant before);

    /** So the same package is not queued again before the next round. */
    @Modifying
    @Transactional
    @Query(
            """
            UPDATE IntakeItem i SET i.updatedAt = :now
            WHERE i.packageId = :packageId AND i.state = PENDING
            """)
    void touch(UUID packageId, Instant now);

    @Query("SELECT i.id FROM IntakeItem i WHERE i.state = PENDING AND i.createdAt < :before")
    List<UUID> findPendingBefore(Instant before);

    @Modifying
    @Transactional
    @Query(
            """
            UPDATE IntakeItem i SET i.data = NULL
            WHERE i.data IS NOT NULL AND i.state <> PENDING AND i.createdAt < :before
            """)
    void forgetData(Instant before);
}
