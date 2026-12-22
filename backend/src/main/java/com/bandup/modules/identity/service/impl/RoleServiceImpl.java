package com.bandup.modules.identity.service.impl;

import com.bandup.modules.identity.entity.Role;
import com.bandup.modules.identity.entity.UserRole;
import com.bandup.modules.identity.repository.RoleRepository;
import com.bandup.modules.identity.repository.UserRoleRepository;
import com.bandup.modules.identity.service.RoleService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoleServiceImpl implements RoleService {
    RoleRepository roles;
    UserRoleRepository userRoles;

    @Override
    @Transactional
    public void bootstrapAdmin(UUID userId) {
        Role admin = lockAdmin();
        if (admin.getBootstrappedAt() != null) return;
        admin.setBootstrappedAt(Instant.now());
        userRoles.save(new UserRole(userId, admin.getId(), null));
        log.info("Bootstrapped the first administrator, user {}", userId);
    }

    /** Every change of roles holds this lock, so checks and writes cannot interleave. */
    private Role lockAdmin() {
        return roles.findLockedByCode(Role.ADMIN).orElseThrow();
    }
}
