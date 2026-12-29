package com.bandup.modules.identity.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.identity.dto.response.UserResponse;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.entity.Role;
import com.bandup.modules.identity.entity.UserRole;
import com.bandup.modules.identity.entity.UserRoleId;
import com.bandup.modules.identity.enumType.ErasureStatus;
import com.bandup.modules.identity.exception.IdentityError;
import com.bandup.modules.identity.mapper.AppUserMapper;
import com.bandup.modules.identity.repository.AccountErasureRepository;
import com.bandup.modules.identity.repository.AppUserRepository;
import com.bandup.modules.identity.repository.RoleRepository;
import com.bandup.modules.identity.repository.UserRoleRepository;
import com.bandup.modules.identity.service.RoleService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoleServiceImpl implements RoleService {
    AppUserRepository users;
    AppUserMapper mapper;
    RoleRepository roles;
    UserRoleRepository userRoles;
    AccountErasureRepository erasures;
    ControlApi control;

    @Override
    @Transactional
    public void bootstrapAdmin(UUID userId) {
        Role admin = lockAdmin();
        if (admin.getBootstrappedAt() != null) return;
        admin.setBootstrappedAt(Instant.now());
        userRoles.save(new UserRole(new UserRoleId(userId, admin.getId())));
        log.info("Bootstrapped the first administrator, user {}", userId);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<UserResponse> list(Set<UUID> ids, int page, int size) {
        var newestFirst = Sort.by(Sort.Direction.DESC, "createdAt", "id");
        var wanted = PageRequest.of(page, size, newestFirst);
        var found = ids == null ? users.findAll(wanted) : users.findByIdIn(ids, wanted);
        Map<UUID, String> codes =
                roles.findAll().stream().collect(Collectors.toMap(Role::getId, Role::getCode));
        Map<UUID, List<String>> granted =
                userRoles.findByIdUserIdIn(found.map(AppUser::getId).getContent()).stream()
                        .collect(
                                Collectors.groupingBy(
                                        r -> r.getId().userId(),
                                        Collectors.mapping(
                                                r -> codes.get(r.getId().roleId()),
                                                Collectors.toList())));
        return found.map(user -> response(user, granted.getOrDefault(user.getId(), List.of())));
    }

    @Override
    @Transactional(readOnly = true)
    public UserResponse get(UUID userId) {
        return current(users.findById(userId).orElseThrow(RoleServiceImpl::notFound));
    }

    @Override
    @Transactional
    public UserResponse grant(UUID actorId, UUID userId, String role) {
        var change = authorize(actorId, userId, role);
        // The deletion of an administrator is refused, so nobody becomes one on the way there.
        if (role.equals(Role.ADMIN)
                && erasures.existsByUserIdAndStatusIn(userId, ErasureStatus.OPEN))
            throw new ApiException(IdentityError.ERASURE_PENDING, null);
        if (!userRoles.existsById(change.id())) {
            var granted = new UserRole(change.id());
            granted.setGrantedBy(actorId);
            userRoles.save(granted);
            control.record(actorId, "ROLE_GRANTED", userId, role);
            log.info("User {} granted role {} to user {}", actorId, role, userId);
        }
        return current(change.user());
    }

    @Override
    @Transactional
    public UserResponse revoke(UUID actorId, UUID userId, String role) {
        var change = authorize(actorId, userId, role);
        if (userRoles.existsById(change.id())) {
            userRoles.deleteById(change.id());
            control.record(actorId, "ROLE_REVOKED", userId, role);
            log.info("User {} revoked role {} from user {}", actorId, role, userId);
        }
        return current(change.user());
    }

    private record Change(AppUser user, UserRoleId id) {}

    private Change authorize(UUID actorId, UUID userId, String code) {
        // The actor may have lost ADMIN while waiting for the lock.
        if (!userRoles.existsById(new UserRoleId(actorId, lockAdmin().getId()))) {
            throw new ApiException(CommonError.FORBIDDEN, null);
        }
        // Nobody changes their own roles, so one administrator always remains.
        if (actorId.equals(userId)) throw new ApiException(IdentityError.OWN_ROLE_CHANGE, null);
        AppUser user = users.findById(userId).orElseThrow(RoleServiceImpl::notFound);
        Role role = roles.findByCode(code).orElseThrow(RoleServiceImpl::notFound);
        return new Change(user, new UserRoleId(userId, role.getId()));
    }

    private UserResponse current(AppUser user) {
        return response(
                user, roles.findByUserId(user.getId()).stream().map(Role::getCode).toList());
    }

    private UserResponse response(AppUser user, List<String> codes) {
        return mapper.toResponse(user, codes.stream().sorted().toList());
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }

    /** Every change of roles holds this lock, so checks and writes cannot interleave. */
    private Role lockAdmin() {
        return roles.findLockedByCode(Role.ADMIN).orElseThrow();
    }
}
