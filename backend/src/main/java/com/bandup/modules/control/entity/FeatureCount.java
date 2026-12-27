package com.bandup.modules.control.entity;

import com.bandup.modules.control.enumType.Feature;

/** How many people are on the list of a feature now. */
public record FeatureCount(Feature feature, long people) {}
