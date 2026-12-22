package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.UserRole;
import com.bandup.modules.identity.entity.UserRoleId;

import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRoleRepository extends JpaRepository<UserRole, UserRoleId> {}
