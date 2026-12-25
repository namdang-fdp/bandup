package com.bandup.modules.analytics.entity;

import com.bandup.modules.analytics.enumType.Sign;

import java.util.List;

/** Why the guess is what it is. The median and its sample are those of that moment. */
public record SignalReasons(List<Sign> signs, Integer medianMs, int sampleSize) {}
