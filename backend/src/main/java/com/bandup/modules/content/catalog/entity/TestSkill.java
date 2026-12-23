package com.bandup.modules.content.catalog.entity;

import com.bandup.modules.content.catalog.enumType.Skill;

import java.util.UUID;

/** Query result: a skill some part of the test belongs to. */
public record TestSkill(UUID testId, Skill skill) {}
