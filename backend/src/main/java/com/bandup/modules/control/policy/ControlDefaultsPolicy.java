package com.bandup.modules.control.policy;

import com.bandup.modules.control.enumType.Feature;
import com.bandup.modules.control.enumType.FeatureLevel;
import com.bandup.modules.control.enumType.Setting;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;
import java.util.Map;

/**
 * What holds until an administrator says otherwise. Written once, at the first start; later changes
 * of the environment do nothing.
 */
@ConfigurationProperties("bandup.control")
public record ControlDefaultsPolicy(
        boolean rooms, boolean calls, Map<Setting, BigDecimal> settings) {
    public FeatureLevel level(Feature feature) {
        boolean open =
                switch (feature) {
                    case ROOMS -> rooms;
                    case CALLS -> calls;
                    // Opened by an administrator, for a few people first.
                    case ALLEY, TOM -> false;
                    // No longer used. The version before would send words to AI again.
                    case WORD_MEANINGS -> false;
                    default -> true;
                };
        return open ? FeatureLevel.EVERYONE : FeatureLevel.OFF;
    }
}
