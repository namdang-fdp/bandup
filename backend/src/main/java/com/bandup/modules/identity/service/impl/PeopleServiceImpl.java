package com.bandup.modules.identity.service.impl;

import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter.Address;
import com.bandup.modules.identity.api.dto.PeoplePage;
import com.bandup.modules.identity.api.dto.PeopleQuery;
import com.bandup.modules.identity.api.dto.Person;
import com.bandup.modules.identity.api.dto.SignIn;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.enumType.AccountStatus;
import com.bandup.modules.identity.repository.AppUserRepository;
import com.bandup.modules.identity.repository.RoleRepository;
import com.bandup.modules.identity.repository.UserRoleRepository;
import com.bandup.modules.identity.service.PeopleService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Collectors;

/** Nothing here is transactional: the HTTP calls must not hold a database connection. */
@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PeopleServiceImpl implements PeopleService {
    /** Keeps the lists of the query from being empty, which SQL does not allow. */
    private static final UUID NOBODY = new UUID(0, 0);

    BetterAuthAdapter auth;
    AppUserRepository users;
    RoleRepository roles;
    UserRoleRepository userRoles;

    @Override
    public PeoplePage find(PeopleQuery query) {
        String text = query.text() == null || query.text().isBlank() ? null : query.text().trim();
        var subjects = new HashSet<>(Set.of(""));
        if (text != null && text.length() >= 2)
            known(() -> auth.findByEmail(text)).forEach(found -> subjects.add(found.subject()));
        var found =
                users.findPeople(
                        text == null
                                ? null
                                : "%" + text.toLowerCase().replaceAll("[\\\\%_]", "\\\\$0") + "%",
                        subjects,
                        query.status() == null ? null : AccountStatus.valueOf(query.status()),
                        query.role(),
                        query.only() != null,
                        filled(query.only()),
                        filled(query.except()),
                        PageRequest.of(
                                query.page(),
                                query.size(),
                                Sort.by(Sort.Direction.DESC, "createdAt", "id")));
        return new PeoplePage(people(found.getContent()), found.getTotalElements());
    }

    private static Set<UUID> filled(Set<UUID> ids) {
        var filled = new HashSet<>(Set.of(NOBODY));
        if (ids != null) filled.addAll(ids);
        return filled;
    }

    @Override
    public Optional<Person> get(UUID userId) {
        return users.findById(userId).map(user -> people(List.of(user)).getFirst());
    }

    private List<Person> people(List<AppUser> found) {
        Map<String, String> emails =
                known(() -> auth.addresses(found.stream().map(AppUser::getAuthUserId).toList()))
                        .stream()
                        .collect(Collectors.toMap(Address::subject, Address::email));
        var codes = roles.codes();
        Map<UUID, List<String>> granted =
                userRoles.findByIdUserIdIn(found.stream().map(AppUser::getId).toList()).stream()
                        .collect(
                                Collectors.groupingBy(
                                        role -> role.getId().userId(),
                                        Collectors.mapping(
                                                role -> codes.get(role.getId().roleId()),
                                                Collectors.toList())));
        return found.stream()
                .map(user ->
                        new Person(
                                user.getId(),
                                user.getDisplayName(),
                                emails.get(user.getAuthUserId()),
                                user.getStatus().name(),
                                granted.getOrDefault(user.getId(), List.of()).stream()
                                        .sorted()
                                        .toList(),
                                user.getCreatedAt()))
                .toList();
    }

    @Override
    public List<SignIn> signIns(UUID userId) {
        return users
                .findById(userId)
                .map(user -> known(() -> auth.devices(user.getAuthUserId())))
                .orElse(List.of())
                .stream()
                .map(device -> new SignIn(device.name(), device.signedInAt(), device.renewedAt()))
                .toList();
    }

    /** The pages work without the auth service, only with less on them. */
    private static <T> Collection<T> known(Supplier<? extends Collection<T>> question) {
        try {
            return question.get();
        } catch (RuntimeException e) {
            log.warn("The auth service did not answer: {}", e.getClass().getSimpleName());
            return List.of();
        }
    }
}
