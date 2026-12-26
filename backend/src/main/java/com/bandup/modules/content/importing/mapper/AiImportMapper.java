package com.bandup.modules.content.importing.mapper;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.importing.dto.response.AiImportResponse;
import com.bandup.modules.content.importing.dto.response.TestSourceResponse;
import com.bandup.modules.content.importing.entity.ImportFile;
import com.bandup.modules.content.importing.entity.ImportMark;
import com.bandup.modules.content.importing.entity.TestImport;

import org.mapstruct.Mapper;
import org.mapstruct.NullValueMappingStrategy;

import java.util.List;

@Mapper(
        componentModel = "spring",
        nullValueIterableMappingStrategy = NullValueMappingStrategy.RETURN_DEFAULT)
public interface AiImportMapper {
    UploadResponse toResponse(ObjectStorage.Upload upload);

    AiImportResponse toResponse(TestImport row);

    TestSourceResponse.File toResponse(ImportFile file, String url);

    List<TestSourceResponse.Mark> toMarks(List<ImportMark> marks);
}
