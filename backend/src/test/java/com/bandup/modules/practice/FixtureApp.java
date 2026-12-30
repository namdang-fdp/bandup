package com.bandup.modules.practice;

import com.bandup.BandUpApplication;
import com.bandup.FastJobPolling;
import com.bandup.database.PostgresTestBase;
import com.bandup.modules.practice.event.listener.FixtureTaskListener;
import com.bandup.modules.practice.job.FixtureTaskJob;
import com.bandup.modules.practice.service.impl.FixtureTaskServiceImpl;

import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.TypeExcludeFilter;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.support.GenericApplicationContext;
import org.springframework.core.type.classreading.MetadataReader;
import org.springframework.core.type.classreading.MetadataReaderFactory;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
import java.util.List;

/**
 * Starts the real application with the task fixture on a given database. Starting it twice on the
 * same database is how the tests simulate a restart.
 */
final class FixtureApp {

    /** Jobs the fixture enqueued; those the application plans at its start also live there. */
    static final String FIXTURE_JOBS =
            "platform.jobrunr_jobs WHERE jobsignature LIKE '%FixtureTaskJob%'";

    private FixtureApp() {}

    static ConfigurableApplicationContext start(String database, String... properties) {
        List<String> all =
                new ArrayList<>(
                        List.of(
                                "server.port=0",
                                "BANDUP_DB_URL=" + PostgresTestBase.url(database),
                                "BANDUP_DB_USER=" + PostgresTestBase.POSTGRES.getUsername(),
                                "BANDUP_DB_PASSWORD=" + PostgresTestBase.POSTGRES.getPassword(),
                                "jobrunr.background-job-server.poll-interval-in-seconds=5",
                                "jobrunr.jobs.retry-back-off-time-seed=1"));
        all.addAll(List.of(properties));
        ConfigurableApplicationContext context =
                new SpringApplicationBuilder(BandUpApplication.class)
                        .sources(
                                FixtureTaskServiceImpl.class,
                                FixtureTaskListener.class,
                                FixtureTaskJob.class,
                                FastJobPolling.class)
                        // Keep other test components (ApiContractTest's) out of the scan.
                        .initializers(c ->
                                ((GenericApplicationContext) c)
                                        .getBeanFactory()
                                        .registerSingleton(
                                                "testTypeExcludeFilter",
                                                new TestComponentsExcluded()))
                        // Command-line arguments, unlike builder properties, override
                        // application.yml.
                        .run(all.stream().map(p -> "--" + p).toArray(String[]::new));
        // The fixture table lives only in tests; created after Flyway built the practice schema.
        context.getBean(JdbcTemplate.class)
                .execute(
                        "CREATE TABLE IF NOT EXISTS practice.fixture_task (id uuid PRIMARY KEY,"
                                + " input text NOT NULL, status text NOT NULL, reason text,"
                                + " attempts int NOT NULL DEFAULT 0, effects int NOT NULL DEFAULT 0)");
        return context;
    }

    /** What @SpringBootTest does for us: test components join only when listed explicitly. */
    static final class TestComponentsExcluded extends TypeExcludeFilter {
        @Override
        public boolean match(MetadataReader reader, MetadataReaderFactory factory) {
            var metadata = reader.getAnnotationMetadata();
            String name = TestComponent.class.getName();
            return metadata.hasAnnotation(name) || metadata.hasMetaAnnotation(name);
        }
    }
}
