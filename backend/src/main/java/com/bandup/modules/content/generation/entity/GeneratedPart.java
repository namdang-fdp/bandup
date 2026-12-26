package com.bandup.modules.content.generation.entity;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;

import java.util.List;

/**
 * One part as AI wrote it.
 *
 * @param scripts what is spoken before the questions of each group, in the order of the groups
 */
public record GeneratedPart(SaveTestRequest.Section section, List<List<Turn>> scripts) {
    public record Turn(String speaker, String text) {}
}
