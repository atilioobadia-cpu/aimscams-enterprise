# Role-Based Field-Level Permissions

AIMSCAMS Enterprise supports field-level permission gating on top of route-level
permissions. Sensitive fields (e.g., interest rate, write-off approval) can be
restricted by role.

## Permission code convention

Field permissions use role grants with codes of the form:

```
field:{fieldKey}:{action}
```

- `fieldKey`: lowercase field identifier, e.g. `interest-rate`, `write-off-approval`,
  `penalty-rate`.
- `action`: `read`, `write`, or `approve`.

Wildcards: `field:*:write` grants write to all fields; `field:interest-rate:*`
grants all actions on that field.

## Behaviour (`FieldPermissionService`)

- If a user has **no** `field:*` grants at all, checks are permissive (backward
  compatible — route-level permissions remain authoritative).
- If field grants exist for the institution, the specific field+action must be
  granted; otherwise the request is rejected (HTTP 403).

## Applying to an endpoint

Inject `FieldPermissionService` and check before the mutation:

```csharp
if (!await fieldPermissions.IsAllowedAsync(user.Id, "interest-rate", "write", ct))
{
    return Results.Forbid();
}
```

## Current coverage

- Interest rate create/update gated on `field:interest-rate:write`.

## Extending

To gate a new sensitive field, add a check with an appropriate field key and
ensure the relevant role grants include the matching `field:{key}:{action}` code.