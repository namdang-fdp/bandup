package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.UserRole;
import com.bandup.modules.identity.entity.UserRoleId;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface UserRoleRepository extends JpaRepository<UserRole, UserRoleId> {
    List<UserRole> findByIdUserIdIn(Collection<UUID> userIds);
}
