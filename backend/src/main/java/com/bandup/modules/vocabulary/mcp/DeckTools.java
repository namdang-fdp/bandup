package com.bandup.modules.vocabulary.mcp;

import com.bandup.common.mcp.McpCalls;
import com.bandup.modules.vocabulary.dto.request.AddVocabItemsRequest;
import com.bandup.modules.vocabulary.dto.request.LookUpTermsRequest;
import com.bandup.modules.vocabulary.service.DeckToolService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

import io.modelcontextprotocol.spec.McpSchema.CallToolResult;

/** Tools for words only. Those for every type of content are {@code IntakeTools}. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class DeckTools {
    DeckToolService decks;
    McpCalls calls;

    @McpTool(
            name = "append_cards",
            description =
                    "Adds cards to the end of a DECK that was sent before and is not published, 100 or so at a time and 500 in one deck. A card with the same word and meaning is skipped, so the call can be repeated. A deck that waits for a review is sent for review again with the new cards.",
            annotations =
                    @McpTool.McpAnnotations(
                            destructiveHint = false,
                            idempotentHint = true,
                            openWorldHint = false))
    CallToolResult append(
            @McpToolParam(description = "The id of the item, from read_package") String id,
            @McpToolParam(
                            description =
                                    "Each in the shape of one of the items in the data of a DECK, see describe_type",
                            required = false)
                    List<Map<String, Object>> cards,
            @McpToolParam(
                            description = "Instead of cards: the same list as JSON text",
                            required = false)
                    String content) {
        return calls.answer((user, token) ->
                decks.append(
                        user,
                        token.bulk(),
                        McpCalls.id(id),
                        calls.request(
                                Map.of("items", calls.either("cards", cards, content)),
                                AddVocabItemsRequest.class)));
    }

    @McpTool(
            name = "lookup_terms",
            description =
                    "Says which words are in a deck already, the person's own or one of the shared library, and with which meaning. Ask before writing cards, so that nothing is written twice. Upper and lower case do not matter; other forms of a word do.",
            annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false))
    CallToolResult lookUp(
            @McpToolParam(description = "1 to 500 English words or phrases") List<String> terms) {
        return calls.answer(
                (user, token) -> decks.lookUp(user, calls.valid(new LookUpTermsRequest(terms))));
    }
}
