# RiskLab

Know your risks and what they could cost. RiskLab keeps a risk register, rates each risk on a probability-impact matrix, plans actions against the serious ones, and shows the risk left over afterwards, in ratings and in money. It runs entirely in the browser: no server, no database, no sign-in. Registers are saved on the device (browser storage) and can be saved to and opened from a file.

## What it does

- Scales: 3×3, 4×4 or 5×5 matrix. Each likelihood level has a chance band (for example "Possible, 30–50%") and each impact level a cost band, both editable. Score thresholds for Low, Medium, High and Extreme are editable too, and so is the risk appetite (which rating needs action).
- Risk register: risk, category, owner, cause, effect, likelihood and impact. Optional own numbers for the simulation (lowest and highest chance; lowest, most likely and highest cost) where a risk does not fit the bands.
- Probability-impact matrix (heat map): score = likelihood × impact, colour-coded by rating, before and after actions side by side. Ranking table and totals by category.
- Treatment: a strategy for each risk (reduce, avoid, transfer, accept), actions with owner, cost, due date and status, and the residual likelihood and impact expected once the actions are done.
- Expected monetary value (EMV): average chance × average cost for each risk, added up before and after actions, with the cost of the actions, the net saving and the return on each risk's actions.
- Monte Carlo simulation: 1,000 to 20,000 runs. In each run every risk's chance is drawn from its band, the risk happens or not, and its cost is drawn from a triangular distribution. Gives the average and spread of the total loss, percentiles (P50, P80, P90, P95), the chance of no loss at all, the chance of going over a budget you set, a histogram, a loss exceedance curve and which risks make up the worst 10% of outcomes. Before and after use the same random numbers, so the difference is the effect of the actions. Seeded, so the same settings give the same answer.
- Templates: college event, software project, small business, lab safety, and a blank register.
- Report as a single web page to download, or print and save as PDF. Register as a CSV file for spreadsheets.
- Installs as an app on phones and computers and works offline. Light and dark themes.

## Files

- `index.html` the page
- `js/methods.js` all risk maths (no page code; can be tested on its own with Node)
- `js/app.js` screens, saving, reports
- `js/charts.js` histogram and exceedance curve (plain SVG, no chart library)
- `js/templates.js` the ready-made templates
- `css/app.css`, `css/report.css` styles
- `sw.js` offline support; `manifest.webmanifest` and `icons/` for installing

## Putting it on GitHub Pages

1. Create a repository and upload everything in this folder, keeping the folders as they are. Include the empty `.nojekyll` file.
2. In the repository's Settings, open Pages, choose "Deploy from a branch", pick the main branch and the root folder, and save.
3. After a minute the app is live at `https://<your-user-name>.github.io/<repository-name>/`.

It also works from a sub-folder of an existing site.

## After changing any file

Open `sw.js` and change `VERSION` (for example from `v1` to `v2`). Installed copies then pick up the new files the next time they open with internet.
