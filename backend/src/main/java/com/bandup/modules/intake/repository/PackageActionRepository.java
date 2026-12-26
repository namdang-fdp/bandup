package com.bandup.modules.intake.repository;

import com.bandup.modules.intake.entity.ActionResult;
import com.bandup.modules.intake.entity.PackageAction;
import com.bandup.modules.intake.enumType.ActionStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PackageActionRepository extends JpaRepository<PackageAction, UUID> {
    Optional<PackageAction> findFirstByPackageIdOrderByIdDesc(UUID packageId);

    boolean existsByPackageIdAndStatus(UUID packageId, ActionStatus status);

    /** Returns 0 once the action was ended, and the job then has to stop. */
    @Modifying
    @Transactional
    @Query(
            """
            UPDATE PackageAction a SET a.results = :results, a.updatedAt = :now
            WHERE a.id = :id AND a.status = RUNNING
            """)
    int progress(UUID id, List<ActionResult> results, Instant now);

    @Modifying
    @Query(
            """
            UPDATE PackageAction a SET a.status = :status, a.updatedAt = :now
            WHERE a.id = :id AND a.status = RUNNING
            """)
    int end(UUID id, ActionStatus status, Instant now);

    @Query("SELECT a.id FROM PackageAction a WHERE a.status = RUNNING AND a.updatedAt < :before")
    List<UUID> findStuckSince(Instant before);
}
