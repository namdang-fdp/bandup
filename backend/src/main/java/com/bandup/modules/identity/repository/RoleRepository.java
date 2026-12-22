package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.Role;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RoleRepository extends JpaRepository<Role, UUID> {
    Optional<Role> findByCode(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Role> findLockedByCode(String code);

    /** Roles with their permissions, in one query: this runs on every request. */
    @Query(
            """
            SELECT DISTINCT r FROM Role r LEFT JOIN FETCH r.permissions
            WHERE r.id IN (SELECT ur.id.roleId FROM UserRole ur WHERE ur.id.userId = :userId)
            """)
    List<Role> findByUserId(UUID userId);
}
