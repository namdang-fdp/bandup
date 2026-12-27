package com.bandup.modules.monitor.dto.response;

import java.math.BigDecimal;
import java.util.UUID;

public record AiUserResponse(UUID userId, String name, long calls, BigDecimal usd) {}
