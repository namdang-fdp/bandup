package com.bandup.modules.content.lesson.mapper;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.api.dto.ListeningClip;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.lesson.dto.request.CreateLessonRequest;
import com.bandup.modules.content.lesson.dto.request.UpdateLessonRequest;
import com.bandup.modules.content.lesson.dto.response.LessonResponse;
import com.bandup.modules.content.lesson.entity.Lesson;

import org.mapstruct.Context;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.Named;

import java.util.UUID;
import java.util.function.UnaryOperator;

/** {@code sign} turns an object key into a URL. */
@Mapper(componentModel = "spring")
public interface LessonMapper {
    UploadResponse toResponse(ObjectStorage.Upload upload);

    @Mapping(target = "mediaUrl", source = "mediaObjectKey", qualifiedByName = "sign")
    @Mapping(target = "posterUrl", source = "posterObjectKey", qualifiedByName = "sign")
    LessonResponse toResponse(Lesson lesson, @Context UnaryOperator<String> sign);

    @Mapping(target = "source", constant = "LESSON")
    @Mapping(target = "testTitle", ignore = true)
    @Mapping(target = "partCode", ignore = true)
    ListeningClip toClip(Lesson lesson);

    @Mapping(target = "transcriptStatus", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "publishedAt", ignore = true)
    @Mapping(target = "reviewRevision", ignore = true)
    @Mapping(target = "editVersion", ignore = true)
    Lesson toEntity(
            CreateLessonRequest request,
            UUID createdBy,
            UUID intakeItemId,
            String mediaObjectKey,
            String posterObjectKey);

    @Mapping(target = "mediaKind", ignore = true)
    @Mapping(target = "mediaObjectKey", ignore = true)
    @Mapping(target = "posterObjectKey", ignore = true)
    @Mapping(target = "transcriptStatus", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "createdBy", ignore = true)
    @Mapping(target = "publishedAt", ignore = true)
    @Mapping(target = "intakeItemId", ignore = true)
    @Mapping(target = "reviewRevision", ignore = true)
    @Mapping(target = "editVersion", ignore = true)
    void update(@MappingTarget Lesson lesson, UpdateLessonRequest request);

    @Named("sign")
    default String sign(String objectKey, @Context UnaryOperator<String> sign) {
        return objectKey == null ? null : sign.apply(objectKey);
    }
}
