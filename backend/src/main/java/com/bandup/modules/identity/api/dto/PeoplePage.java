package com.bandup.modules.identity.api.dto;

import java.util.List;

/** The newest first. */
public record PeoplePage(List<Person> people, long total) {}
