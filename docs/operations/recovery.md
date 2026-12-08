# Recovery

[Operations](README.md) · [Documentation](../README.md)

What to do when private files or notifications are left unresolved, and how to verify that stored
registers are intact. It is for platform staff and operators.

- [Before recovering anything](#before-recovering-anything)
- [Private files, notifications and providers](#private-files-notifications-and-providers)
- [Verifying stored records](#verifying-stored-records)

## Before recovering anything

Start with the affected record and its durable evidence, and restart a stopped worker with current
code. Staff never decide a company action
([how a company decision works](../business/README.md#how-a-company-decision-works)): a technical
retry supplies no new mandate. When a client lost a reply, replay the original company command with
its body and key and read its receipt.

## Private files, notifications and providers

Private files and their database references must remain consistent; hosted rebuild procedures are
maintained in private
[Ledova/infra](https://github.com/Ledova/infra/blob/main/docs/deployment.md#fresh-database-rebuilds).
`python manage.py reconcile_private_media --check` reports stray local uploads
([repairing stray uploads](jobs-and-storage.md#repairing-stray-uploads)).

Notification senders only defer a job, so the in-app inbox stays empty until a worker drains the
queue ([notifications](../engineering/backend.md#notifications)). A 200 from `GET /health/` proves
nothing beyond the process
([hosted instance checks](https://github.com/Ledova/infra/blob/main/docs/deployment.md#hosted-instance-checks)).

## Verifying stored records

This operator command runs from `backend/` on the operator connection; application connections read
only their company's rows.

### Verifying the stored register

```bash
python manage.py register_foundation verify --token TOKEN_UUID
```

The command replays a share class's stored event chain, rechecking each entry's hash and the
holdings projection, and prints the register and token ids, event count, positive-holding member
count, issued supply and head hash. Success proves storage integrity; it does not prove director
approval.

Next: [jobs and storage](jobs-and-storage.md) or [operator console](operator-console.md).
