# A warm reader for saved HTML

Use the library in an existing Node process for the lowest overhead. Use this optional container when the reader needs a separate memory budget and the caller needs to recover completed answers after a restart. For web visits and agent crawls, leave one installed `coldblood mcp` process open.

This reader runs the same sealed Blood page, judge and site modules as the crawler. It accepts HTML from one trusted producer over a private Unix socket. URLs provide a base for links. There is no downloader, browser, HTTP listener or published port. The image runs as the unprivileged Node user with the network disabled by the supplied Compose configuration.

## Try a batch

Run these commands from the repository root on a Docker host with Compose. The build needs access to the base image and npm. The resulting service works offline.

```sh
docker compose -f worker/compose.yaml config --quiet
docker compose -f worker/compose.yaml build reader
docker compose -f worker/compose.yaml up -d --no-build --wait --wait-timeout 45
docker compose -f worker/compose.yaml exec -T reader node worker/client.mjs <<'EOF'
{"id":"coast-1","url":"https://example.org/","html":"<main><p>Field notes from the coast.</p></main>"}
{"op":"get","id":"coast-1"}
EOF
```

Each UTF-8 line gets a JSON reply with the same ID. Keep the pipe open for a batch. Starting a new client for every page adds process startup to each read.

- A read takes a unique ID of 1–64 ASCII letters, digits, hyphens or underscores, an absolute HTTP or HTTPS URL and a string of saved HTML. Optional fields are `status` (default 200), `sharp` and `foot` (default false).
- Success returns `page`, `letters`, `wall` and `empty` from the crawler. Check for an `error` on each line. A transport failure can interrupt a batch. Keep a copy of outstanding input and replay any unanswered requests with the same IDs. Identical retries return the recorded answer. Reusing an outstanding ID for different input returns an error.
- The reader persists input before parsing, replaces it with the answer before replying and retries an interrupted read once on startup. A second interruption records an error. Use `get` to retrieve a saved answer. After saving the result on the caller's side, acknowledge it with `ack`. A true acknowledgement releases a slot. False means no completed answer with that ID was present. Use a fresh ID for every new job.
- The limit is 32 outstanding jobs, including unacknowledged results. On `full`, collect and acknowledge existing results before retrying. Each line can hold at most 8 MiB before the newline. Results above 8 MiB return an explicit error. Each engine has a 128 MiB memory limit. The container has one CPU and 512 MiB with no extra swap.
- Treat the volume as private. It contains page data and results. Only trusted operators should be able to run the client or access the volume. Only one reader may own it. Do not scale this service against the same volume.

Once the example result is safe, release it and stop the reader.

```sh
printf '%s\n' '{"op":"ack","id":"coast-1"}' | docker compose -f worker/compose.yaml exec -T reader node worker/client.mjs
docker compose -f worker/compose.yaml stop -t 20
```

Restart explicitly with the same Compose project and volume using the `up` command above. Automatic restart is off. Stopping the container keeps the volume.

## Verify on a disposable Docker runner

After the image build, run `npm ci --ignore-scripts && npm run build && node worker/check.mjs` from the repository root. The check uses a separate test project, stops its own process abruptly, verifies recovery and compares all output fields with the library. It leaves its test volume on that runner. Use an ephemeral Linux machine with cgroup v2 for the memory reading.
