package com.bandup.modules.monitor.service;

import com.bandup.modules.monitor.dto.request.ListPeopleRequest;
import com.bandup.modules.monitor.dto.response.PersonResponse;
import com.bandup.modules.monitor.dto.response.PersonRowResponse;

import org.springframework.data.domain.Page;

import java.util.UUID;

/** Accounts with what the other modules know about them. */
public interface PeopleViewService {
    Page<PersonRowResponse> list(ListPeopleRequest request);

    PersonResponse get(UUID userId);
}
