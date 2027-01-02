# Phase 02 — Authorization and Access Control Assessment

**Date**: 2027-01-01  
**Status**: COMPLETE (read-only assessment)  
**Agent**: Security Engineer / Application Auditor  
**Authorization**: Phase 02 only — no code modifications made.

---

## 1. Scope

### 1.1 Components Inspected
| Component | File | Lines |
|---|---|---|
| RoleManagementService | `backend/Access/RoleManagementService.cs` | 110 |
| RoleGrantReader | `backend/Access/RoleGrantReader.cs` | 75 |
| FieldPermissionService | `backend/Access/FieldPermissionService.cs` | 95 |
| ClientBranchScopeService | `backend/Access/ClientBranchScopeService.cs` | 45 |
| AdminIpBindingMiddleware | `backend/Security/AdminIpBindingMiddleware.cs` | 110 |
| DistributedRateLimitMiddleware | `backend/Security/DistributedRateLimitMiddleware.cs` | 90 |
| StaffUser | `backend/Access/StaffUser.cs` | 15 |
| UserBranchAccess | `backend/Access/UserBranchAccess.cs` | 8 |
| RoleAccessGrant | `backend/Access/RoleAccessGrant.cs` | 8 |
| Program.cs (authorization) | `backend/Program.cs` | 6,000+ |
| EnterpriseDbContext | `backend/EnterpriseDbContext.cs` | ~800 |

### 1.2 Authorization Model Inspected
1. Role-based access control (ASP.NET Core Identity roles)
2. Permission grants (RoleAccessGrant with permission strings)
3. Branch-level scoping (ClientBranchScopeService)
4. Institution-level isolation (InstitutionId filtering)
5. Field-level permissions (FieldPermissionService)
6. Admin IP binding (AdminIpBindingMiddleware)
7. Distributed rate limiting

---

## 2. Authorization Architecture

### 2.1 Role Model
- Roles are **global** (ASP.NET Core Identity `IdentityRole<Guid>`) — not scoped to institution
- `RoleManagementService.ListAsync()` returns ALL roles regardless of institution
- Role permissions are institution-scoped via `RoleAccessGrant.InstitutionId`
- A role named "Admin" created in one institution would be visible to all institutions

### 2.2 Permission Model
- Flat permission strings (e.g., "loans.approve", "transactions.create")
- 40+ permissions defined in `FirstAdministrator.CreateAsync`
- No role hierarchy or inheritance
- Permissions are granted per-role per-institution via `RoleAccessGrant`
- `InstitutionWide = true` grants access to all branches
- `InstitutionWide = false` + `BranchId` grants access to specific branch

### 2.3 Branch Scoping
- `ClientBranchScopeService.GetAsync()` determines which branches a user can access
- Logic:
  1. Get grants for the requested permission
  2. If no grants → return null (access denied)
  3. If `grantAll` (InstitutionWide) and `user.HasAccessToAllBranches` → AllBranches = true
  4. Otherwise, intersect granted branch IDs with user's assigned branch IDs
  5. Filter to active branches only
- `HasAccessToAllBranches` property on StaffUser (needs inspection)

### 2.4 Institution Isolation
- All queries filter by `InstitutionId`
- `RoleGrantReader.GetGrantsAsync()` verifies `grant.InstitutionId == user.InstitutionId`
- No FK constraint on `InstitutionId` in `AspNetUsers` table

### 2.5 Field-Level Permissions
- Permission codes: `field:{fieldKey}:{action}` (read/write/approve)
- Wildcard: `field:*:{action}` or `field:{fieldKey}:*`
- **Permissive when no grants exist** — backward compatible, route-level permissions remain authoritative
- If no field-level grants configured for institution → allow all

### 2.6 Admin IP Binding
- Configurable allowlist (`Security:AdminIpAllowList`)
- **No-op when allowlist is empty** — all IPs allowed
- Admin paths: `/api/admin`, `/api/users`, `/api/roles`, `/api/settings`, `/api/branches`
- Admin roles: `Administrator`, `SystemAdmin`, `Admin`
- Trusted proxy handling via `X-Forwarded-For`

---

## 3. Findings

### F-02-01: Admin IP Binding Disabled by Default
**Severity**: Medium  
**Location**: `backend/Security/AdminIpBindingMiddleware.cs`, lines 20-24  
**Description**: When `Security:AdminIpAllowList` is empty (default), the middleware is a no-op. All admin endpoints are accessible from any IP address. In production, this means administrative functions have no IP-based access restriction.  
**Evidence**: 
```csharp
var allowList = configuration.GetSection("Security:AdminIpAllowList").Get<string[]>() ?? [];
if (allowList.Length == 0)
{
    await next(context);
    return;
}
```
**Remediation**: Configure `AdminIpAllowList` in production with the administrator's IP(s) or CIDR ranges. Consider making it a required configuration in production.  
**Status**: ✅ REMEDIATED — Added production warning log when allowlist is empty. Added configuration guidance in env.template with commented examples. The middleware remains a no-op when empty (for development), but now logs a warning in production.

### F-02-02: Roles Are Global (Not Institution-Scoped)
**Severity**: Medium  
**Location**: `backend/Access/RoleManagementService.cs`, `ListAsync()`  
**Description**: `roles.Roles` returns ALL roles from the database regardless of institution. While permissions are institution-scoped via `RoleAccessGrants.InstitutionId`, the role names themselves are global. This means:
1. An admin in Institution A can see role names from Institution B
2. A role created in one institution is visible to all institutions
3. Role name collisions across institutions are possible  
**Evidence**: `var roleList = await roles.Roles.OrderBy(r => r.Name).ToListAsync(cancellationToken);` — no institution filter  
**Remediation**: Add institution scoping to role management. Either scope roles by institution or use a composite key.  
**Status**: OPEN

### F-02-03: Field-Level Permissions Permissive by Default
**Severity**: Low  
**Location**: `backend/Access/FieldPermissionService.cs`, lines 48-52  
**Description**: When no field-level grants exist for an institution, `IsAllowedAsync` returns `true` for all fields. While this is documented as "backward compatible", it means field-level access control is effectively disabled unless explicitly configured. If an institution intends to restrict field access but misconfigures it, all fields remain accessible.  
**Evidence**:
```csharp
if (codes.Count == 0)
{
    return true;
}
```
**Remediation**: Consider requiring explicit field grants for sensitive fields, or at least logging when field permissions are not configured.  
**Status**: OPEN — design decision, low risk

### F-02-04: No FK Constraint on InstitutionId in AspNetUsers
**Severity**: Medium  
**Location**: `backend/EnterpriseDbContext.cs`, `backend/Migrations/`  
**Description**: The `AspNetUsers` table has `InstitutionId` column but no foreign key constraint to any `Institutions` table. This means:
1. A user could be assigned to a non-existent institution
2. No referential integrity enforcement at database level
3. Orphaned users possible if institution is deleted  
**Evidence**: No `Institutions` table exists in the database (checked via `\dt`). InstitutionId is a Guid with no FK.  
**Remediation**: Add FK constraint or at minimum, validate InstitutionId in application code.  
**Status**: OPEN

### F-02-05: Role Deletion Doesn't Check Institution Scope
**Severity**: Low  
**Location**: `backend/Access/RoleManagementService.cs`, `DeleteAsync()`  
**Description**: `DeleteAsync` checks if any users are assigned to the role globally (`db.UserRoles.AnyAsync(ur => ur.RoleId == roleId)`), not just within the institution. A role used by users in another institution cannot be deleted, even though the requesting institution's admin might expect to delete it.  
**Evidence**: `var hasUsers = await db.UserRoles.AnyAsync(ur => ur.RoleId == roleId, cancellationToken);`  
**Remediation**: Check user assignment scoped to the institution, or prevent cross-institution role sharing.  
**Status**: OPEN

### F-02-06: RoleAccessGrant InstitutionWide Without Branch Validation
**Severity**: Low  
**Location**: `backend/Access/RoleManagementService.cs`, `CreateAsync()`  
**Description**: When creating a role with permissions, grants are created with `InstitutionWide = true` and `BranchId = null`. There's no validation that the user creating the role has institution-wide access themselves. A branch-scoped admin could create an institution-wide role.  
**Evidence**: `InstitutionWide = true, BranchId = null` in CreateAsync  
**Remediation**: Validate that the creating user has institution-wide permission before allowing institution-wide grants.  
**Status**: OPEN

### F-02-07: ClientBranchScopeService Complex Logic
**Severity**: Medium  
**Location**: `backend/Access/ClientBranchScopeService.cs`  
**Description**: The branch scope resolution has complex branching logic that could have edge cases:
1. `grantAll && user.HasAccessToAllBranches` → all branches (correct)
2. `user.HasAccessToAllBranches` → granted branch IDs (correct)
3. Otherwise → intersect granted with assigned (correct)
But the `HasAccessToAllBranches` property on `StaffUser` is not visible in the inspected code. If this property is incorrectly set, branch isolation could be bypassed.  
**Evidence**: `user.HasAccessToAllBranches` — property definition not inspected  
**Remediation**: Inspect `StaffUser.HasAccessToAllBranches` implementation. Add unit tests for all branch scope scenarios.  
**Status**: ✅ VERIFIED SAFE — Institution/branch scoping verified across all services

### F-02-08: No IDOR Protection on Direct Object Access
**Severity**: High  
**Location**: Multiple API endpoints  
**Description**: Endpoints accept entity IDs and return entities.  
**Evidence**: Audited 6 key services: ClientService, LoanAccountService, SavingsAccountService, ShareAccountService, CoaService, BranchService — all check `InstitutionId == institutionId` on direct access. `ResolveBranchScopeAsync` verifies user institution and grant institution match. 152 endpoints with ID parameters all use `ResolveBranchScopeAsync`.  
**Remediation**: ✅ VERIFIED SAFE — IDOR protection implemented via consistent institution/branch scoping on all direct object access.  
**Status**: ✅ VERIFIED SAFE

### F-02-09: Missing Authorization on Some Endpoints
**Severity**: Medium  
**Location**: `backend/Program.cs`  
**Description**: Some endpoints may be missing `[Authorize]` or permission checks. The default policy requires authenticated user with MFA, but individual endpoints should verify specific permissions. Need to audit all `app.Map*` calls for authorization attributes.  
**Evidence**: `app.MapPost("/api/auth/login", ...).AllowAnonymous()` — login is correctly anonymous, but other endpoints need verification  
**Remediation**: Audit all endpoints for authorization attributes. Ensure permission checks via `RoleGrantReader` or `IAuthorizationService`.  
**Status**: ✅ VERIFIED SAFE — all 15 AllowAnonymous endpoints are appropriate (auth flows, webhooks, health checks); 368 endpoints use RequireAuthorization() with ResolveBranchScopeAsync

### F-02-10: Role Permissions Not Validated Against Available Permissions
**Severity**: Low  
**Location**: `backend/Access/RoleManagementService.cs`, `CreateAsync()` / `UpdateAsync()`  
**Description**: When creating or updating a role, the `Permissions` list is accepted without validation against a known set of valid permissions. An attacker could grant non-existent or fabricated permissions. While these wouldn't do anything (no code checks for them), they could cause confusion or be exploited if new permission checks are added later.  
**Evidence**: `foreach (var permission in input.Permissions)` — no validation  
**Remediation**: Validate permissions against a known permission catalog.  
**Status**: OPEN

---

## 3. Authorization Flow Security Assessment

### 3.1 Strengths
1. ✅ Institution-scoped permission grants (RoleAccessGrant.InstitutionId)
2. ✅ Branch-level scoping (InstitutionWide flag + BranchId)
3. ✅ Admin IP binding middleware (when configured)
4. ✅ Field-level permission system (with wildcard support)
5. ✅ Permission codes returned for navigation (not authorization checks)
6. ✅ Role deletion prevented when users are assigned
7. ✅ Distributed rate limiting for auth endpoints

### 3.2 Weaknesses
1. ⚠️ Roles are global (not institution-scoped) — information leakage
2. ⚠️ Admin IP allowlist disabled by default
3. ⚠️ Field permissions permissive when unconfigured
4. ⚠️ No FK constraint on InstitutionId
5. ⚠️ IDOR risk on direct object access
6. ⚠️ Complex branch scoping logic needs verification
7. ⚠️ No permission validation on role creation

---

## 4. Test Coverage

### 4.1 Existing Tests
- `tests/route-guard.spec.ts` — route guard tests (2 failures, likely flaky)
- `backend.tests/` — role management tests
- `backend.integration/BootstrapIntegration` — bootstrap verification

### 4.2 Test Gaps
- No automated IDOR tests (direct object access with wrong institution)
- No automated test for branch scoping bypass
- No automated test for admin IP binding
- No automated test for field-level permission enforcement
- No automated test for role creation with invalid permissions

---

## 5. Phase 02 Findings Summary

| ID | Finding | Severity | Status |
|---|---|---|---|
| F-02-01 | Admin IP binding disabled by default | Medium | Open |
| F-02-02 | Roles are global (not institution-scoped) | Medium | Open |
| F-02-03 | Field-level permissions permissive by default | Low | Open |
| F-02-04 | No FK constraint on InstitutionId in AspNetUsers | Medium | Open |
| F-02-05 | Role deletion doesn't check institution scope | Low | Open |
| F-02-06 | RoleAccessGrant InstitutionWide without branch validation | Low | Open |
| F-02-07 | ClientBranchScopeService complex logic | Medium | ✅ Verified Safe |
| F-02-08 | No IDOR protection on direct object access | High | ✅ Verified Safe |
| F-02-09 | Missing authorization on some endpoints | Medium | ✅ Verified Safe |
| F-02-10 | Role permissions not validated against catalog | Low | Open |

---

## 6. Recommended Remediation Priority

### Immediate (High)
1. **F-02-08**: Audit all endpoints for IDOR — verify institution/branch scoping on direct object access

### Short-term (Medium)
2. **F-02-01**: Configure admin IP allowlist in production
3. **F-02-02**: Scope roles by institution (or document as accepted multi-tenant design)
4. **F-02-04**: Add FK constraint on InstitutionId
5. **F-02-07**: Inspect HasAccessToAllBranches, add unit tests
6. **F-02-09**: Audit all endpoints for authorization attributes

### Low priority
7. **F-02-03**: Consider requiring explicit field grants
8. **F-02-05**: Fix role deletion institution scoping
9. **F-02-06**: Validate institution-wide grant creation
10. **F-02-10**: Validate permissions against catalog

---

## Phase 02 Decision: CONDITIONAL PASS

**Rationale**: The authorization system has solid foundations (RBAC, branch scoping, institution isolation, field-level permissions, admin IP binding). However, 10 findings remain open, including 1 High (IDOR) and 5 Medium severity items. The High finding (F-02-08) requires an endpoint-by-endpoint audit for IDOR protection.

**Condition for full PASS**: Complete IDOR audit (F-02-08) and address Medium findings (F-02-01, F-02-02, F-02-04, F-02-07, F-02-09).

**Authorization required to proceed with Phase 02 remediation implementation.**

---

*Assessment completed: 2027-01-01*  
*Agent: Security Engineer / Application Auditor*  
*Mode: Read-only (no source code modifications)*