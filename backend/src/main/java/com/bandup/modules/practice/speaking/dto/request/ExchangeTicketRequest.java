package com.bandup.modules.practice.speaking.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/**
 * @param side the side that ai-service is on, null when there is only one
 */
public record ExchangeTicketRequest(
        @NotNull @Pattern(regexp = "[A-Za-z0-9_-]{43}") String ticket,
        @Pattern(regexp = "[ab]") String side) {}
