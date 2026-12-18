# Cloud notifications

Notifications no longer require an always-on Mac. The GitHub Actions workflow
`.github/workflows/notifications.yml` sends the same Web Push payloads as the
previous local sender. It runs in GitHub's hosted environment.

## One-time owner setup

1. From any browser, open
   [the setup page](https://eman2xr.github.io/vietwars/push-setup.html).
   Generate a random 256-bit secret, copy it, and save it as the Actions
   repository secret `VIETWARS_PUSH_SEED` in
   [GitHub's secure secret form](https://github.com/eman2XR/vietwars/settings/secrets/actions/new).
   The value must be 64 hexadecimal characters. Do not put it in chat, logs,
   a repository file, a GitHub issue or an Actions variable. The setup page
   generates it locally and cannot send it over the network.
2. Run [Cloud notifications](https://github.com/eman2XR/vietwars/actions/workflows/notifications.yml)
   manually on **main** with mode **setup**. This is restricted to the owner.
   The job derives two independent P-256 key pairs from the secret and commits
   only their public keys to `web/push.json`, then dispatches the Pages deploy.
   Wait for Pages to succeed. Never run setup with a different seed
   accidentally: every device must then reconnect.
3. On each iPhone/iPad, open Tiếng Việt from the Home Screen and go to Settings →
   Notifications → Reconnect notifications (or Turn off, then Notify me).
   On desktop Safari, use the same Settings. The app's existing GitHub token
   must be present so it can post the encrypted request. Allow notifications
   in the OS. You should get a welcome notification when the cloud run
   processes the request.
4. To test later, run Cloud notifications with mode **test**. A successful
   run reports how many push services accepted a notification; only seeing
   it on the device confirms delivery. **check** processes outstanding
   registrations without sending a general test.

## How it works

- New owner-authored registration issues contain only an encrypted subscription.
  The sender reconstructs the current subscriptions in memory from these
  issues, rejects other authors and old or malformed key generations, and
  deduplicates by endpoint. Accepted welcomes close their requests.
- After a successful Pages deployment, the workflow compares the previously
  successful deployed index with the new one. Only newly indexed lessons
  are announced. A failed build or ordinary content edit does not send an
  issue alert.
- Marked answers from trusted repository collaborators notify the learner.
  A scheduled check at 09:17 UTC sends a review reminder when words are
  due and no unplayed issue is waiting; manual checks don't send review
  reminders. GitHub may delay scheduled jobs.
- Private endpoints, subscription keys and the seed are not logged, cached,
  committed, or saved as workflow artifacts. Delivery uses HTTPS allowlisted
  push-service hosts without redirects. Public registration issues remain
  encrypted. No extra PAT or cloud service is needed by the sender: GitHub
  provides a job-scoped token with the least permissions required.

## Troubleshooting

- Missing secret: add it via the secret form. Do not publish it.
- Key mismatch: verify the intended secret was configured and run setup.
- Zero subscriptions: on the actual Home Screen app, reconnect and ensure
  the existing site GitHub token syncs the request.
- A push service accepting the notification is not proof that iOS displayed it;
  check the app and OS notification settings. If needed, use check/test.
- To rotate after a lost or compromised seed, deliberately replace the secret,
  run setup, wait for deployment and reconnect each device. The old local Mac
  keys and old subscriptions cannot be recovered by the cloud sender.

The legacy `scripts/push.mjs` cryptography and commands remain for tests and
historical compatibility. Do not run its local sender or the old reminders
alongside the cloud workflow.
