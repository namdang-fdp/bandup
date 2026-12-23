package com.bandup.modules.content.importing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.importing.dto.response.ImportTestResponse;
import com.bandup.modules.content.importing.entity.TestImport;
import com.bandup.modules.content.importing.enumType.ImportStatus;
import com.bandup.modules.content.importing.repository.TestImportRepository;
import com.bandup.modules.content.importing.service.TestImportService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestImportServiceImpl implements TestImportService {
    TestDraftService drafts;
    TestImportRepository imports;
    JsonMapper json;
    TransactionTemplate transaction;

    @Override
    public ImportTestResponse importTest(UUID actorId, SaveTestRequest request) {
        JsonNode content = json.valueToTree(request);
        if (content.findValues("media").stream().anyMatch(media -> !media.isEmpty()))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        String hash = sha256(content.toString());
        return existing(actorId, hash)
                .orElseGet(() -> {
                    try {
                        return new ImportTestResponse(true, create(actorId, request, hash));
                    } catch (DataIntegrityViolationException e) {
                        // The same import won a race; ours is rolled back by now.
                        return existing(actorId, hash).orElseThrow(() -> e);
                    }
                });
    }

    private Optional<ImportTestResponse> existing(UUID actorId, String hash) {
        return imports.findByRequestedByAndContentHash(actorId, hash)
                .map(row -> new ImportTestResponse(false, drafts.get(actorId, row.getTestId())));
    }

    private TestDraftResponse create(UUID actorId, SaveTestRequest request, String hash) {
        return transaction.execute(status -> {
            var test = drafts.create(actorId, request);
            var row = new TestImport();
            row.setSourceType(request.sourceType());
            row.setSourceRef(request.sourceRef());
            row.setStatus(ImportStatus.COMPLETED);
            row.setTestId(test.id());
            row.setRequestedBy(actorId);
            row.setContentHash(hash);
            imports.saveAndFlush(row);
            return test;
        });
    }

    // shortcut: a new field in SaveTestRequest changes every hash, so older files import once more;
    // version the hash if that ever matters.
    private static String sha256(String content) {
        try {
            return HexFormat.of()
                    .formatHex(
                            MessageDigest.getInstance("SHA-256")
                                    .digest(content.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
