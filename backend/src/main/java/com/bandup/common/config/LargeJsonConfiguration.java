package com.bandup.common.config;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverters;
import org.springframework.http.converter.json.JacksonJsonHttpMessageConverter;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import tools.jackson.core.json.JsonFactory;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;

@Configuration
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class LargeJsonConfiguration implements WebMvcConfigurer {
    private static final long MAX_LENGTH = 10_000_000;

    JsonFactory factory;
    List<JsonMapperBuilderCustomizer> customizers;

    @Override
    public void configureMessageConverters(HttpMessageConverters.ServerBuilder builder) {
        var constraints =
                factory.streamReadConstraints().rebuild().maxDocumentLength(MAX_LENGTH).build();
        var mapper =
                JsonMapper.builder(factory.rebuild().streamReadConstraints(constraints).build());
        customizers.forEach(customizer -> customizer.customize(mapper));
        var large = mapper.build();
        builder.configureMessageConverters(converter -> {
            if (converter instanceof JacksonJsonHttpMessageConverter json)
                json.registerMappersForType(
                        LargeJson.class, mappers -> mappers.put(MediaType.APPLICATION_JSON, large));
        });
    }
}
