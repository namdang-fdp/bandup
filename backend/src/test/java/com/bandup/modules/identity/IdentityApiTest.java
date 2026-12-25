package com.bandup.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.database.PostgresTestBase;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.entity.LearnerProfile;
import com.bandup.modules.identity.repository.AppUserRepository;
import com.bandup.modules.identity.repository.LearnerProfileRepository;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@SpringBootTest
class IdentityApiTest {
    @Autowired IdentityApi identity;
    @Autowired AppUserRepository users;
    @Autowired LearnerProfileRepository profiles;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        PostgresTestBase.register(registry);
    }

    @Test
    void returnsKnownNamesOnly() {
        var an = users.save(new AppUser(UUID.randomUUID().toString(), "An"));
        var binh = users.save(new AppUser(UUID.randomUUID().toString(), "Bình"));
        assertThat(identity.displayNames(List.of(an.getId(), binh.getId(), UUID.randomUUID())))
                .isEqualTo(Map.of(an.getId(), "An", binh.getId(), "Bình"));
        assertThat(identity.displayNames(List.of())).isEmpty();
    }

    @Test
    void knowsWhereADayBegins() {
        var an = users.save(new AppUser(UUID.randomUUID().toString(), "An"));
        assertThat(identity.timeZone(an.getId())).isEqualTo(ZoneId.of("Asia/Ho_Chi_Minh"));
        var profile = new LearnerProfile(an.getId());
        profile.setTimezone("Europe/Paris");
        profiles.save(profile);
        assertThat(identity.timeZone(an.getId())).isEqualTo(ZoneId.of("Europe/Paris"));
    }
}
