# Szeged menetrend

A simple Angular departures-board concept for Széchenyi tér in Szeged.

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:4200/`.

## Data

The departures currently shown use illustrative sample data and offsets from the local clock. They are explicitly marked as a preview and are **not live transit information**. A public, browser-accessible real-time data feed for Szeged has not yet been configured.

## Publish with GitHub Pages

For the account home page, use the `j0nas.github.io` repository under the `J0NAS12` account, then push this project to its `main` branch. The workflow in `.github/workflows/deploy.yml` builds the Angular app with the correct root path and deploys it when changes are pushed. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.

The workflow also supports project Pages repositories, using their repository name as the site path.

## Build and tests

```bash
npm run build
npm test -- --watch=false
```
