package com.bandup;

import static org.awaitility.Awaitility.await;

import org.jobrunr.jobs.RecurringJob;
import org.jobrunr.jobs.states.StateName;
import org.jobrunr.server.BackgroundJobServer;
import org.jobrunr.server.tasks.steward.OnboardNewWorkTask;
import org.jobrunr.storage.StorageException;
import org.jobrunr.storage.StorageProvider;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.SmartLifecycle;
import org.springframework.context.annotation.Bean;
import org.springframework.context.event.EventListener;

import java.time.Duration;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Starts queued jobs within a moment in tests. JobRunr refuses to poll an SQL store more often than
 * every five seconds, but it also looks for work whenever a worker becomes free. This does the same
 * look on a short timer, next to the normal poll. Both lock the rows they take, so no job starts
 * twice. Retries, recurring jobs and orphans keep the pace of the normal poll.
 *
 * <p>Also lets no test start before the recurring jobs are planned. JobRunr plans all of them at
 * once, about a second after its start, and a test that counts jobs would see them appear.
 */
@TestConfiguration(proxyBeanMethods = false)
public class FastJobPolling {
    private static final Duration INTERVAL = Duration.ofMillis(200);

    @EventListener(ApplicationReadyEvent.class)
    void waitForRecurringJobs(ApplicationReadyEvent ready) {
        BackgroundJobServer server =
                ready.getApplicationContext()
                        .getBeanProvider(BackgroundJobServer.class)
                        .getIfAvailable();
        if (server == null) return;
        // JobRunr starts it on the same event, before or after this. A second start does nothing.
        server.start();
        StorageProvider store = server.getStorageProvider();
        await("the first plan of the recurring jobs")
                .atMost(Duration.ofSeconds(30))
                .pollInterval(Duration.ofMillis(50))
                .until(() ->
                        store.getRecurringJobs().stream().allMatch(job -> planned(store, job)));
    }

    private static boolean planned(StorageProvider store, RecurringJob job) {
        return store.getRecurringJobLatestScheduledInstant(job.getId(), StateName.values()) != null;
    }

    /** Does nothing in a context that runs without a job server. */
    @Bean
    SmartLifecycle fastJobPoller(ObjectProvider<BackgroundJobServer> servers) {
        return new Poller(servers.getIfAvailable());
    }

    private static final class Poller implements SmartLifecycle {
        private final BackgroundJobServer server;
        private ScheduledExecutorService timer;

        Poller(BackgroundJobServer server) {
            this.server = server;
        }

        @Override
        public synchronized void start() {
            if (server == null || timer != null) return;
            OnboardNewWorkTask work = new OnboardNewWorkTask(server);
            timer =
                    Executors.newSingleThreadScheduledExecutor(
                            Thread.ofPlatform().daemon().name("fast-job-polling").factory());
            timer.scheduleWithFixedDelay(
                    () -> look(work), 0, INTERVAL.toMillis(), TimeUnit.MILLISECONDS);
        }

        private void look(OnboardNewWorkTask work) {
            // The server starts after the context and announces itself first.
            if (!server.isRunning() || server.isNotReadyToProcessJobs()) return;
            try {
                work.runTaskThreadSafe();
            } catch (StorageException _) {
                // The normal poll reports a broken store. An exception here would end the timer.
            }
        }

        /** Runs before the server stops, so no job is taken that nobody will run. */
        @Override
        public synchronized void stop() {
            if (timer == null) return;
            timer.close();
            timer = null;
        }

        @Override
        public synchronized boolean isRunning() {
            return timer != null;
        }
    }
}
