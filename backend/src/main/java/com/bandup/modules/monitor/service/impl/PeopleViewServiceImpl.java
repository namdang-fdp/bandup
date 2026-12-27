package com.bandup.modules.monitor.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.identity.api.dto.PeopleQuery;
import com.bandup.modules.identity.api.dto.Person;
import com.bandup.modules.monitor.dto.request.ListPeopleRequest;
import com.bandup.modules.monitor.dto.response.AccountViewResponse;
import com.bandup.modules.monitor.dto.response.PersonRowResponse;
import com.bandup.modules.monitor.entity.LastSeen;
import com.bandup.modules.monitor.enumType.PlanFilter;
import com.bandup.modules.monitor.policy.VietnamPolicy;
import com.bandup.modules.monitor.repository.UserDayRepository;
import com.bandup.modules.monitor.repository.VisitRepository;
import com.bandup.modules.monitor.service.PeopleViewService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Not transactional: the auth service is asked by HTTP. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PeopleViewServiceImpl implements PeopleViewService {
    private static final int STAYS = 50;

    IdentityApi identity;
    BillingApi billing;
    UserDayRepository days;
    VisitRepository visits;

    // shortcut: the filters pass sets of ids, fine until a set has tens of thousands.
    @Override
    public Page<PersonRowResponse> list(ListPeopleRequest request) {
        Set<UUID> only = null;
        Set<UUID> except = new HashSet<>();
        if (request.plan() == PlanFilter.PAID) only = new HashSet<>(billing.plans().keySet());
        if (request.plan() == PlanFilter.FREE) except.addAll(billing.plans().keySet());
        if (request.active() != null) {
            var active = since(request.active());
            if (only == null) only = active;
            else only.retainAll(active);
        }
        if (request.away() != null) except.addAll(since(request.away()));
        var found =
                identity.people(
                        new PeopleQuery(
                                request.q(),
                                request.status(),
                                request.role(),
                                only,
                                except,
                                request.page(),
                                request.size()));
        return new PageImpl<>(
                rows(found.people()),
                PageRequest.of(request.page(), request.size()),
                found.total());
    }

    private Set<UUID> since(int daysBack) {
        return days.findSince(VietnamPolicy.day(Instant.now()).minusDays(daysBack - 1L));
    }

    private List<PersonRowResponse> rows(List<Person> people) {
        if (people.isEmpty()) return List.of();
        var ids = people.stream().map(Person::id).toList();
        var plans = billing.plans(ids);
        Map<UUID, LastSeen> seen =
                days.lastSeen(ids).stream()
                        .collect(Collectors.toMap(LastSeen::userId, last -> last));
        return people.stream()
                .map(person -> {
                    var last = seen.get(person.id());
                    return new PersonRowResponse(
                            person.id(),
                            person.name(),
                            person.email(),
                            person.status(),
                            person.roles(),
                            person.createdAt(),
                            plans.get(person.id()),
                            last == null ? null : last.seenAt(),
                            last == null ? 0 : last.seconds());
                })
                .toList();
    }

    @Override
    public AccountViewResponse get(UUID userId) {
        var person =
                identity.person(userId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        return new AccountViewResponse(
                rows(List.of(person)).getFirst(),
                identity.signIns(userId).stream()
                        .map(at ->
                                new AccountViewResponse.Device(
                                        at.device(), at.signedInAt(), at.renewedAt()))
                        .toList(),
                days.findByUserIdOrderByDay(userId).stream()
                        .map(day ->
                                new AccountViewResponse.ActiveDay(day.getDay(), day.getSeconds()))
                        .toList(),
                visits.findByUserIdOrderByStartedAtDesc(userId, Limit.of(STAYS)).stream()
                        .map(visit ->
                                new AccountViewResponse.Stay(
                                        visit.getPage(),
                                        visit.getStartedAt(),
                                        Duration.between(visit.getStartedAt(), visit.getSeenAt())
                                                .toSeconds()))
                        .toList());
    }
}
