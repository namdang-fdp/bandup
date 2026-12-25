package com.bandup.modules.engagement.policy;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** How many reminder mails go out a day, for all learners together. */
@ConfigurationProperties("bandup.reminders")
public record ReminderLimitPolicy(int perDay) {}
