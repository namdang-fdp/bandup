package com.bandup.modules.intake.repository;

import com.bandup.modules.intake.entity.ItemView;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ItemViewRepository extends JpaRepository<ItemView, ItemView.Key> {
    List<ItemView> findByReviewerIdAndItemIdIn(UUID reviewerId, Collection<UUID> itemIds);

    @Modifying
    @Query(
            """
            INSERT INTO ItemView (itemId, reviewerId, revision, viewedAt)
            VALUES (:itemId, :reviewerId, :revision, :now)
            ON CONFLICT DO NOTHING
            """)
    void insert(UUID itemId, UUID reviewerId, UUID revision, Instant now);
}
