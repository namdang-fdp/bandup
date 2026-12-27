package com.bandup.modules.identity.service;

import com.bandup.modules.identity.api.dto.PeoplePage;
import com.bandup.modules.identity.api.dto.PeopleQuery;
import com.bandup.modules.identity.api.dto.Person;
import com.bandup.modules.identity.api.dto.SignIn;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Accounts together with their addresses, which only the auth service keeps. */
public interface PeopleService {
    PeoplePage find(PeopleQuery query);

    Optional<Person> get(UUID userId);

    List<SignIn> signIns(UUID userId);
}
