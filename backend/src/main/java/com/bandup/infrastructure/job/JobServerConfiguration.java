package com.bandup.infrastructure.job;

import com.bandup.infrastructure.side.Side;
import com.bandup.infrastructure.side.WorkStarted;
import com.bandup.infrastructure.side.WorkStopped;

import org.jobrunr.scheduling.RecurringJobPostProcessor;
import org.jobrunr.server.BackgroundJobServer;
import org.jobrunr.spring.autoconfigure.JobRunrStarter;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.beans.factory.support.BeanDefinitionRegistryPostProcessor;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.modulith.events.IncompleteEventPublications;

import java.util.Optional;

/**
 * Starts JobRunr when this side begins to work. By itself it would write its recurring jobs and
 * take work as soon as the application starts, next to a backend of another version.
 */
@Configuration(proxyBeanMethods = false)
class JobServerConfiguration {

    /**
     * JobRunr calls it at the start. Here it does nothing then, and stops the server at the end.
     */
    @Bean
    JobRunrStarter jobRunrStarter(Optional<BackgroundJobServer> server) {
        return new JobRunrStarter(server, Optional.empty()) {
            @Override
            public void startup() {}
        };
    }

    @Bean
    static BeanDefinitionRegistryPostProcessor recurringJobsWait() {
        return registry -> {
            String name = "recurringJobPostProcessor";
            if (registry.containsBeanDefinition(name)) registry.removeBeanDefinition(name);
        };
    }

    @Bean
    JobServerSwitch jobServerSwitch(
            ObjectProvider<BackgroundJobServer> server,
            ConfigurableListableBeanFactory beans,
            IncompleteEventPublications publications) {
        return new JobServerSwitch(server, beans, publications);
    }

    @Bean
    HealthIndicator jobServerHealth(ObjectProvider<BackgroundJobServer> server, Side side) {
        return () -> {
            boolean missing =
                    side.working() && server.stream().anyMatch(running -> !running.isRunning());
            return (missing ? Health.down() : Health.up()).build();
        };
    }

    record JobServerSwitch(
            ObjectProvider<BackgroundJobServer> server,
            ConfigurableListableBeanFactory beans,
            IncompleteEventPublications publications) {

        /** After RealtimeScheduler, which puts the data in order that jobs and events use. */
        @Order(1)
        @EventListener
        void start(WorkStarted started) {
            var recurring = new RecurringJobPostProcessor();
            recurring.setBeanFactory(beans);
            recurring.setEmbeddedValueResolver(beans::resolveEmbeddedValue);
            recurring.afterPropertiesSet();
            for (String name : beans.getBeanDefinitionNames())
                if (beans.containsSingleton(name))
                    recurring.postProcessAfterInitialization(beans.getSingleton(name), name);
            server.ifAvailable(BackgroundJobServer::start);
            // Otherwise the other side may be in the middle of them, and finishes them itself.
            if (started.unfinished()) publications.resubmitIncompletePublications(event -> true);
        }

        @EventListener
        void stop(WorkStopped stopped) {
            server.ifAvailable(BackgroundJobServer::stop);
        }
    }
}
