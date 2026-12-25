package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.FriendPair;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface FriendPairRepository extends JpaRepository<FriendPair, FriendPair.Key> {
    /** Events may come twice, late or in another order: only a newer one changes anything. */
    @Modifying
    @Query(
            """
            INSERT INTO FriendPair (userId, otherId, friends, blocked, revision)
            VALUES (:userId, :otherId, :friends, :blocked, :revision)
            ON CONFLICT (userId, otherId)
            DO UPDATE SET friends = excluded.friends, blocked = excluded.blocked, revision = excluded.revision
            WHERE revision < excluded.revision
            """)
    int insertOrRenew(UUID userId, UUID otherId, boolean friends, boolean blocked, int revision);

    @Query(
            """
            SELECT p FROM FriendPair p
            WHERE (p.userId = :userId OR p.otherId = :userId) AND (p.friends OR p.blocked)
            """)
    List<FriendPair> findLive(UUID userId);
}
