package com.bandup.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.BandUpApplication;
import com.bandup.modules.content.api.FixtureApi;
import com.bandup.modules.content.api.dto.FixtureView;
import com.bandup.modules.content.event.FixtureEvent;
import com.bandup.modules.content.event.listener.FixtureListener;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

import com.tngtech.archunit.core.importer.ImportOption;

class ModulesTest {
    @Test
    void discoversExactlyTheBusinessModules() {
        var modules = ApplicationModules.of(BandUpApplication.class);
        assertThat(modules.stream().map(m -> m.getIdentifier().toString()))
                .containsExactlyInAnyOrder(
                        "control",
                        "identity",
                        "intake",
                        "billing",
                        "content",
                        "practice",
                        "vocabulary",
                        "analytics",
                        "engagement",
                        "room",
                        "community",
                        "monitor",
                        "town");
        modules.forEach(module -> {
            assertThat(module.getNamedInterfaces().getByName("api")).isPresent();
            assertThat(module.getNamedInterfaces().getByName("event")).isPresent();
        });
        modules.verify();
    }

    @Test
    void namedInterfacesExposeRecordsButNotListeners() {
        var modules =
                ApplicationModules.of(BandUpApplication.class, (ImportOption) location -> true);
        var interfaces = modules.getModuleByName("content").orElseThrow().getNamedInterfaces();
        var api = interfaces.getByName("api").orElseThrow();
        var event = interfaces.getByName("event").orElseThrow();
        assertThat(api.contains(FixtureApi.class)).isTrue();
        assertThat(api.contains(FixtureView.class)).isTrue();
        assertThat(event.contains(FixtureEvent.class)).isTrue();
        assertThat(event.contains(FixtureListener.class)).isFalse();
    }
}
