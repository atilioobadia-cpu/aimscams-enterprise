# Offline bundle collection plan

## Index

- [Files to collect](#files-to-collect)
- [Offline analysis](#offline-analysis)

## Files to collect

In DevTools Network, filter by JavaScript and CSS. Save available static assets using the browser's **Save as** command into `evidence/bundles/`:

- Main application bundle and runtime or bootstrap bundle.
- Vendor or framework bundles.
- Route and lazy-loaded chunks visible during your permitted navigation.
- Locale or translation files that are static assets.
- Application and vendor CSS.
- Exposed source maps, if present and authorized for sharing.

File names and availability are unknown until observed. Do not guess asset URLs. Static assets and source maps may embed secrets, tenant-specific data or personal data; review them before sharing. Do not export HAR files, headers, cookies, tokens, request bodies or API responses.

## Offline analysis

After the owner supplies reviewed files, use REA against `evidence/bundles/` only. Record each finding with its source file and available line or location evidence. Label observed code facts confirmed, derived conclusions inferred, and gaps unknown. Inspect framework and version, routing, endpoint strings, permission keys, role names, form and validation definitions, stores and models, translation strings, templates, formulas and third-party hosts. Client bundles cannot prove complete server behavior or authorization.
