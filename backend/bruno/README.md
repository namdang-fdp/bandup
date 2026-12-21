# BAND-11 HTTP contract

Use Java 25, Node.js and Bruno CLI 4.4.0. Run from `backend/`. Generate a throwaway password in one shell, then start the test launcher in the background.

```sh
export CONTRACT_PASSWORD="$(openssl rand -hex 24)"
./mvnw -B -ntp test-compile spring-boot:test-run \
  -Dspring-boot.run.main-class=com.bandupcontract.ContractTestApplication &
launcher=$!
```

Wait for `Started ContractTestApplication`. In the same shell run

```sh
(cd bruno && npx --yes --package=@usebruno/cli@4.4.0 bru run --env local)
kill "$launcher"
unset CONTRACT_PASSWORD
```

The launcher binds to 127.0.0.1 on port 18081. Only the test classpath provides the controller and the in-memory Basic users. Never supply a real password. Anonymous requests must return 401, guest requests 403 and reader requests 200. The fourth request validates the generated OpenAPI path, security requirement and response schemas.

Run `./mvnw -B -ntp clean verify` separately for the Java tests. These start their own servers on random ports. The packaged application permits only GET /actuator/health. Redis is optional until a feature requires it.
