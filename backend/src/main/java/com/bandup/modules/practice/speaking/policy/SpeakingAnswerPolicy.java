package com.bandup.modules.practice.speaking.policy;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param readAloud whether the better version of an answer can be heard. ai-service needs a region
 *     and a voice of Amazon Polly for it
 */
@ConfigurationProperties("bandup.speaking.answers")
public record SpeakingAnswerPolicy(boolean readAloud) {
    /** How often one question can be said again. */
    public static final int MAX_TRIES = 3;
}
