package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.Friendship;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FriendshipRepository extends JpaRepository<Friendship, UUID> {
    /** Gives a pair the row to lock. Waits for whoever is just adding it. */
    @Modifying
    @Query(
            """
            INSERT INTO Friendship (requesterId, addresseeId, status, requestedAt, revision)
            VALUES (:userId, :otherId, ENDED, :now, 0)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, UUID otherId, Instant now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query(
            """
            SELECT f FROM Friendship f
            WHERE (f.requesterId = :userId AND f.addresseeId = :otherId)
               OR (f.requesterId = :otherId AND f.addresseeId = :userId)
            """)
    Optional<Friendship> findLockedByPair(UUID userId, UUID otherId);

    @Query(
            """
            SELECT f FROM Friendship f
            WHERE (f.requesterId = :userId AND f.addresseeId = :otherId)
               OR (f.requesterId = :otherId AND f.addresseeId = :userId)
            """)
    Optional<Friendship> findByPair(UUID userId, UUID otherId);

    /** Everything the learner can see, friends first, then the newest. */
    @Query(
            """
            SELECT f FROM Friendship f
            WHERE (f.requesterId = :userId AND f.status <> ENDED)
               OR (f.addresseeId = :userId AND f.status IN (ACCEPTED, PENDING))
            ORDER BY CASE WHEN f.status = ACCEPTED THEN 0 ELSE 1 END, f.requestedAt DESC
            """)
    List<Friendship> findOpen(UUID userId, Limit limit);

    @Query(
            """
            SELECT count(f) FROM Friendship f
            WHERE f.status = ACCEPTED AND (f.requesterId = :userId OR f.addresseeId = :userId)
            """)
    long countFriends(UUID userId);

    @Query(
            """
            SELECT f FROM Friendship f
            WHERE f.status = ACCEPTED AND (f.requesterId = :userId OR f.addresseeId = :userId)
            """)
    List<Friendship> findAccepted(UUID userId);
}
