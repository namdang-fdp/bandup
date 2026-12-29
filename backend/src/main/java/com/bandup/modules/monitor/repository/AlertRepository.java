package com.bandup.modules.monitor.repository;

import com.bandup.modules.monitor.entity.Alert;
import com.bandup.modules.monitor.enumType.AlertKind;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface AlertRepository extends JpaRepository<Alert, UUID> {
    List<Alert> findByClosedAtIsNullOrderByOpenedAtDesc();

    List<Alert> findByToldAtIsNullAndOpenedAtAfterOrderByOpenedAt(Instant after);

    boolean existsByKindAndSubject(AlertKind kind, String subject);

    /** Those still open first, then the latest. */
    @Query(
            """
            SELECT a FROM Alert a
            ORDER BY CASE WHEN a.closedAt IS NULL THEN 0 ELSE 1 END, a.openedAt DESC, a.id DESC
            """)
    Page<Alert> list(Pageable page);
}
