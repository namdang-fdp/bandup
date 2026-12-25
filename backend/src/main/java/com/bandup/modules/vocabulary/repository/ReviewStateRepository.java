package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.DailyLoad;
import com.bandup.modules.vocabulary.entity.ReviewState;
import com.bandup.modules.vocabulary.enumType.ReviewDirection;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface ReviewStateRepository extends JpaRepository<ReviewState, UUID> {
    /** Decks with answers that this version of the rules has not seen, always in the same order. */
    @Query(
            """
            SELECT DISTINCT s.item.deck.id
            FROM ReviewState s
            WHERE s.userId = :userId AND s.reps > 0 AND s.scheduleVersion <> :version
            ORDER BY s.item.deck.id
            """)
    List<UUID> findDecksToRebuild(UUID userId, int version);

    @Query(
            """
            SELECT s
            FROM ReviewState s
            WHERE s.item.deck.id = :deckId AND s.reps > 0 AND s.scheduleVersion <> :version
            """)
    List<ReviewState> findToRebuild(UUID deckId, int version);

    /** Leaves out a direction without any word. */
    @Query(
            """
            SELECT s.direction,
                   SUM(CASE WHEN s.state <> NEW AND s.dueAt < :end THEN 1L ELSE 0L END),
                   SUM(CASE WHEN s.state = NEW THEN 1L ELSE 0L END),
                   SUM(CASE WHEN s.lastReviewedAt >= :start AND s.dueAt >= :end
                            THEN 1L ELSE 0L END),
                   SUM(CASE WHEN s.lastReviewedAt >= :start
                             AND NOT EXISTS (SELECT 1 FROM ReviewLog l
                                             WHERE l.reviewState = s AND l.reviewedAt < :start)
                            THEN 1L ELSE 0L END)
            FROM ReviewState s
            WHERE s.userId = :userId
            GROUP BY s.direction
            """)
    List<DailyLoad> findLoads(UUID userId, Instant start, Instant end);

    /** The word that has been due for the longest time first. */
    @Query(
            """
            SELECT s.item.id
            FROM ReviewState s
            WHERE s.userId = :userId
              AND s.direction = :direction
              AND s.state <> NEW
              AND s.dueAt < :end
            ORDER BY s.dueAt, s.item.id
            """)
    List<UUID> findDueItems(UUID userId, ReviewDirection direction, Instant end, Limit limit);

    /** In the order they were added. */
    @Query(
            """
            SELECT s.item.id
            FROM ReviewState s
            WHERE s.userId = :userId AND s.direction = :direction AND s.state = NEW
            ORDER BY s.item.id
            """)
    List<UUID> findUnseenItems(UUID userId, ReviewDirection direction, Limit limit);
}
