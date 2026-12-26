package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.AppUser;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AppUserRepository extends JpaRepository<AppUser, UUID> {
    Optional<AppUser> findByAuthUserId(String authUserId);

    Page<AppUser> findByIdIn(Collection<UUID> ids, Pageable page);

    Optional<AppUser> findByHandle(String handle);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<AppUser> findLockedById(UUID id);

    /** {@code start} is for LIKE, without its final wildcard and with a backslash as escape. */
    // shortcut: reads every visible learner, add a trigram index once there are thousands.
    @Query(
            """
            SELECT u FROM AppUser u
            WHERE u.visible AND u.status = ACTIVE AND u.id NOT IN :except
              AND (u.handle LIKE LOWER(CONCAT(:start, '%')) ESCAPE '\\'
                   OR LOWER(u.displayName) LIKE LOWER(CONCAT(:start, '%')) ESCAPE '\\'
                   OR LOWER(u.displayName) LIKE LOWER(CONCAT('% ', :start, '%')) ESCAPE '\\')
            ORDER BY CASE WHEN u.handle = LOWER(:text) THEN 0 ELSE 1 END, u.handle
            """)
    List<AppUser> search(String text, String start, Collection<UUID> except, Limit limit);
}
