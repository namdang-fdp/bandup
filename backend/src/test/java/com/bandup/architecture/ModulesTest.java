package com.bandup.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.BandUpApplication;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

class ModulesTest {
    @Test
    void discoversExactlyTheBusinessModules() {
        var modules = ApplicationModules.of(BandUpApplication.class);
        assertThat(modules.stream().map(m -> m.getIdentifier().toString()))
                .containsExactlyInAnyOrder(
                        "identity",
                        "billing",
                        "content",
                        "practice",
                        "vocabulary",
                        "analytics",
                        "engagement",
                        "room",
                        "community");
        modules.forEach(
                module -> {
                    assertThat(module.getNamedInterfaces().getByName("api")).isPresent();
                    assertThat(module.getNamedInterfaces().getByName("event")).isPresent();
                });
        modules.verify();
    }

    @Test
    void namedInterfacesExposeRecordsButNotListeners() {
        var modules =
                ApplicationModules.of(
                        BandUpApplication.class,
                        (com.tngtech.archunit.core.importer.ImportOption) location -> true);
        var interfaces = modules.getModuleByName("content").orElseThrow().getNamedInterfaces();
        var api = interfaces.getByName("api").orElseThrow();
        var event = interfaces.getByName("event").orElseThrow();
        assertThat(api.contains(com.bandup.modules.content.api.FixtureApi.class)).isTrue();
        assertThat(api.contains(com.bandup.modules.content.api.dto.FixtureView.class)).isTrue();
        assertThat(event.contains(com.bandup.modules.content.event.FixtureEvent.class)).isTrue();
        assertThat(event.contains(com.bandup.modules.content.event.listener.FixtureListener.class))
                .isFalse();
    }
}
