package com.bandup.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import javax.tools.ToolProvider;

import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.importer.ClassFileImporter;

// Compile outside the application classpath so intentional violations cannot pollute Modulith.
class ArchitectureFixturesTest {
    @TempDir Path root;
    private final List<String> sources = new ArrayList<>();
    private final List<Example> examples = new ArrayList<>();

    record Example(int rule, String good, String bad) {}

    String source(String name, String definition) throws IOException {
        String fqcn = "com.bandup." + name;
        int dot = fqcn.lastIndexOf('.');
        Path path = root.resolve(fqcn.replace('.', '/') + ".java");
        Files.createDirectories(path.getParent());
        Files.writeString(
                path,
                "package "
                        + fqcn.substring(0, dot)
                        + "; public "
                        + definition.replace("#", fqcn.substring(dot + 1)));
        sources.add(path.toString());
        return fqcn;
    }

    String field(String name, String target) throws IOException {
        return source(name, "class # { " + target + " value; }");
    }

    void pair(int rule, String good, String bad) {
        examples.add(new Example(rule, good, bad));
    }

    @Test
    void eachRuleDetectsItsOwnViolation() throws IOException {
        String api = source("modules.content.api.ContentApi", "interface # {}");
        String dto = source("modules.content.api.dto.Item", "record #() {}");
        String event = source("modules.practice.event.DoneEvent", "record #() {}");
        String listener = field("modules.analytics.event.listener.DoneListener", event);
        String entity = source("modules.practice.attempt.entity.Attempt", "class # {}");
        String repo =
                source("modules.practice.attempt.repository.AttemptRepository", "interface # {}");
        String service =
                source("modules.practice.attempt.service.AttemptService", "interface # {}");
        String impl = "modules.practice.attempt.service.impl.";
        String controller = "modules.practice.attempt.controller.";
        String valid = field(impl + "ReadServiceImpl", api);
        pair(
                1,
                valid,
                field(
                        impl + "PeerServiceImpl",
                        source("modules.vocabulary.api.WordApi", "interface # {}")));
        pair(1, valid, source("modules.unregistered.api.ExtraApi", "interface # {}"));
        pair(
                1,
                valid,
                field(
                        impl + "BypassServiceImpl",
                        source(
                                "modules.content.catalog.repository.ItemRepository",
                                "interface # {}")));
        pair(1, listener, field(impl + "InternalServiceImpl", listener));
        pair(
                1,
                field(impl + "ViewServiceImpl", dto),
                field("modules.identity.service.impl.UpwardServiceImpl", api));
        pair(
                1,
                field("modules.practice.scoring.service.impl.ScoreServiceImpl", service),
                field("modules.practice.unknown.service.BadService", service));
        pair(
                1,
                field("modules.practice.scoring.service.impl.ReadServiceImpl", entity),
                field(
                        impl + "RoomServiceImpl",
                        source("modules.room.api.RoomApi", "interface # {}")));
        // Room sits on top: it calls everyone, and even the layer below only hears its events.
        String studied = source("modules.room.event.StudiedEvent", "record #() {}");
        pair(
                1,
                field(
                        "modules.room.service.impl.RoomServiceImpl",
                        source("modules.community.api.CommunityApi", "interface # {}")),
                field("modules.engagement.service.impl.PeekServiceImpl", studied));
        pair(
                1,
                field("modules.engagement.event.listener.StudiedListener", studied),
                field(
                        "modules.engagement.service.impl.RoomServiceImpl",
                        "com.bandup.modules.room.api.RoomApi"));
        String friends = "modules.community.service.impl.";
        pair(
                1,
                field(friends + "ReadServiceImpl", api),
                field(
                        friends + "PeerServiceImpl",
                        source("modules.engagement.api.StreakApi", "interface # {}")));
        String importing = "modules.content.importing.service.impl.";
        String rules = source("modules.content.catalog.policy.ExamPolicy", "class # {}");
        for (String shared :
                List.of(
                        source("modules.content.catalog.dto.request.SaveRequest", "record #() {}"),
                        source("modules.content.catalog.enumType.Skill", "enum # {}"))) {
            String name = shared.substring(shared.lastIndexOf('.') + 1);
            pair(
                    1,
                    field(importing + name + "ServiceImpl", shared),
                    field(importing + name + "PolicyServiceImpl", rules));
        }
        String endpoint = field(controller + "ReadController", service);
        pair(2, endpoint, field(controller + "WriteController", repo));
        pair(
                2,
                endpoint,
                source(
                        controller + "LeakController",
                        "class # { java.util.List<" + entity + "> leak(){ return null; } }"));
        for (String path : List.of("api.dto", "event", "attempt.dto.response")) {
            String pkg = "modules.practice." + path + ".";
            pair(
                    3,
                    source(pkg + "Safe", "record #(long id) {}"),
                    source(pkg + "Leak", "record #(java.util.List<" + entity + "> items) {}"));
        }
        pair(
                4,
                field(impl + "WriteServiceImpl", repo),
                field("modules.practice.scoring.service.impl.WriteServiceImpl", repo));
        pair(
                4,
                field("modules.practice.attempt.job.SaveJob", repo),
                field("modules.content.catalog.job.SaveJob", repo));
        for (var entry : ArchitectureRulesTest.SUFFIX.entrySet()) {
            String role = entry.getKey(), suffix = entry.getValue();
            String pkg = "modules.billing." + role + ".";
            String good = source(pkg + "Pay" + suffix, "class # {}");
            pair(7, good, source(pkg + "Wrong", "class # {}"));
            if (Set.of("Listener", "Job", "Mapper").contains(suffix))
                pair(5, good, source("modules.billing.service.Pay" + suffix, "class # {}"));
        }
        String client = "org.springframework.web.client.RestClient";
        pair(
                6,
                field(
                        "infrastructure.RedisAdapter",
                        "org.springframework.data.redis.core.StringRedisTemplate"),
                field(
                        impl + "RedisServiceImpl",
                        "org.springframework.data.redis.core.StringRedisTemplate"));
        pair(
                6,
                field(
                        "infrastructure.LegacyAdapter",
                        "org.springframework.web.client.RestTemplate"),
                field(impl + "LegacyServiceImpl", "org.springframework.web.client.RestTemplate"));
        pair(
                6,
                field("infrastructure.HttpAdapter", client),
                field(impl + "DirectServiceImpl", client));
        pair(
                2,
                endpoint,
                field(controller + "BypassController", "com.bandup.infrastructure.HttpAdapter"));
        for (String pkg : List.of("common", "infrastructure"))
            pair(8, field(pkg + ".Value", "String"), field(pkg + ".Coupled", api));

        String guard = "@org.springframework.security.access.prepost.PreAuthorize(\"x\") ";
        String route = "@org.springframework.web.bind.annotation.GetMapping void ";
        String open = source(controller + "OpenController", "class # { " + route + "read(){} }");
        pair(
                9,
                source(
                        controller + "MethodController",
                        "class # { " + guard + route + "read(){} void helper(){} }"),
                open);
        // Annotations may follow the public modifier that source() writes.
        pair(
                9,
                source(controller + "ClassController", guard + "class # { " + route + "read(){} }"),
                source(
                        controller + "HalfController",
                        "class # { " + guard + route + "read(){} " + route + "list(){} }"));

        assertThat(
                        ToolProvider.getSystemJavaCompiler()
                                .run(null, null, null, sources.toArray(String[]::new)))
                .isZero();
        var classes = new ClassFileImporter().importPath(root);
        assertThat(examples.stream().map(Example::rule).distinct())
                .containsExactlyInAnyOrder(1, 2, 3, 4, 5, 6, 7, 8, 9);
        for (var example : examples) {
            var rule = ArchitectureRulesTest.RULES.get(example.rule - 1);
            var report =
                    rule.evaluate(
                                    classes.that(
                                            DescribedPredicate.describe(
                                                    "fixture pair",
                                                    c ->
                                                            c.getName().equals(example.good)
                                                                    || c.getName()
                                                                            .equals(example.bad))))
                            .getFailureReport();
            assertThat(report.getDetails())
                    .as(example.toString())
                    .isNotEmpty()
                    .allSatisfy(detail ->
                            assertThat(detail)
                                    .startsWith(example.bad + " must ")
                                    .contains(
                                            rule.getDescription()
                                                    .split(", because")[0]
                                                    .replace("classes should ", "")));
        }
    }
}
