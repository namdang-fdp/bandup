package com.bandup.modules.practice.attempt.mapper;

import com.bandup.modules.practice.attempt.dto.request.SaveMarksRequest;
import com.bandup.modules.practice.attempt.dto.response.SectionMarksResponse;
import com.bandup.modules.practice.attempt.entity.MarkContent;

import org.mapstruct.Mapper;

import java.util.UUID;

@Mapper(componentModel = "spring")
public interface MarksMapper {
    MarkContent toContent(SaveMarksRequest request);

    SectionMarksResponse toResponse(UUID sectionId, int revision, MarkContent content);
}
