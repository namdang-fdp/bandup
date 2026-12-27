package com.bandup.modules.intake.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.dto.response.IntakeTypeDetailResponse;
import com.bandup.modules.intake.dto.response.IntakeTypeResponse;
import com.bandup.modules.intake.exception.IntakeError;
import com.bandup.modules.intake.service.IntakeTypeService;

import jakarta.validation.Validator;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import io.swagger.v3.core.converter.AnnotatedType;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.core.util.Json31;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IntakeTypeServiceImpl implements IntakeTypeService {
    private static final int VIOLATIONS = 20;

    List<IntakeHandler<?>> handlers;
    IdentityApi identity;
    ObjectMapper mapper;
    Validator validator;

    @Override
    public List<IntakeTypeResponse> list(UUID userId, boolean bulk) {
        return handlers.stream()
                .sorted(Comparator.comparing(IntakeHandler::type))
                .map(handler ->
                        new IntakeTypeResponse(
                                handler.type(),
                                (bulk || !handler.bulkOnly())
                                        && identity.hasPermission(userId, handler.sendPermission()),
                                handler.bulkOnly()))
                .toList();
    }

    @Override
    public IntakeTypeDetailResponse get(String code) {
        var handler = require(code);
        return new IntakeTypeDetailResponse(
                handler.type(), schema(handler.dataType()), mapper.valueToTree(handler.example()));
    }

    @Override
    public IntakeHandler<?> require(String code) {
        return handlers.stream()
                .filter(handler -> handler.type().equals(code))
                .findFirst()
                .orElseThrow(() -> new ApiException(IntakeError.UNKNOWN_TYPE, null));
    }

    @Override
    public IntakeHandler<?> requireSendable(UUID senderId, boolean bulk, String code) {
        var handler = require(code);
        if (handler.bulkOnly() && !bulk)
            throw new ApiException(IntakeError.BULK_TOKEN_REQUIRED, null);
        if (!identity.hasPermission(senderId, handler.sendPermission()))
            throw new ApiException(CommonError.FORBIDDEN, null);
        return handler;
    }

    @Override
    public List<String> reviewable(Set<String> permissions) {
        return handlers.stream()
                .filter(handler -> permissions.contains(handler.reviewPermission()))
                .map(IntakeHandler::type)
                .toList();
    }

    /**
     * springdoc already describes these classes for openapi.json; JSON Schema differs in a few
     * names.
     */
    private JsonNode schema(Class<?> type) {
        var found =
                ModelConverters.getInstance(true)
                        .resolveAsResolvedSchema(new AnnotatedType(type).resolveAsRef(false));
        var all = Map.of("root", found.schema, "$defs", found.referencedSchemas);
        var json =
                mapper.readTree(
                        Json31.mapper()
                                .writeValueAsString(all)
                                .replace("#/components/schemas/", "#/$defs/"));
        var schema =
                mapper.createObjectNode()
                        .put("$schema", "https://json-schema.org/draft/2020-12/schema");
        schema.setAll((ObjectNode) json.path("root"));
        schema.set("$defs", json.path("$defs"));
        return schema;
    }

    @Override
    public <T> List<Checked<T>> read(IntakeHandler<T> handler, List<JsonNode> items) {
        return items.stream().map(item -> read(handler.dataType(), item)).toList();
    }

    private <T> Checked<T> read(Class<T> type, JsonNode json) {
        if (hasUnstorableText(json)) return invalid("Text with a NUL character");
        T data;
        try {
            data = mapper.treeToValue(json, type);
        } catch (JacksonException e) {
            return invalid(path(e) + ": wrong type or unknown value");
        }
        if (data == null) return invalid("No data");
        var findings =
                validator.validate(data).stream()
                        .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                        .sorted()
                        .limit(VIOLATIONS)
                        .map(IntakeTypeServiceImpl::unreadable)
                        .toList();
        return findings.isEmpty() ? new Checked<>(data, List.of()) : new Checked<>(null, findings);
    }

    private static <T> Checked<T> invalid(String text) {
        return new Checked<>(null, List.of(unreadable(text)));
    }

    private static IntakeFinding unreadable(String text) {
        return new IntakeFinding(true, "INVALID_DATA", null, null, null, text, null);
    }

    /** Like {@code sections[0].groups[1].questions[0].number}. */
    private static String path(JacksonException e) {
        var path = new StringBuilder();
        for (var step : e.getPath()) {
            if (step.getPropertyName() == null)
                path.append('[').append(step.getIndex()).append(']');
            else path.append(path.isEmpty() ? "" : ".").append(step.getPropertyName());
        }
        return path.isEmpty() ? "data" : path.toString();
    }

    /** Postgres stores no NUL in JSON, whatever the type allows. */
    private static boolean hasUnstorableText(JsonNode node) {
        return node.isString() && node.asString().indexOf('\0') >= 0
                || node.propertyStream()
                        .anyMatch(property ->
                                property.getKey().indexOf('\0') >= 0
                                        || hasUnstorableText(property.getValue()))
                || node.isArray()
                        && node.valueStream().anyMatch(IntakeTypeServiceImpl::hasUnstorableText);
    }

    @Override
    public <T> List<Checked<T>> check(
            IntakeHandler<T> handler, IntakeCheck check, List<JsonNode> items) {
        var read = read(handler, items);
        var readable = read.stream().filter(Checked::accepted).map(Checked::data).toList();
        var findings =
                readable.isEmpty()
                        ? List.<List<IntakeFinding>>of()
                        : handler.check(check, readable);
        var result = new ArrayList<Checked<T>>();
        int next = 0;
        for (var item : read)
            result.add(item.accepted() ? new Checked<>(item.data(), findings.get(next++)) : item);
        return result;
    }
}
