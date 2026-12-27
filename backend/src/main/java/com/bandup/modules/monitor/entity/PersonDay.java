package com.bandup.modules.monitor.entity;

import java.time.LocalDate;
import java.util.UUID;

public record PersonDay(LocalDate day, UUID userId) {}
