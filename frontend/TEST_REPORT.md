# Frontend validation

See [the current review validation](../docs/VALIDATION.md) in the project root's docs folder for the prepared demonstration, live proof checks and limitations.

- `npm test` in frontend runs storage request and integrity tests using a provider fixture.
- `npm run test:demo` runs the existing 30 browser regression checks. Set AGRICHAIN_BASE_URL to the running frontend origin and configure Playwright first.
- `npm run test:review` checks the prepared batch, explorer receipts, IPFS evidence download, homepage, mobile layout and unavailable-connection handling. It requires the prepared local chain and configured frontend service.
- `npm run test:ipfs` deploys a separate local test contract and uses a controlled Pinata fixture. Set AGRICHAIN_BACKEND_ARTIFACT to the compiled registry artifact. It does not use the public Pinata account.

Browser tests require the development dependencies and a Playwright browser, or AGRICHAIN_BROWSER_PATH pointing to an installed Chrome executable. They do not control the real MetaMask extension.

Result JSON files describe checks, not portable blockchain state. Existing local transactions survive only while the development node retains its state.
