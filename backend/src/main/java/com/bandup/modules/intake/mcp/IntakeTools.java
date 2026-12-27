package com.bandup.modules.intake.mcp;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.exception.ErrorCode;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.common.security.TokenAuthenticator.Token;
import com.bandup.modules.intake.dto.request.CreateIntakeUploadRequest;
import com.bandup.modules.intake.dto.request.ListPackagesRequest;
import com.bandup.modules.intake.dto.request.SendPackageRequest;
import com.bandup.modules.intake.dto.response.PackageResponse;
import com.bandup.modules.intake.dto.response.PackageSummaryResponse;
import com.bandup.modules.intake.service.IntakeTypeService;
import com.bandup.modules.intake.service.PackageService;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.stream.Collectors;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;

/**
 * The gate for an AI that speaks MCP. The same services as {@code IntakeController} answer, so the
 * same rules hold; what that controller gets from Spring MVC is done here by hand.
 */
@Slf4j
@Component
@RequiredArgsConstructor
class IntakeTools {
    private static final String TYPE = "A code from list_types, such as DECK or TEST";
    private static final String SUBMIT =
            "false keeps everything private to the person. true asks BandUp's reviewers to share it"
                    + " with everybody, and needs source. Use true only when the person asked for it";
    private static final String ITEMS =
            "1 to 20 items, up to 200 with a bulk token. data has the shape from describe_type";
    private static final String NOTES =
            "What you are not sure of, up to 50 for an item: a word you could not read, a missing"
                    + " answer. A person looks at an item with a note before it is published";
    private static final String SOURCE = "Where the content comes from. Needed when submit is true";

    private final IntakeTypeService types;
    private final PackageService packages;
    private final Validator validator;
    private final ObjectMapper mapper;

    @Value("${bandup.auth.app-url}")
    private String appUrl;

    /** Plain JSON, so that the schema an AI reads stays small. */
    record Item(
            @McpToolParam(description = "Your own name for it, unique in the package") String ref,
            @McpToolParam(description = "In the shape from describe_type") Map<String, Object> data,
            @McpToolParam(description = NOTES, required = false) List<Note> notes) {}

    record Note(
            @McpToolParam(description = "What to look at and why, up to 500 characters")
                    String text,
            @McpToolParam(
                            description = "Code of the part, such as READING_PASSAGE_1",
                            required = false)
                    String part,
            @McpToolParam(description = "Counted from 0 within the part", required = false)
                    Integer group,
            @McpToolParam(description = "The number printed in the test", required = false)
                    Integer question) {}

    record Source(
            @McpToolParam(description = "OFFICIAL_SAMPLE, BOOK, COMMUNITY, AI_GENERATED or CRAWLED")
                    String kind,
            @McpToolParam(description = "The book, website or tool") String name,
            @McpToolParam(description = "http or https", required = false) String url) {}

    @McpTool(
            name = "list_types",
            description =
                    "Lists what can be sent to BandUp. allowed says whether this token may send it.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false))
    CallToolResult listTypes() {
        return answer((user, token) -> types.list(user, token.bulk()));
    }

    @McpTool(
            name = "describe_type",
            description =
                    "Gives the JSON Schema of the data of one item, and an example that is accepted. Call it before writing items.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false))
    CallToolResult describeType(@McpToolParam(description = TYPE) String type) {
        return answer((user, token) -> types.get(type));
    }

    @McpTool(
            name = "check_package",
            description =
                    "Says for each item whether it would be accepted, and what is wrong with it. Stores nothing. Fix what is blocking and check again before sending.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false))
    CallToolResult check(
            @McpToolParam(description = TYPE) String type,
            @McpToolParam(description = ITEMS) List<Item> items,
            @McpToolParam(description = SUBMIT, required = false) Boolean submit,
            @McpToolParam(description = SOURCE, required = false) Source source) {
        return answer((user, token) ->
                packages.check(
                        user, token, request(type, "Check", "check", items, submit, source)));
    }

    @McpTool(
            name = "send_package",
            description =
                    "Sends items to BandUp. They are worked on in the background: call read_package after about 15 seconds. A refused item does not stop the others; send only the corrected ones again, with a new senderRef. Nothing sent here is published: a person decides that on the web.",
            annotations =
                    @McpTool.McpAnnotations(
                            destructiveHint = false,
                            idempotentHint = true,
                            openWorldHint = false))
    CallToolResult send(
            @McpToolParam(description = TYPE) String type,
            @McpToolParam(description = "What the person will see as its name") String title,
            @McpToolParam(
                            description =
                                    "Your own name for this package. The same one with the same content gives the package that is there already")
                    String senderRef,
            @McpToolParam(description = ITEMS) List<Item> items,
            @McpToolParam(description = SUBMIT, required = false) Boolean submit,
            @McpToolParam(description = SOURCE, required = false) Source source) {
        return answer((user, token) ->
                sent(
                        packages.send(
                                user,
                                token,
                                request(type, title, senderRef, items, submit, source))));
    }

    @McpTool(
            name = "read_package",
            description =
                    "Says what became of every item of a package that was sent. While processing is true, ask again in a few seconds. Give the person the url at the end.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false))
    CallToolResult read(@McpToolParam(description = "The id from send_package") String id) {
        return answer((user, token) -> {
            try {
                return sent(packages.get(user, UUID.fromString(id)));
            } catch (IllegalArgumentException e) {
                throw new ApiException(CommonError.NOT_FOUND, null);
            }
        });
    }

    @McpTool(
            name = "list_packages",
            description =
                    "Lists the packages this person sent, newest first, 20 at a time, with how many items are where. Use it to go on with earlier work, or to see whether a senderRef is taken.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false))
    CallToolResult listPackages(
            @McpToolParam(description = TYPE + ". Leave it out for all", required = false)
                    String type,
            @McpToolParam(description = "Only the package with this senderRef", required = false)
                    String senderRef,
            @McpToolParam(description = "Counted from 0", required = false) Integer page) {
        return answer((user, token) -> {
            var asked =
                    valid(
                            new ListPackagesRequest(
                                    blankToNull(senderRef), blankToNull(type), page, null));
            var found = packages.list(user, asked);
            return new Listed(
                    found.getTotalElements(),
                    found.map(one -> new Summary(url(one.id()), one)).getContent());
        });
    }

    /** Models fill in an empty string where they mean nothing. */
    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text;
    }

    @McpTool(
            name = "prepare_upload",
            description =
                    "Gives a place for one recording or picture of an item. Then send the file yourself, outside these tools: POST multipart/form-data to url with every one of fields unchanged and the file last, named file. Put key into the item within a day: as uploadKey in a test, as mediaUploadKey or posterUploadKey in a lesson. If you cannot send HTTP requests, tell the person to add the file on the web.",
            annotations = @McpTool.McpAnnotations(destructiveHint = false, openWorldHint = false))
    CallToolResult prepareUpload(
            @McpToolParam(description = TYPE) String type,
            @McpToolParam(
                            description =
                                    "For TEST: AUDIO, IMAGE or COVER. For LESSON: AUDIO, VIDEO or POSTER")
                    String kind,
            @McpToolParam(description = "Such as audio/mpeg, audio/mp4, image/png or image/jpeg")
                    String contentType) {
        return answer((user, token) ->
                packages.upload(
                        user,
                        token,
                        valid(new CreateIntakeUploadRequest(type, kind, contentType))));
    }

    private Object sent(PackageResponse sent) {
        return new Sent(url(sent.id()), sent);
    }

    private String url(UUID packageId) {
        return appUrl + "/my/packages/" + packageId;
    }

    private record Listed(long total, List<Summary> packages) {}

    private record Summary(String url, @JsonUnwrapped PackageSummaryResponse sent) {}

    /**
     * @param url where the person sees it
     */
    private record Sent(String url, @JsonUnwrapped PackageResponse sent) {}

    private SendPackageRequest request(
            String type,
            String title,
            String senderRef,
            List<Item> items,
            Boolean submit,
            Source source) {
        var raw = new LinkedHashMap<String, Object>();
        raw.put("type", type);
        raw.put("title", title);
        raw.put("senderRef", senderRef);
        raw.put("submit", submit);
        raw.put("source", source);
        raw.put("items", items);
        SendPackageRequest request;
        try {
            request = mapper.convertValue(raw, SendPackageRequest.class);
        } catch (JacksonException e) {
            throw new ApiException(
                    CommonError.INVALID_REQUEST,
                    Map.of(
                            "source.kind",
                            "one of OFFICIAL_SAMPLE, BOOK, COMMUNITY, AI_GENERATED, CRAWLED"));
        }
        return valid(request);
    }

    private <T> T valid(T request) {
        var wrong =
                validator.validate(request).stream()
                        .collect(
                                Collectors.toMap(
                                        one -> one.getPropertyPath().toString(),
                                        ConstraintViolation::getMessage,
                                        (one, other) -> one));
        if (!wrong.isEmpty()) throw new ApiException(CommonError.INVALID_REQUEST, wrong);
        return request;
    }

    /** Whoever comes here has a token: {@code TokenFilter} lets nobody else in. */
    private CallToolResult answer(BiFunction<UUID, Token, Object> work) {
        try {
            var caller = SecurityContextHolder.getContext().getAuthentication();
            var user = (Principal) caller.getPrincipal();
            var result = work.apply(user.id(), (Token) caller.getDetails());
            return CallToolResult.builder()
                    .addTextContent(mapper.writeValueAsString(result))
                    .build();
        } catch (ApiException e) {
            return refusal(e.code(), e.details());
        } catch (RuntimeException e) {
            log.error("An MCP tool failed", e);
            return refusal(CommonError.INTERNAL_ERROR, null);
        }
    }

    private CallToolResult refusal(ErrorCode code, Object details) {
        String text = code.name() + ": " + code.message();
        if (details != null) text += " " + mapper.writeValueAsString(details);
        return CallToolResult.builder().addTextContent(text).isError(true).build();
    }
}
