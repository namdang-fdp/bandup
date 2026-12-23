package com.bandup.common.config;

import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import io.swagger.v3.oas.models.media.Schema;

@Configuration
public class OpenApiConfiguration {
    /**
     * Responses always carry every field, so generated clients need not treat them as optional. A
     * field that can be null declares {@code @Schema(types = {"string", "null"})}, or {@code
     * "object"} for one with a schema of its own.
     */
    @Bean
    OpenApiCustomizer requiredResponseFields() {
        return api -> {
            if (api.getComponents() == null || api.getComponents().getSchemas() == null) return;
            api.getComponents().getSchemas().forEach((name, schema) -> requireFields(name, schema));
        };
    }

    private static void requireFields(String name, Schema<?> schema) {
        // Requests follow their validation annotations; the envelope omits its null fields.
        if (name.endsWith("Request") || name.startsWith("Api")) return;
        if (schema.getProperties() == null) return;
        schema.setRequired(new ArrayList<>(schema.getProperties().keySet()));
        schema.getProperties().replaceAll((field, property) -> orNull(property));
    }

    /** Next to a $ref the types would narrow it instead of adding null. */
    private static Schema<?> orNull(Schema<?> property) {
        if (property.get$ref() == null
                || property.getTypes() == null
                || !property.getTypes().contains("null")) return property;
        return new Schema<>()
                .description(property.getDescription())
                .anyOf(
                        List.of(
                                new Schema<>().$ref(property.get$ref()),
                                new Schema<>().types(Set.of("null"))));
    }
}
