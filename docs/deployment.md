# Deployment

## Build

```bash
npm install
npm run typecheck
npm run build
npm test
npm run test:e2e
npm audit
```

`npm run test:e2e` runs the demo flows on desktop Chromium and a Pixel 5 mobile profile. Keep that gate passing before shipping style-pack or layout changes.

The demo production output is written to:

```txt
apps/demo/dist
```

## Static Hosting

The demo is a static Vite app. Any static host can serve `apps/demo/dist`.

Local preview:

```bash
npm run preview -w @selffill/demo -- --host 127.0.0.1 --port 4173
```

## Browser Requirements

- Custom Elements.
- Shadow DOM.
- Web Crypto.
- IndexedDB for persistent local vault storage.

If IndexedDB is unavailable, the reference factory falls back to the in-memory vault provider. That fallback is useful for tests and demos, not durable user storage.

## Package Publishing

This repo is currently private. To publish packages later:

1. Remove `"private": true` from package manifests that should publish.
2. Confirm package `exports`, `types`, and `dist` output.
3. Run `npm run build`.
4. Run package-level smoke tests from a separate fixture app.
5. Publish packages in dependency order: `spec`, `crypto`, `registry`, `vault-local`, `runtime`, `elements`, `ipfs`.

## IPFS Deployment Notes

`@selffill/ipfs` is optional. Production deployments that enable it should configure HTTPS gateways, CID allowlists, narrow MIME allowlists, small response size limits, and explicit timeouts.

Do not publish plaintext SelfFill vault values, form payloads, consent decisions, receipts, passwords, key material, salts, nonces, or recovery secrets to public IPFS. Use IPFS only for public artifacts or encrypted backup blobs where keys remain outside IPFS.

## Application Submission Adapter

Network submission is deliberately adapter-driven:

```ts
createSelfFillRuntime({
  submitter: async (payload) => {
    const response = await fetch(payload.submitTo!, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });

    return {
      ok: response.ok,
      payload,
      submittedAt: new Date().toISOString(),
      destination: payload.submitTo,
      status: response.status,
      responseBody: await response.json().catch(() => undefined)
    };
  }
});
```

Only add this adapter in applications where the user clearly expects submission to that destination.
