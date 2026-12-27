package com.bandup.modules.identity.api.dto;

import java.util.Set;
import java.util.UUID;

/**
 * Every filter can be null.
 *
 * @param text part of the name, the handle or the address
 * @param only nobody else; not null but empty finds nobody
 */
public record PeopleQuery(
        String text,
        String status,
        String role,
        Set<UUID> only,
        Set<UUID> except,
        int page,
        int size) {}
