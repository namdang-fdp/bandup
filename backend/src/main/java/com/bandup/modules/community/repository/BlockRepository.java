package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.Block;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface BlockRepository extends JpaRepository<Block, Block.Key> {
    /** Returns 0 when it was there before. */
    @Modifying
    @Query(
            """
            INSERT INTO Block (blockerId, blockedId, createdAt)
            VALUES (:blockerId, :blockedId, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID blockerId, UUID blockedId, Instant now);

    /** Returns 0 when there was none. */
    @Modifying
    @Query("DELETE FROM Block b WHERE b.blockerId = :blockerId AND b.blockedId = :blockedId")
    int remove(UUID blockerId, UUID blockedId);

    boolean existsByBlockerIdAndBlockedId(UUID blockerId, UUID blockedId);

    /** In either direction. */
    @Query(
            """
            SELECT count(b) > 0 FROM Block b
            WHERE (b.blockerId = :userId AND b.blockedId = :otherId)
               OR (b.blockerId = :otherId AND b.blockedId = :userId)
            """)
    boolean existsBetween(UUID userId, UUID otherId);

    /** Newest first. */
    @Query("SELECT b.blockedId FROM Block b WHERE b.blockerId = :userId ORDER BY b.createdAt DESC")
    List<UUID> blockedBy(UUID userId);

    @Query("SELECT b.blockerId FROM Block b WHERE b.blockedId = :userId")
    List<UUID> blockersOf(UUID userId);
}
