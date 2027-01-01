package com.bandup.modules.intake.mcp;

import com.bandup.common.mcp.McpCalls;
import com.bandup.modules.intake.dto.request.CreateIntakeUploadRequest;
import com.bandup.modules.intake.dto.request.ListPackagesRequest;
import com.bandup.modules.intake.dto.request.SendPackageRequest;
import com.bandup.modules.intake.dto.request.UpdateItemRequest;
import com.bandup.modules.intake.dto.response.PackageResponse;
import com.bandup.modules.intake.dto.response.PackageSummaryResponse;
import com.bandup.modules.intake.service.IntakeTypeService;
import com.bandup.modules.intake.service.ItemService;
import com.bandup.modules.intake.service.PackageService;

import lombok.RequiredArgsConstructor;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;

/**
 * The gate for an AI that speaks MCP. The same services as {@code IntakeController} answer, so the
 * same rules hold.
 */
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
    private static final String CONTENT =
            "Instead of items: the same list as JSON text, such as the content of a file. Use it"
                    + " when you can fill in a text from a file";
    private static final String ITEM_ID = "The id of the item, from read_package";
    private static final String SOURCE = "Where the content comes from. Needed when submit is true";

    private final IntakeTypeService types;
    private final PackageService packages;
    private final ItemService items;
    private final McpCalls calls;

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
        return calls.answer((user, token) -> types.list(user, token.bulk()));
    }

    @McpTool(
            name = "describe_type",
            description =
                    "Gives the JSON Schema of the data of one item, and an example that is accepted. Call it before writing items.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false))
    CallToolResult describeType(@McpToolParam(description = TYPE) String type) {
        return calls.answer((user, token) -> types.get(type));
    }

    @McpTool(
            name = "check_package",
            description =
                    "Says for each item whether it would be accepted, and what is wrong with it. Stores nothing. Fix what is blocking and check again before sending.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false))
    CallToolResult check(
            @McpToolParam(description = TYPE) String type,
            @McpToolParam(description = ITEMS, required = false) List<Item> items,
            @McpToolParam(description = CONTENT, required = false) String content,
            @McpToolParam(description = SUBMIT, required = false) Boolean submit,
            @McpToolParam(description = SOURCE, required = false) Source source) {
        return calls.answer((user, token) ->
                packages.check(
                        user,
                        token,
                        request(type, "Check", "check", items, content, submit, source)));
    }

    @McpTool(
            name = "send_package",
            description =
                    "Sends items to BandUp. They are worked on in the background: call read_package after about 15 seconds. A refused item does not stop the others; send only the corrected ones again, with a new senderRef. To repair an item that was accepted, use update_item instead. Nothing sent here is published: a person decides that on the web.",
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
            @McpToolParam(description = ITEMS, required = false) List<Item> items,
            @McpToolParam(description = CONTENT, required = false) String content,
            @McpToolParam(description = SUBMIT, required = false) Boolean submit,
            @McpToolParam(description = SOURCE, required = false) Source source) {
        return calls.answer((user, token) ->
                sent(
                        packages.send(
                                user,
                                token,
                                request(type, title, senderRef, items, content, submit, source))));
    }

    @McpTool(
            name = "read_package",
            description =
                    "Says what became of every item of a package that was sent. While processing is true, ask again in a few seconds. Give the person the url at the end.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false))
    CallToolResult read(@McpToolParam(description = "The id from send_package") String id) {
        return calls.answer((user, token) -> sent(packages.get(user, McpCalls.id(id))));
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
        return calls.answer((user, token) -> {
            var asked =
                    calls.valid(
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
                    "Gives a place for one recording or picture of an item. Then send the file yourself, outside these tools: POST multipart/form-data to url with every one of fields unchanged and the file last, named file. Put key into the item within a day: as uploadKey in a test, as mediaUploadKey or posterUploadKey in a lesson, as the address of a picture in the markdown or as cover in a POST. If you cannot send HTTP requests, tell the person to add the file on the web.",
            annotations = @McpTool.McpAnnotations(destructiveHint = false, openWorldHint = false))
    CallToolResult prepareUpload(
            @McpToolParam(description = TYPE) String type,
            @McpToolParam(
                            description =
                                    "For TEST: AUDIO, IMAGE or COVER. For LESSON: AUDIO, VIDEO or POSTER. For POST: IMAGE, only image/jpeg up to 2 MB")
                    String kind,
            @McpToolParam(description = "Such as audio/mpeg, audio/mp4, image/png or image/jpeg")
                    String contentType) {
        return calls.answer((user, token) ->
                packages.upload(
                        user,
                        token,
                        calls.valid(new CreateIntakeUploadRequest(type, kind, contentType))));
    }

    @McpTool(
            name = "get_item",
            description =
                    "Gives back the content of one item that was sent, as it is now, with edits the person made on the web. Use it to compare with the source, and always before update_item. state is what everybody else sees. newVersion says whether this person has a new version of a published test: null means there is none and data is what is published; DRAFT or IN_REVIEW means data is that new version, not what learners see. Tell the person which one it is. version null: this item cannot be changed here. current false: data is only what was sent.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false))
    CallToolResult getItem(@McpToolParam(description = ITEM_ID) String id) {
        return calls.answer((user, token) -> items.get(user, McpCalls.id(id)));
    }

    @McpTool(
            name = "update_item",
            description =
                    "Replaces the whole content of one TEST, DECK or POST that was sent. A published TEST stays as it is for learners: the change makes a new version, or changes the one there is, and sends it to a reviewer, who publishes it on the web. A published DECK or POST cannot be changed here. Start from the data of get_item, or what you leave out is lost: files keep their id, a new file needs a key from prepare_upload. An item that waits for a review is sent for review again. A draft that was never published stays a draft: the person sends it for review on the web. Refused with the findings when the new content is not accepted; nothing is changed then.",
            annotations = @McpTool.McpAnnotations(destructiveHint = true, openWorldHint = false))
    CallToolResult updateItem(
            @McpToolParam(description = ITEM_ID) String id,
            @McpToolParam(description = "From get_item") String version,
            @McpToolParam(description = "In the shape from describe_type", required = false)
                    Map<String, Object> data,
            @McpToolParam(description = "Instead of data: the same as JSON text", required = false)
                    String content,
            @McpToolParam(
                            description =
                                    "Take the place of the notes before. Leave them out to keep those, give an empty list when nothing is unsure any more",
                            required = false)
                    List<Note> notes) {
        return calls.answer((user, token) -> {
            var raw = new LinkedHashMap<String, Object>();
            raw.put("version", version);
            raw.put("data", calls.either("data", data, content));
            raw.put("notes", notes);
            return items.update(
                    user, token, McpCalls.id(id), calls.request(raw, UpdateItemRequest.class));
        });
    }

    @McpTool(
            name = "delete_draft",
            description =
                    "Deletes one TEST, DECK or POST that was sent and is still a draft, for good. Of a published TEST it deletes only a new version that is a draft, and state in the answer is PUBLISHED. Only when the person asked for it. What waits for a review or is published stays.",
            annotations = @McpTool.McpAnnotations(destructiveHint = true, openWorldHint = false))
    CallToolResult deleteDraft(@McpToolParam(description = ITEM_ID) String id) {
        return calls.answer((user, token) -> {
            var item = McpCalls.id(id);
            return Map.of("id", item, "state", items.delete(user, token, item));
        });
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
            String content,
            Boolean submit,
            Source source) {
        var raw = new LinkedHashMap<String, Object>();
        raw.put("type", type);
        raw.put("title", title);
        raw.put("senderRef", senderRef);
        raw.put("submit", submit);
        raw.put("source", source);
        raw.put("items", calls.either("items", items, content));
        return calls.request(raw, SendPackageRequest.class);
    }
}
