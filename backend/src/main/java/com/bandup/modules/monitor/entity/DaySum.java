package com.bandup.modules.monitor.entity;

import java.time.LocalDate;

public record DaySum(LocalDate day, long people, long seconds) {}
