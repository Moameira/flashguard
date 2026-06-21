# Deployment

FlashGuard is a plain Chrome Manifest V3 extension. There is no build step for local development, but release uploads should use a ZIP package.

## GitHub

```sh
git init
git add .
git commit -m "Initial FlashGuard extension"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/flashguard.git
git push -u origin main
```

After the first push, GitHub Actions will run the test suite and attach a packaged extension artifact to the workflow run.

## Local Release Package

```sh
npm test
npm run package
```

The packaged extension will be created at:

```text
dist/flashguard-extension.zip
```

## Chrome Web Store

1. Create or open a Chrome Web Store Developer account.
2. Create a new item.
3. Upload `dist/flashguard-extension.zip`.
4. Complete the store listing.
5. Add clear privacy language: FlashGuard analyzes frames locally in the browser and does not send video frames to a server.
6. Submit for review.

## Before Publishing

- Test the unpacked extension on Chrome.
- Test the generated package by loading `dist/flashguard-extension.zip` contents as an unpacked extension from a temporary folder.
- Confirm the README limitations are visible and honest.
- Add production store artwork and screenshots.
- Review requested permissions carefully: `tabCapture`, `offscreen`, `storage`, `tabs`, `activeTab`, and page access are required for the current feature set.
