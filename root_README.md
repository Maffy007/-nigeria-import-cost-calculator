# Nigeria Import Landing Cost Calculator

A free, open-source, single-page calculator for beginner importers in Nigeria. Estimate the full cost of an order from China or elsewhere, cost per item, and likely profit before placing a supplier order. It runs locally in your browser and does not use a backend, API keys, frameworks, or a build step.

## Screenshot

> **Screenshot placeholder:** Add a screenshot of the calculator here.

## Run it

1. Download or clone this repository.
2. Open `index.html` in a modern browser.

You can also deploy the files as a static site using [Netlify](https://www.netlify.com/) or [GitHub Pages](https://pages.github.com/). No installation or build command is required. Input values are saved in your browser's local storage on that device.

## How calculations work

All supplier, local-China shipping, and international freight amounts are entered in the selected supplier currency (USD, CNY, or NGN). The exchange rate is the user-entered amount of NGN for one unit of the selected currency. NGN uses a rate of 1.

- **Supplier goods (NGN)** = quantity × supplier price per item × exchange rate
- **Supplier / China shipping (NGN)** = entered shipping × exchange rate
- **International freight (NGN)** = entered freight total × exchange rate. The optional helper calculates this total as freight rate × weight in kg for air, or freight rate × volume in CBM for sea.
- **CIF estimate** = supplier goods + supplier / China shipping + international freight
- **Customs duty** = CIF estimate × customs duty rate ÷ 100
- **Other levies / taxes** = (CIF estimate + customs duty) × other levy rate ÷ 100
- **Total landed cost** = supplier goods + supplier shipping + international freight + duty + levies / taxes + clearing / port charges + local delivery + other costs
- **Landed cost per item / break-even selling price** = total landed cost ÷ quantity
- **Profit per item** = intended selling price per item − landed cost per item
- **Profit margin** = profit per item ÷ intended selling price per item × 100
- **Markup** = profit per item ÷ landed cost per item × 100
- **Total order profit** = profit per item × quantity
- **Cost share** = each cost item ÷ total landed cost × 100

Tax treatment can vary by product and current customs rules. The entered rates and formulas are estimates, not official customs assessments. Confirm current rates and the applicable tax bases with your clearing agent.

## Contributing

Contributions are welcome. Fork the repository, make a focused change, and open a pull request with a clear description of the problem and how you tested it. Keep the app dependency-free and usable by opening `index.html` directly.

## Roadmap

- Add more supplier currencies
- Save and compare multiple import scenarios
- Export cost breakdowns to CSV

## Licence

Released under the MIT Licence. See [LICENSE](LICENSE).
