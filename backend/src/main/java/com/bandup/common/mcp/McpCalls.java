package com.bandup.common.mcp;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.exception.ErrorCode;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.common.security.TokenAuthenticator.Token;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.exc.InvalidFormatException;

import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.stream.Collectors;

import io.modelcontextprotocol.spec.McpSchema.CallToolResult;

/** What a controller gets from Spring MVC, done by hand for the tools of the MCP endpoint. */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class McpCalls {
    Validator validator;
    ObjectMapper mapper;

    /** Whoever comes here has a token: {@code TokenFilter} lets nobody else in. */
    public CallToolResult answer(BiFunction<UUID, Token, Object> work) {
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

    /**
     * A large argument comes as JSON or as text that holds the same JSON: a client can fill in a
     * text from a file, and need not write the JSON word by word.
     *
     * @param name of the argument that takes JSON
     */
    public JsonNode either(String name, Object given, String content) {
        boolean text = content != null && !content.isBlank();
        if ((given != null) == text) throw invalid(name, "Give either " + name + " or content");
        if (!text) return mapper.valueToTree(given);
        try {
            // Some editors put a byte order mark at the start of a file.
            return mapper.readTree(content.startsWith("\uFEFF") ? content.substring(1) : content);
        } catch (JacksonException e) {
            var place = e.getLocation();
            throw invalid(
                    "content",
                    place == null
                            ? "Not valid JSON"
                            : "Not valid JSON at line %d, column %d"
                                    .formatted(place.getLineNr(), place.getColumnNr()));
        }
    }

    /** Reads and validates. Says what to repair, and nothing about the code. */
    public <T> T request(Object raw, Class<T> type) {
        T request;
        try {
            request = mapper.convertValue(raw, type);
        } catch (JacksonException e) {
            throw invalid(path(e), problem(e));
        }
        return valid(request);
    }

    private static String problem(JacksonException e) {
        if (e instanceof InvalidFormatException odd && odd.getTargetType().isEnum())
            return "one of "
                    + Arrays.stream(odd.getTargetType().getEnumConstants())
                            .map(Object::toString)
                            .collect(Collectors.joining(", "));
        return "wrong type or unknown value";
    }

    /** Like {@code items[0].data}. */
    private static String path(JacksonException e) {
        var path = new StringBuilder();
        for (var step : e.getPath()) {
            if (step.getPropertyName() == null)
                path.append('[').append(step.getIndex()).append(']');
            else path.append(path.isEmpty() ? "" : ".").append(step.getPropertyName());
        }
        return path.isEmpty() ? "arguments" : path.toString();
    }

    public <T> T valid(T request) {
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

    /** An id that is none belongs to nothing. */
    public static UUID id(String text) {
        try {
            return UUID.fromString(text);
        } catch (IllegalArgumentException e) {
            throw new ApiException(CommonError.NOT_FOUND, null);
        }
    }

    private static ApiException invalid(String field, String text) {
        return new ApiException(CommonError.INVALID_REQUEST, Map.of(field, text));
    }
}
