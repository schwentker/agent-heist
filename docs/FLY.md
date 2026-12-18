# Agent Heist on Fly.io

Robert runs these commands from the repository root with an authenticated `fly` CLI. The rehearsal uses one Machine in `sjc` and one `heist_data` volume. Phones submit pack entries only, and the gate uses canned package and registry results. The queue, fleet, scores, and policy reset on restart. The volume keeps evidence, voice cache, and the jingle.

## First deployment

1. Create the app and its volume.

   ```sh
   fly apps create agent-heist
   fly volumes create heist_data --app agent-heist --region sjc --size 1 --count 1
   ```

2. Prepare a private `agent-heist.fly.env` file in your home directory and stage it. Required names are `ADMIN_KEY`, `EVIDENCE_KEY_PEM`, and `EVIDENCE_PQ_SEED`. Use a random admin key, an Ed25519 private PEM in triple double quotes, and a 32-byte seed encoded as 64 hex digits. Keep the same signing keys across releases. If either key is absent on startup, the old JSONL file is archived with a timestamp and the next decision starts a new chain.

   ```sh
   fly secrets import --app agent-heist --stage < "$HOME/agent-heist.fly.env"
   fly secrets list --app agent-heist
   ```

   With both keys set, startup stops if the existing chain fails verification. Check the mounted file and restore the original signing keys if they changed. Add `ELEVENLABS_API_KEY` for synthesized voice and `NTFY_TOPIC` for presenter notifications if those beats are in the rehearsal. Use the CircleCI rehearsal cue with canned data. For a later live profile, add `ANTHROPIC_API_KEY` and change `MOCK` to `0` in `fly.toml`. The entrypoint then defaults `OFFLINE` to `0`. Add `JFROG_URL` and `JFROG_TOKEN` for Artifactory and `CIRCLECI_TOKEN` and `CIRCLECI_PROJECT` for live CircleCI. [Fly secrets import](https://docs.fly.io/flyctl/cmd/fly_secrets_import)

3. Deploy and confirm there is exactly one started Machine in `sjc`, with `heist_data` attached to it. Keep `--ha=false` on every deploy.

   ```sh
   fly deploy --app agent-heist --ha=false
   fly machine list --app agent-heist
   fly volumes list --app agent-heist
   fly checks list --app agent-heist
   curl -fsS https://agent-heist.fly.dev/healthz
   ```

4. Add the certificate and get Fly's DNS instructions.

   ```sh
   fly certs add heist.sandboxlabs.ai --app agent-heist
   fly certs setup heist.sandboxlabs.ai --app agent-heist
   ```

   In the Cloudflare `sandboxlabs.ai` zone, add a **DNS only** CNAME named `heist`. Use the `.fly.dev` target printed by `fly certs setup` for this app. Once DNS resolves and the certificate is ready, check the hostname. [Fly custom domains](https://docs.fly.io/networking/custom-domain)

   ```sh
   dig +short CNAME heist.sandboxlabs.ai
   fly certs check heist.sandboxlabs.ai --app agent-heist
   curl -fsS https://heist.sandboxlabs.ai/healthz
   ```

5. Upload the jingle from the repository root. Run the last two commands at the SFTP prompt.

   ```sh
   fly ssh sftp shell --app agent-heist --user node
   ```

   ```text
   put data/sfx/jingle.mp3 /data/sfx/jingle.mp3
   exit
   ```

   ```sh
   curl -fsS -o /dev/null https://heist.sandboxlabs.ai/api/sfx/jingle.mp3
   ```

## Rollback and shutdown

Find the image for the previous healthy release and paste the full image reference when prompted. Use that release's `fly.toml` with `--config` if the app configuration changed.

```sh
fly releases --image --app agent-heist
printf 'Previous image reference: '
read -r HEIST_ROLLBACK_IMAGE
fly deploy --app agent-heist --ha=false --image "$HEIST_ROLLBACK_IMAGE"
fly machine list --app agent-heist
fly checks list --app agent-heist
curl -fsS https://heist.sandboxlabs.ai/healthz
```

After rehearsal, scale to zero and verify the volume remains. To resume, repeat the deploy command with `--ha=false`. [Fly machine scaling](https://docs.fly.io/launch/scale-count)

```sh
fly scale count 0 --app agent-heist
fly machine list --app agent-heist
fly volumes list --app agent-heist
```

## Rehearsal checklist

1. Check that one Machine is healthy and its volume is attached.
2. Open `/board` and `/control` on the presenter devices and authenticate to the controls.
3. Scan the board QR with three phones on cellular and load `/play`.
4. Confirm phones show the selected packs and submit one pack entry on each phone.
5. Confirm the phones and board show the check sequence and final stamp.
6. Test presenter controls, approval, and the jingle with the venue sound system.
7. Run the CircleCI rehearsal cue, Q-day, and post-quantum re-key.
8. Check `/api/evidence/verify`, redeploy with the same keys, send another pack entry, and check the old and new links.
9. Soak `/api/events` through the public hostname for an hour at expected audience size and test a phone reconnect.
10. If the hosted checks fail by show cutoff, use the rehearsed laptop and Cloudflare quick tunnel.
