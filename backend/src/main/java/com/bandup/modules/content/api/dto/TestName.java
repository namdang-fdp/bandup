package com.bandup.modules.content.api.dto;

import java.util.UUID;

/**
 * @param origin the same for every version of one test
 */
public record TestName(UUID id, UUID origin, String title) {}
