package com.bandup.modules.engagement.enumType;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

/** Every badge, lowest first within its kind. The names are also in the CHECK of the table. */
@Getter
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public enum Badge {
    STREAK_3(BadgeKind.STREAK, 3),
    STREAK_7(BadgeKind.STREAK, 7),
    STREAK_30(BadgeKind.STREAK, 30),
    STREAK_100(BadgeKind.STREAK, 100),
    WORDS_50(BadgeKind.WORDS, 50),
    WORDS_200(BadgeKind.WORDS, 200),
    WORDS_1000(BadgeKind.WORDS, 1000),
    TESTS_1(BadgeKind.TESTS, 1),
    TESTS_10(BadgeKind.TESTS, 10),
    TESTS_50(BadgeKind.TESTS, 50),
    SENTENCES_20(BadgeKind.SENTENCES, 20),
    SENTENCES_100(BadgeKind.SENTENCES, 100),
    SENTENCES_500(BadgeKind.SENTENCES, 500),
    XP_500(BadgeKind.XP, 500),
    XP_2000(BadgeKind.XP, 2000),
    XP_10000(BadgeKind.XP, 10_000);

    BadgeKind kind;
    int target;
}
