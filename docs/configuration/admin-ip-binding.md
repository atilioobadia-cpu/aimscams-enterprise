# Admin IP/Device Binding

AIMSCAMS Enterprise supports restricting administrative access to a configured
allow-list of client IP addresses (or CIDR ranges). When the allow-list is empty
the feature is disabled (no-op), so development is unaffected.

## Configuration

Set `Security:AdminIpAllowList` in `appsettings.Production.json` (or via the
`Security__AdminIpAllowList__0` environment variable) to a list of allowed IPs/CIDRs:

```json
"Security": {
  "AdminIpAllowList": ["203.0.113.10", "198.51.100.0/24"],
  "AdminPathPrefixes": ["/api/admin", "/api/users", "/api/roles", "/api/settings", "/api/branches"],
  "AdminRoles": ["Administrator", "SystemAdmin", "Admin"],
  "TrustedProxies": ["10.0.0.1"]
}
```

- `AdminIpAllowList`: IPs or CIDR ranges allowed for admin access. Empty = disabled.
- `AdminPathPrefixes`: request paths treated as administrative (default shown).
- `AdminRoles`: authenticated roles treated as administrative (default shown).
- `TrustedProxies`: proxy IPs whose `X-Forwarded-For` header is trusted.

## Behaviour

- Requests to admin paths or by admin-role users are checked against the allow-list.
- Client IP is resolved from `RemoteIpAddress`, or from `X-Forwarded-For` when the
  direct peer is a trusted proxy.
- Non-allowed IPs receive HTTP 403.
- Empty allow-list disables the check entirely (dev-friendly).

## Notes / limitations

- This is IP-based binding only; device fingerprinting is not implemented.
- IPv6 is supported (CIDR matching included).
- Behind a load balancer, configure `TrustedProxies` or all requests will appear
  to come from the proxy IP.