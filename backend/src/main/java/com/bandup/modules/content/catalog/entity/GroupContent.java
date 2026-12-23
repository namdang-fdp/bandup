package com.bandup.modules.content.catalog.entity;

import java.util.List;

/** Options shared by every question of the group. The transcript is for reviewers only. */
public record GroupContent(String text, List<Option> options, String transcript) {}
