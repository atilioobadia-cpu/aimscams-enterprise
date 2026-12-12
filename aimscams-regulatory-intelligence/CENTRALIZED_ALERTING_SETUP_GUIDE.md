# Centralized Alerting Setup Guide

**Date:** 2026-12-05

## Integration

The `AlertDispatcher` supports `IAlertProvider` interface. Add providers for SMTP and webhook.

## Required configuration

```
Alerting:Smtp:Host = <smtp host>
Alerting:Smtp:Port = <port>
Alerting:Smtp:Username = <username>
Alerting:Smtp:Password = <password>
Alerting:Webhook:Url = <webhook url>
```

## Events and severity

| Event | Severity | Source |
|---|---|---|
| Database unreachable | Critical | OperationalMonitoringService |
| Accrual job failed | High | InterestAccrualSchedulerHostedService |
| Accrual blocked (config) | High | AutomatedInterestAccrualService |
| Backup failed | High | BackupService / BackupSchedulerHostedService |
| Stale backup | Medium | OperationalMonitoringService |
| Scheduler missed execution | Medium | InterestAccrualSchedulerHostedService |
| Reconciliation variance | Medium | TransactionPostingService |

## Retry and failure handling

- `AlertDispatcher` suppresses duplicate alerts within 15-minute window.
- Provider failures are logged but do not throw.
- Retry is provider-specific.

## Test procedure

1. Configure `LogAlertProvider` (already implemented, no credentials needed).
2. Call `AlertDispatcher.DispatchAsync("test", "body", ct)`.
3. Verify log output contains "ALERT [test]: body".

## Required evidence
- Provider configuration (sanitized).
- Successful test delivery screenshot/log.
- Failure/retry evidence.
- Alert recipient confirmation.

**Status:** IMPLEMENTED — EXTERNAL ACTIVATION REQUIRED.
EOF
echo done