package com.bandup.modules.content.generation.mapper;

import com.bandup.modules.content.generation.dto.response.GenerationResponse;
import com.bandup.modules.content.generation.entity.TestGeneration;
import com.bandup.modules.content.importing.dto.response.TestSourceResponse;
import com.bandup.modules.content.importing.entity.ImportMark;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.NullValueMappingStrategy;

import java.util.List;

@Mapper(
        componentModel = "spring",
        nullValueIterableMappingStrategy = NullValueMappingStrategy.RETURN_DEFAULT)
public interface GenerationMapper {
    @Mapping(target = "partCode", source = "spec.partCode")
    @Mapping(target = "topic", source = "spec.topic")
    @Mapping(target = "level", source = "spec.level")
    GenerationResponse toResponse(TestGeneration row);

    List<TestSourceResponse.Mark> toMarks(List<ImportMark> marks);
}
