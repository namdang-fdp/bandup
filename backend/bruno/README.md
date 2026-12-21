# BAND-11 HTTP checks

From `backend/`, run the Java tests with JDK 25 and `./mvnw -B -ntp clean verify`.

To also run the Bruno collection, install Bruno CLI 4.4.0 on PATH or use npm to supply it for this command.

```sh
npx --yes --package=@usebruno/cli@4.4.0 -- ./mvnw -B -ntp -Dbruno=true -Dtest=ApiContractTest test
```

With `bru` already on PATH, use `./mvnw -B -ntp -Dbruno=true -Dtest=ApiContractTest test`.

JUnit starts the application on a random loopback port and supplies the collection with its base URL and a temporary password. The test checks anonymous access (401), a guest (403), a reader (200) and OpenAPI (200). The sample controller and accounts exist only in this test. No separate server or environment file is needed.
