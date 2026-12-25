package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.XpItem;
import com.bandup.modules.engagement.enumType.ActivitySource;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.UUID;

public interface XpItemRepository extends JpaRepository<XpItem, XpItem.Key> {
    /** The same thing again on the same day only counts if it is worth more. */
    @Modifying
    @Query(
            """
            INSERT INTO XpItem (userId, activityDate, source, item, xp)
            VALUES (:userId, :day, :source, :item, :xp)
            ON CONFLICT (userId, activityDate, source, item)
            DO UPDATE SET xp = excluded.xp WHERE xp < excluded.xp
            """)
    int insertOrRaise(UUID userId, LocalDate day, ActivitySource source, String item, int xp);

    @Query(
            """
            SELECT coalesce(sum(i.xp), 0) FROM XpItem i
            WHERE i.userId = :userId AND i.activityDate = :day
            """)
    long sum(UUID userId, LocalDate day);

    /** How many different things of this source the learner ever practised. */
    @Query(
            """
            SELECT count(DISTINCT i.item) FROM XpItem i
            WHERE i.userId = :userId AND i.source = :source
            """)
    int practised(UUID userId, ActivitySource source);
}
