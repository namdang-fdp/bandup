package com.bandup.modules.identity.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.AdminAccess;
import com.bandup.common.security.SessionAuthenticator;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.identity.api.dto.LearnerCard;
import com.bandup.modules.identity.api.dto.MailRecipient;
import com.bandup.modules.identity.api.dto.PeoplePage;
import com.bandup.modules.identity.api.dto.PeopleQuery;
import com.bandup.modules.identity.api.dto.Person;
import com.bandup.modules.identity.api.dto.SignIn;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.entity.LearnerProfile;
import com.bandup.modules.identity.entity.Permission;
import com.bandup.modules.identity.entity.Role;
import com.bandup.modules.identity.entity.UserRole;
import com.bandup.modules.identity.entity.UserRoleId;
import com.bandup.modules.identity.enumType.AccountStatus;
import com.bandup.modules.identity.mapper.AppUserMapper;
import com.bandup.modules.identity.policy.AdminAccessPolicy;
import com.bandup.modules.identity.repository.AppUserRepository;
import com.bandup.modules.identity.repository.LearnerProfileRepository;
import com.bandup.modules.identity.repository.RoleRepository;
import com.bandup.modules.identity.repository.UserRoleRepository;
import com.bandup.modules.identity.service.PeopleService;
import com.bandup.modules.identity.service.RoleService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.ZoneId;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IdentityServiceImpl implements SessionAuthenticator, IdentityApi {
    BetterAuthAdapter auth;
    AppUserRepository users;
    RoleRepository roles;
    UserRoleRepository userRoles;
    LearnerProfileRepository profiles;
    RoleService roleService;
    PeopleService people;
    AdminAccessPolicy adminPolicy;
    TransactionTemplate transaction;
    AppUserMapper mapper;
    ObjectStorage storage;

    // Not @Transactional: the HTTP call must not hold a DB connection, and the re-read in
    // provision() needs a transaction of its own after a failed insert.
    @Override
    public Session authenticate(String cookieValue) {
        BetterAuthAdapter.Result result;
        try {
            result = auth.verify(cookieValue);
        } catch (RuntimeException e) {
            return new Session(null, CommonError.AUTH_UNAVAILABLE, null);
        }
        if (result.subject() == null) {
            return new Session(null, CommonError.UNAUTHORIZED, result.cookie());
        }
        AppUser user =
                users.findByAuthUserId(result.subject())
                        .orElseGet(() -> provision(result.subject(), result.name()));
        if (user.getStatus() != AccountStatus.ACTIVE) {
            return new Session(null, CommonError.FORBIDDEN, result.cookie());
        }
        return new Session(principal(user, result), null, result.cookie());
    }

    @Override
    public Map<UUID, String> displayNames(Collection<UUID> userIds) {
        return users.findAllById(userIds).stream()
                .collect(Collectors.toMap(AppUser::getId, AppUser::getDisplayName));
    }

    @Override
    public Map<UUID, LearnerCard> learnerCards(Collection<UUID> userIds) {
        return users.findAllById(userIds).stream()
                .filter(user -> user.getStatus() != AccountStatus.DELETED)
                .collect(Collectors.toMap(AppUser::getId, this::card));
    }

    @Override
    public List<LearnerCard> searchLearners(String text, Collection<UUID> except, int limit) {
        String start = text.replaceAll("[\\\\%_]", "\\\\$0");
        return users.search(text, start, except, Limit.of(limit)).stream().map(this::card).toList();
    }

    private LearnerCard card(AppUser user) {
        if (!user.isPublic()) {
            return new LearnerCard(user.getId(), user.getDisplayName(), null, null, false);
        }
        String picture = user.getAvatarKey();
        return new LearnerCard(
                user.getId(),
                user.getDisplayName(),
                picture == null
                        ? null
                        : storage.presignRead(picture, ProfileServiceImpl.PUBLIC_TTL),
                user.getHandle(),
                true);
    }

    @Override
    public String explanationLocale(UUID userId) {
        return profiles.findById(userId).map(LearnerProfile::getExplanationLocale).orElse("vi");
    }

    @Override
    public ZoneId timeZone(UUID userId) {
        return ZoneId.of(
                profiles.findById(userId)
                        .orElseGet(() -> new LearnerProfile(userId))
                        .getTimezone());
    }

    @Override
    public String loginId(String session) {
        String id;
        try {
            id = auth.loginId(session);
        } catch (RuntimeException e) {
            throw new ApiException(CommonError.AUTH_UNAVAILABLE, null);
        }
        if (id == null) throw new ApiException(CommonError.UNAUTHORIZED, null);
        return id;
    }

    // Not @Transactional: the HTTP call must not hold a DB connection.
    @Override
    public boolean loginActive(UUID userId, String loginId) {
        var user = users.findById(userId).orElse(null);
        if (user == null || user.getStatus() != AccountStatus.ACTIVE) return false;
        try {
            return auth.loginActive(loginId, user.getAuthUserId());
        } catch (RuntimeException e) {
            throw new ApiException(CommonError.AUTH_UNAVAILABLE, null);
        }
    }

    @Override
    public Optional<MailRecipient> mailRecipient(UUID userId) {
        return users.findById(userId)
                .filter(user -> user.getStatus() == AccountStatus.ACTIVE)
                .map(user ->
                        new MailRecipient(
                                user.getAuthUserId(),
                                user.getDisplayName(),
                                profiles.findById(userId)
                                        .map(LearnerProfile::getUiLocale)
                                        .orElse("vi")));
    }

    @Override
    public boolean hasPermission(UUID userId, String permission) {
        return users.findById(userId)
                        .filter(user -> user.getStatus() == AccountStatus.ACTIVE)
                        .isPresent()
                && roles.findByUserId(userId).stream()
                        .filter(role -> !role.getCode().equals(Role.ADMIN))
                        .flatMap(role -> role.getPermissions().stream())
                        .anyMatch(granted -> granted.getCode().equals(permission));
    }

    @Override
    public PeoplePage people(PeopleQuery query) {
        return people.find(query);
    }

    @Override
    public Optional<Person> person(UUID userId) {
        return people.get(userId);
    }

    @Override
    public List<SignIn> signIns(UUID userId) {
        return people.signIns(userId);
    }

    @Override
    public Map<UUID, Instant> joined(Instant from, Instant to) {
        return users.findByCreatedAtGreaterThanEqualAndCreatedAtLessThan(from, to).stream()
                .collect(Collectors.toMap(AppUser::getId, AppUser::getCreatedAt));
    }

    @Override
    public int refusedSignIns(int minutes) {
        try {
            return auth.refusedSignIns(minutes);
        } catch (RuntimeException e) {
            throw new ApiException(CommonError.AUTH_UNAVAILABLE, null);
        }
    }

    private Principal principal(AppUser user, BetterAuthAdapter.Result session) {
        List<Role> granted = roles.findByUserId(user.getId());
        if (adminPolicy.isInitialAdmin(session.email()) && !isAdmin(granted)) {
            roleService.bootstrapAdmin(user.getId());
            // Read again either way: a concurrent request may have been the one that granted it.
            granted = roles.findByUserId(user.getId());
        }
        AdminAccess access =
                isAdmin(granted)
                        ? adminPolicy.evaluate(session.signedInAt(), session.mfa(), Instant.now())
                        : AdminAccess.NONE;
        var permissions =
                granted.stream()
                        .filter(role ->
                                !role.getCode().equals(Role.ADMIN) || access == AdminAccess.GRANTED)
                        .flatMap(role -> role.getPermissions().stream())
                        .map(Permission::getCode)
                        .collect(Collectors.toCollection(TreeSet::new));
        return mapper.toPrincipal(user, permissions, access);
    }

    private static boolean isAdmin(List<Role> roles) {
        return roles.stream().anyMatch(role -> role.getCode().equals(Role.ADMIN));
    }

    private AppUser provision(String subject, String name) {
        try {
            return transaction.execute(status -> {
                AppUser user =
                        users.saveAndFlush(
                                new AppUser(subject, name.isBlank() ? AppUser.DEFAULT_NAME : name));
                Role learner = roles.findByCode(Role.USER).orElseThrow();
                userRoles.save(new UserRole(new UserRoleId(user.getId(), learner.getId())));
                return user;
            });
        } catch (DataIntegrityViolationException e) {
            // A concurrent first request won: the unique index on auth_user_id allows one row.
            return users.findByAuthUserId(subject).orElseThrow(() -> e);
        }
    }
}
