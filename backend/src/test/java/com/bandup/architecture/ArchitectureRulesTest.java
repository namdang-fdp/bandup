package com.bandup.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;

class ArchitectureRulesTest {
    private static final String ROOT = "com.bandup.modules.";
    private static final Map<String, Integer> LEVEL =
            Map.ofEntries(
                    Map.entry("control", 0),
                    Map.entry("identity", 1),
                    Map.entry("billing", 1),
                    Map.entry("town", 1),
                    Map.entry("intake", 2),
                    Map.entry("content", 3),
                    Map.entry("practice", 4),
                    Map.entry("vocabulary", 5),
                    Map.entry("analytics", 6),
                    Map.entry("engagement", 6),
                    Map.entry("community", 6),
                    Map.entry("room", 7),
                    Map.entry("monitor", 8));
    private static final Map<String, Set<String>> SLICES =
            Map.of(
                    "practice", Set.of("attempt", "scoring", "speaking", "mockexam", "listening"),
                    "content",
                            Set.of(
                                    "catalog",
                                    "review",
                                    "importing",
                                    "generation",
                                    "topic",
                                    "lesson"));
    static final Map<String, String> SUFFIX =
            Map.ofEntries(
                    Map.entry("controller", "Controller"),
                    Map.entry("service", "Service"),
                    Map.entry("service.impl", "ServiceImpl"),
                    Map.entry("repository", "Repository"),
                    Map.entry("mapper", "Mapper"),
                    Map.entry("dto.request", "Request"),
                    Map.entry("dto.response", "Response"),
                    Map.entry("event", "Event"),
                    Map.entry("event.listener", "Listener"),
                    Map.entry("job", "Job"),
                    Map.entry("mcp", "Tools"),
                    Map.entry("policy", "Policy"));

    record Location(String module, String slice, String role) {
        static Location of(JavaClass type) {
            String pkg = type.getPackageName();
            if (!pkg.startsWith(ROOT)) return new Location("", "", pkg);
            String[] parts = pkg.substring(ROOT.length()).split("\\.", 3);
            String module = parts[0];
            if (parts.length == 1) return new Location(module, "", "");
            if (SLICES.getOrDefault(module, Set.of()).contains(parts[1]))
                return new Location(module, parts[1], parts.length == 3 ? parts[2] : "");
            return new Location(module, "", pkg.substring(ROOT.length() + module.length() + 1));
        }

        boolean business() {
            return !module.isEmpty();
        }

        boolean in(String name) {
            return role.equals(name) || role.startsWith(name + ".");
        }

        boolean valid(JavaClass type) {
            if (!business()) return true;
            if (!LEVEL.containsKey(module)) return false;
            return switch (role) {
                case "api" -> slice.isEmpty() && type.isInterface();
                case "api.dto", "event" -> slice.isEmpty() && type.isRecord();
                case "event.listener" -> slice.isEmpty();
                case "entity", "enumType", "exception" -> true;
                default -> SUFFIX.containsKey(role);
            };
        }

        boolean allows(Location target, JavaClass type) {
            if (!business() || !target.business()) return true;
            if (module.equals(target.module)) {
                return slice.equals(target.slice)
                        || target.slice.isEmpty()
                        || target.in("entity")
                        || target.in("dto")
                        || target.role.equals("enumType")
                        || target.role.equals("service") && type.isInterface();
            }
            if (!LEVEL.containsKey(module) || !LEVEL.containsKey(target.module)) return false;
            if (target.role.equals("event"))
                return role.equals("event.listener") && type.isRecord();
            return LEVEL.get(module) > LEVEL.get(target.module)
                    && (target.role.equals("api") && type.isInterface()
                            || target.role.equals("api.dto") && type.isRecord());
        }
    }

    private static boolean entity(JavaClass c) {
        return Location.of(c).in("entity") || c.isAnnotatedWith("jakarta.persistence.Entity");
    }

    private static boolean adapter(JavaClass c) {
        String name = c.getName();
        return List.of(
                                "org.springframework.data.redis.core.RedisOperations",
                                "org.springframework.data.redis.core.RedisTemplate",
                                "org.springframework.web.client.RestTemplate",
                                "org.springframework.web.client.RestClient")
                        .stream()
                        .anyMatch(n -> name.startsWith(n + "$") || c.isAssignableTo(n))
                || List.of(
                                "software.amazon.awssdk.services.s3.",
                                "com.amazonaws.services.s3.",
                                "io.minio.",
                                "vn.payos.",
                                "com.resend.",
                                "com.sendgrid.",
                                "software.amazon.awssdk.services.ses",
                                "jakarta.mail.",
                                "org.springframework.mail.")
                        .stream()
                        .anyMatch(name::startsWith);
    }

    private static boolean placed(JavaClass c, Location from) {
        String name = c.getSimpleName();
        boolean listener =
                name.endsWith("Listener")
                        || c.getMethods().stream()
                                .anyMatch(m ->
                                        m.isAnnotatedWith(
                                                        "org.springframework.modulith.events.ApplicationModuleListener")
                                                || m.isAnnotatedWith(
                                                        "org.springframework.context.event.EventListener"));
        boolean job =
                name.endsWith("Job")
                        || c.getMethods().stream()
                                .anyMatch(
                                        m -> m.isAnnotatedWith("org.jobrunr.jobs.annotations.Job"));
        boolean mapper = name.endsWith("Mapper") || c.isAnnotatedWith("org.mapstruct.Mapper");
        return (!listener || from.role.equals("event.listener"))
                && (!job || from.role.equals("job"))
                && (!mapper || from.role.equals("mapper"));
    }

    private static boolean guarded(JavaClass c) {
        String guard = "org.springframework.security.access.prepost.PreAuthorize";
        String route = "org.springframework.web.bind.annotation.RequestMapping";
        return c.isAnnotatedWith(guard)
                || c.getMethods().stream()
                        .filter(m -> m.isAnnotatedWith(route) || m.isMetaAnnotatedWith(route))
                        .allMatch(m -> m.isAnnotatedWith(guard));
    }

    interface Targets {
        boolean test(Predicate<JavaClass> predicate);
    }

    interface Check {
        boolean accepts(JavaClass c, Location from, Targets allTargets);
    }

    private static ArchRule rule(String description, String reason, Check check) {
        return classes()
                .should(
                        new ArchCondition<JavaClass>(description) {
                            public void check(JavaClass c, ConditionEvents events) {
                                if (c.getSimpleName().equals("package-info")) return;
                                var from = Location.of(c);
                                List<String> violations = new ArrayList<>();
                                boolean ok =
                                        check.accepts(
                                                c,
                                                from,
                                                predicate -> {
                                                    for (var d :
                                                            c.getDirectDependenciesFromSelf()) {
                                                        if (!predicate.test(d.getTargetClass()))
                                                            violations.add(d.getDescription());
                                                    }
                                                    return violations.isEmpty();
                                                });
                                if (!ok)
                                    events.add(
                                            SimpleConditionEvent.violated(
                                                    c,
                                                    c.getName()
                                                            + " must "
                                                            + description
                                                            + " "
                                                            + violations));
                            }
                        })
                .because(reason);
    }

    static final List<ArchRule> RULES =
            List.of(
                    rule(
                            "respect module and slice contracts",
                            "only declared public contracts may couple features",
                            (c, f, all) ->
                                    f.valid(c) && all.test(t -> f.allows(Location.of(t), t))),
                    rule(
                            "keep controllers and MCP tools on service interfaces and DTOs",
                            "entry points must not implement business logic",
                            (c, f, all) ->
                                    !(f.in("controller") || f.in("mcp"))
                                            || all.test(t -> {
                                                var d = Location.of(t);
                                                return !entity(t)
                                                        && !d.in("com.bandup.infrastructure")
                                                        && (!d.business()
                                                                || d.in("dto")
                                                                || d.in("mcp")
                                                                || d.role.equals("service")
                                                                        && t.isInterface());
                                            })),
                    rule(
                            "exclude entities from contracts",
                            "persistence must stay internal",
                            (c, f, all) ->
                                    !(f.in("api") || f.in("dto") || f.role.equals("event"))
                                            || !entity(c) && all.test(t -> !entity(t))),
                    rule(
                            "restrict repository access to local implementations and jobs",
                            "writes belong to the owning slice",
                            (c, f, all) ->
                                    all.test(t -> {
                                        var d = Location.of(t);
                                        return !d.in("repository")
                                                || f.module.equals(d.module)
                                                        && f.slice.equals(d.slice)
                                                        && (f.role.equals("service.impl")
                                                                || f.role.equals("job"));
                                    })),
                    rule(
                            "place listeners, jobs and mappers by role",
                            "entry points must be discoverable",
                            (c, f, all) -> !f.business() || placed(c, f)),
                    rule(
                            "keep clients in infrastructure",
                            "adapters own external I/O",
                            (c, f, all) ->
                                    f.in("com.bandup.infrastructure")
                                            || all.test(t -> !adapter(t))),
                    rule(
                            "use role suffixes",
                            "names identify architectural roles",
                            (c, f, all) ->
                                    !c.isTopLevelClass()
                                            || c.getSimpleName()
                                                    .endsWith(SUFFIX.getOrDefault(f.role, ""))
                                            || f.role.equals("mapper")
                                                    && c.getSimpleName().endsWith("MapperImpl")
                                                    && c.getRawInterfaces().stream()
                                                            .anyMatch(i ->
                                                                    i.isAnnotatedWith(
                                                                            "org.mapstruct.Mapper"))),
                    rule(
                            "keep shared code independent",
                            "common and infrastructure cannot depend on business modules",
                            (c, f, all) ->
                                    !(f.in("com.bandup.common")
                                                    || f.in("com.bandup.infrastructure"))
                                            || all.test(t -> !Location.of(t).business())),
                    rule(
                            "declare @PreAuthorize on every route",
                            "the security filter only asks for a session",
                            (c, f, all) -> guarded(c)));

    @Test
    void productionFollowsAllRules() {
        var code =
                new ClassFileImporter()
                        .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                        .importPackages("com.bandup");
        RULES.forEach(rule -> rule.check(code));
    }
}
