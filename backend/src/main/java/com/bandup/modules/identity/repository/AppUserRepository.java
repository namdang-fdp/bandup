package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.enumType.AccountStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AppUserRepository extends JpaRepository<AppUser, UUID> {
    Optional<AppUser> findByAuthUserId(String authUserId);

    Page<AppUser> findByIdIn(Collection<UUID> ids, Pageable page);

    Optional<AppUser> findByHandle(String handle);

    /**
     * Every account that fits. A missing filter fits all.
     *
     * @param like for LIKE, in small letters, with a backslash as escape
     * @param subjects accounts whose address fits the text; never empty, like the two below
     */
    // shortcut: reads every account, add a trigram index once there are tens of thousands.
    @Query(
            """
            SELECT u FROM AppUser u
            WHERE (:like IS NULL
                   OR LOWER(u.displayName) LIKE :like ESCAPE '\\'
                   OR u.handle LIKE :like ESCAPE '\\'
                   OR u.authUserId IN :subjects)
              AND (:status IS NULL OR u.status = :status)
              AND (:role IS NULL OR EXISTS (
                     SELECT 1 FROM UserRole granted JOIN Role role ON role.id = granted.id.roleId
                     WHERE granted.id.userId = u.id AND role.code = :role))
              AND (:narrow = false OR u.id IN :only)
              AND u.id NOT IN :except
            """)
    Page<AppUser> findPeople(
            String like,
            Collection<String> subjects,
            AccountStatus status,
            String role,
            boolean narrow,
            Collection<UUID> only,
            Collection<UUID> except,
            Pageable page);

    List<AppUser> findByCreatedAtGreaterThanEqualAndCreatedAtLessThan(Instant from, Instant to);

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
