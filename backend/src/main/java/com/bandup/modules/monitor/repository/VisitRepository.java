package com.bandup.modules.monitor.repository;

import com.bandup.modules.monitor.entity.PageUse;
import com.bandup.modules.monitor.entity.PersonHour;
import com.bandup.modules.monitor.entity.Visit;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VisitRepository extends JpaRepository<Visit, UUID> {
    /** The same page again within a minute is still the same stay, also in two windows. */
    Optional<Visit> findFirstByUserIdAndPageAndSeenAtAfterOrderBySeenAtDesc(
            UUID userId, String page, Instant after);

    List<Visit> findBySeenAtAfterOrderBySeenAtDesc(Instant after);

    List<Visit> findByUserIdOrderByStartedAtDesc(UUID userId, Limit limit);

    long countByStartedAtGreaterThanEqualAndStartedAtLessThan(Instant from, Instant to);

    @Query(
            """
            SELECT v.page, COUNT(DISTINCT v.userId), COUNT(*), SUM((v.seenAt - v.startedAt) BY SECOND)
            FROM Visit v
            WHERE v.startedAt >= :from AND v.startedAt < :to
            GROUP BY v.page
            ORDER BY COUNT(*) DESC, v.page
            """)
    List<PageUse> pages(Instant from, Instant to, Limit limit);

    /** Hours of Vietnam and of UTC begin at the same moments. */
    @Query(
            """
            SELECT DISTINCT CAST(FUNCTION('date_trunc', 'hour', v.startedAt) AS Instant), v.userId
            FROM Visit v
            WHERE v.startedAt >= :from AND v.startedAt < :to
            """)
    List<PersonHour> hours(Instant from, Instant to);

    @Modifying
    @Query("DELETE FROM Visit v WHERE v.seenAt < :before")
    void deleteOld(Instant before);
}
