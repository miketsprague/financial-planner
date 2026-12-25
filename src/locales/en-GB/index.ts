/**
 * UK English interface copy (default locale). US product and filing names
 * (401(k), IRA, Social Security, PFIC, FBAR) are retained regardless of
 * interface language, per spec: "All default interface copy uses UK English
 * while retaining US product and filing names."
 */
const enGB = {
  appTitle: "Financial Planner",
  appSubtitle: "US–UK cross-border planning — private, client-side, free.",
  privacyBadge: "Stored only in this browser",
  educationalBadge: "Educational estimates, not advice",
  skipToContent: "Skip to main content",

  nav: {
    dashboard: "Dashboard",
    profile: "Profile",
    cashFlow: "Cash flow",
    accounts: "Accounts",
    goals: "Future goals",
    benefits: "Retirement benefits",
    assumptions: "Assumptions",
    guide: "Cross-border guide",
    data: "Import & export",
  },

  layout: {
    jumpTo: "Jump to",
    nav: {
      answer: "Your number",
      people: "Who's in the plan",
      cashFlow: "Income and cash flow",
      accounts: "Accounts",
      home: "Home",
      scenarios: "Compare scenarios",
      assumptions: "Assumptions",
      details: "Details",
      calculation: "How this is calculated",
    },
    detailsTitle: "Details",
    calculationTitle: "How this is calculated",
    calculationIntro:
      "Tax, exchange rate and assumptions behind the figures above.",
  },

  dashboard: {
    title: "Dashboard",
    netWorth: "Net worth",
    annualSavings: "Annual savings",
    retirementTargetAge: "Target retirement age",
    successProbability: "Plan success probability",
    balanceAtRetirement: "Projected balance at retirement",
    successProbabilityV2: "Chance of success on your current plan",
    balanceAtRetirementV2: "You are on track for",
    basisTodaysSuffix: "(today's money)",
    basisNominalSuffix: "(nominal)",
    noAccounts: "Add an account below to see your plan take shape.",
  },

  yourNumber: {
    title: "Your number",
    requiredPot: "Pot needed at retirement",
    projected: "Projected balance at retirement",
    surplus: "Surplus",
    gap: "Gap",
    successAtNumber: "Chance of success at this number",
    threshold: "Target success threshold",
    ruleOfThumb: "Rule-of-thumb cross-check",
    rule4: "4% rule",
    rule35: "3.5% rule",
    todaysMoney: "All figures are in today's money.",
    taxNotice:
      "Tax is not yet modelled: figures are before income tax, capital gains tax and any pension tax rules.",
    unavailable: "We couldn't calculate a number for this plan.",
  },

  advisor: {
    title: "Confirm with your advisor",
    body: "These are first-order estimates from UK and US tax rules as at 2026, not tax or financial advice. Some tax figures are secondary sources and edge cases (such as PFIC and foreign tax credit limits) are not modelled. Confirm the numbers with your tax and financial advisor before acting.",
  },

  headline: {
    title: "Your number",
    requiredPotLabel: "Pot you need at retirement",
    seeCalculation: "How is this calculated?",
    basisLabel: "Show figures in",
    basisTodays: "Today's money",
    basisNominal: "Future money (nominal)",
    basisTodaysNote:
      "Today's money: adjusted for inflation so £1 means what £1 buys now.",
    basisNominalNote:
      "Future money: the actual pound amounts at retirement, before adjusting for inflation.",
    onTrackFor: "You are on track for",
    shortBy: "Shortfall against your number",
    aheadBy: "Ahead of your number",
    verdictShort:
      "You are {amount} short. On your current plan you have a {planChance} chance of not running out of money; a {target} chance needs {number}.",
    verdictAhead:
      "You are {amount} ahead. On your current plan you have a {planChance} chance of not running out of money; {target} needs {number}.",
    verdictNoBalance:
      "A {target} chance of not running out of money needs {number}.",
    planChanceLabel: "Chance of success on your current plan",
    planChanceHelp:
      "How often your plan lasts to your planning age across many simulated markets.",
    targetChanceLabel: "Chance of success if you hit your number",
    targetChanceHelp:
      "We solve for the pot that reaches this target, so it is a goal, not a forecast.",
    ruleOfThumb: "Rule-of-thumb cross-check (today's money)",
    rule4: "4% rule",
    rule35: "3.5% rule",
    unavailable: "We couldn't calculate a number for this plan.",
    assumptionsSummary: "What this number assumes",
    assumptionsTaxYears: "Tax tables encoded in this app",
    taxAware: {
      afterTaxBadge: "After tax",
      noteTitle: "This number is after tax",
      note: "It is the pot needed so that your retirement spending of {spending} a year is what you keep after UK and US tax. Before tax the same plan needs {preTax}.",
      breakdownTitle: "First retirement year (today's money)",
      grossWithdrawal: "Withdrawn from your pots",
      stateBenefits: "State benefits",
      ukTax: "UK tax",
      usTax: "US tax after UK credit",
      grossUp: "Withdrawals are grossed up by",
      filingTitle: "US filing status",
      filingApplied: "Applied: {status}",
      filingMfj: "married filing jointly",
      filingMfs: "married filing separately",
      filingElection: "Election in your household plan: {election}",
      filingAuto: "automatic (lower tax)",
      filingCompare: "Residual US tax: jointly {mfj}, separately {mfs}.",
      filingNone:
        'No one in the plan is marked as a US person, so no US tax is applied. If you are a US citizen or US tax resident, tick "US citizen or US tax resident" in "Who is in the plan?" (for each person).',
    },
    assumptionsPoints: [
      "Returns and volatility come from your Assumptions section and are simulated, not guaranteed.",
      "The solver targets the success threshold shown above, at your planning age.",
      "Educational tool, not financial advice.",
    ],
  },

  chart: {
    title: "Balance over time",
    ageLabel: "Age",
    balanceLabel: "Balance",
    deterministic: "Deterministic balance",
    p10: "10th percentile",
    p50: "50th percentile (median)",
    p90: "90th percentile range",
    nominal: "Nominal terms",
    today: "Today's money",
    viewLabel: "Show values in",
    retirementLine: "Retirement",
    homeEventLine: "Home move",
    summaryHeading: "Text summary of the chart",
    summaryIntro:
      "For screen-reader and text-only reference, the same data shown in the chart above:",
  },

  insights: {
    title: "Things worth a closer look",
    empty: "No notable observations for this plan right now.",
    considerationsHeading: "Cross-border considerations",
  },

  profile: {
    title: "Profile",
    currentAge: "Current age",
    retirementAge: "Planned retirement age",
    planningAge: "Planning age",
    yearsUKResident: "Years resident in the UK",
    reportingCurrency: "Reporting currency",
    usPerson: "US citizen or US tax resident",
    hints: {
      usPerson:
        "US citizens owe US tax on worldwide income wherever they live. Tick this if you are one (most US-UK dual citizens are) so US tax is included.",
      currentAge: "Your age today.",
      retirementAge:
        "The age you plan to stop earned income and contributions.",
      planningAge:
        "The age your plan should provide for — the projection runs to this age.",
      yearsUKResident:
        "Used only for the UK long-term-residence educational milestone in the cross-border guide.",
      reportingCurrency:
        "Changes display conversion only — it never rewrites stored account currencies.",
    },
    errors: {
      order:
        "Current age must be less than retirement age, which must be at or before planning age.",
      span: "The plan cannot span more than 100 years.",
    },
  },

  cashFlow: {
    title: "Income and cash flow",
    takeHomeIncome: "Take-home income",
    takeHomeIncomeHint: "Annual income after tax and payroll deductions.",
    currentSpending: "Current living costs",
    currentSpendingHint:
      "Annual living costs today, excluding account contributions.",
    retirementSpending: "Retirement spending",
    retirementSpendingHint:
      "Annual spending from retirement, in today's money.",
    amount: "Annual amount",
    currency: "Currency",
  },

  home: {
    title: "Home",
    intro:
      "Your home sits outside the investable pot you need. Mortgage payments are counted as spending until the mortgage ends, so leave them out of your spending figures above.",
    noHome: "No home added. Skip this if you rent.",
    addHome: "Add a home",
    removeHome: "Remove home",
    name: "Name",
    currency: "Currency",
    value: "Value today",
    growth: "Growth above inflation each year",
    growthHint: "A cautious 0–2% is typical for property.",
    hasMortgage: "I have a mortgage on this home",
    mortgageBalance: "Mortgage balance",
    mortgageRate: "Mortgage interest rate",
    mortgageTerm: "Years left on the mortgage",
    mortgageType: "Mortgage type",
    mortgageTypes: {
      repayment: "Repayment",
      "interest-only":
        "Interest-only (balance repaid from your pot at the end)",
    },
    equity:
      "Home equity today: {amount} (value minus mortgage). Not counted in the pot you need.",
    countEquity: "Count home equity towards retirement",
    countEquityHint:
      "Releases the equity into your pot at retirement, after 2% selling costs, as if you sell and downsize or rent. Include your housing cost in retirement spending.",
    eventsHeading: "Future events",
    eventsIntro:
      "Sell and buy are two separate events, in date order. Money from a sale flows into your pot; a purchase is paid from the pot, less any new mortgage. Amounts are in today's money.",
    addSell: "Add: sell home",
    addBuy: "Add: buy home",
    noEvents: "No events yet.",
    removeEvent: "Remove event",
    removeConfirm: "Remove this? This cannot be undone.",
    eventName: "Label",
    eventAge: "At your age",
    eventAgeHint: "{years} from now. Events happen at the start of that year.",
    yearsFromNow: { zero: "This year", other: "{count} years" },
    sellingCost: "Selling costs (share of price)",
    price: "Purchase price (today's money)",
    purchaseCosts: "Legal and moving costs (today's money)",
    runningCost: "Change in yearly running costs (today's money)",
    runningCostHint: "Positive means you spend more each year from then on.",
    newMortgage: "Take out a new mortgage",
    newMortgageAmount: "Amount borrowed (today's money)",
    stampDuty:
      "Stamp duty (SDLT, England and Northern Ireland) on today's price: {amount}",
    noStampDuty: "No UK stamp duty is applied to a purchase priced in USD.",
    warnings: {
      "buy-while-owning":
        "You still own a home on this date, so this purchase is ignored. Add a sale first.",
      "sell-without-home":
        "There is no home to sell on this date, so this sale is ignored.",
      "in-the-past": "This date is before your current age, so it is ignored.",
    },
    disclosure:
      "Estimates only. UK main homes pay no capital gains tax (private residence relief); stamp duty uses standard England and Northern Ireland rates for a main home. US tax on a home sale, currency effects on a sterling mortgage and other cross-border detail are not modelled. Confirm with your advisor.",
  },

  accounts: {
    title: "Accounts",
    add: "Add account",
    remove: "Remove account",
    removeConfirm: "Remove this account? This cannot be undone.",
    name: "Name",
    type: "Type",
    currency: "Currency",
    balance: "Current balance",
    annualContribution: "Annual contribution",
    expectedReturn: "Expected annual return",
    empty: "No accounts yet — add your first account to start projecting.",
    considerationLabel: "Cross-border consideration",
    types: {
      cash: "Cash",
      "uk-workplace-pension": "UK workplace pension",
      "uk-sipp": "SIPP",
      "uk-isa": "ISA",
      "uk-taxable": "UK taxable / GIA",
      "us-401k": "US 401(k)",
      "us-traditional-ira": "US traditional IRA",
      "us-roth-ira": "US Roth IRA",
      "us-taxable-brokerage": "US taxable brokerage",
      property: "Property",
      other: "Other",
    },
  },

  goals: {
    title: "Future goals",
    add: "Add goal",
    remove: "Remove goal",
    removeConfirm: "Remove this goal? This cannot be undone.",
    name: "Name",
    age: "Age",
    amount: "Amount",
    currency: "Currency",
    kind: "Direction",
    kinds: { expense: "Expense", income: "Income" },
    empty: "No one-off goals yet — add a future expense or windfall.",
  },

  benefits: {
    title: "Retirement benefits",
    name: "Name",
    kind: "Type",
    kinds: {
      "uk-state-pension": "UK State Pension",
      "us-social-security": "US Social Security",
      other: "Other benefit",
    },
    enabled: "Included in projection",
    startAge: "Start age",
    annualAmount: "Annual amount",
    currency: "Currency",
    growthRate: "Annual growth rate",
    add: "Add benefit",
    remove: "Remove benefit",
    removeConfirm: "Remove this benefit? This cannot be undone.",
    empty:
      "No benefits configured — add UK State Pension or US Social Security estimates.",
  },

  assumptions: {
    title: "Assumptions",
    inflationRate: "Inflation rate",
    inflationRateHint:
      "Annual price inflation used to index spending and benefits.",
    returnVolatility: "Return volatility",
    returnVolatilityHint:
      "Annual standard deviation used by the Monte Carlo simulation (0–60%).",
    gbpPerUsd: "GBP per USD",
    gbpPerUsdHint: "Your assumed exchange rate: how many GBP for one USD.",
    simulationRuns: "Simulation paths",
    simulationRunsHint: "Number of Monte Carlo paths to run (500–5,000).",
  },

  guide: {
    title: "Cross-border guide",
    intro:
      "Educational starting points for common US–UK cross-border questions, each with a primary source. This is not personalised advice — cross-border rules are fact-specific and change frequently.",
    milestoneHeading: "Your UK long-term-residence milestone",
    milestoneBody:
      "Under rules effective 6 April 2025, UK inheritance tax can apply based on UK residence in 10 of the prior 20 tax years, rather than domicile. This is an educational flag, not a determination of your status.",
    milestoneYearsLabel: "years UK-resident entered",
    milestoneReached:
      "You have entered 10 or more years of UK residence — this milestone may be relevant to you.",
    milestoneNotReached: "You have not yet entered 10 years of UK residence.",
    sections: [
      {
        id: "worldwide-filing",
        heading: "Worldwide US filing obligations",
        body: "US citizens and green card holders generally must file a US federal tax return on worldwide income, wherever they live, alongside any UK filing obligations.",
        asOf: "as of 9 August 2026",
        links: [
          {
            label: "IRS — US citizens and resident aliens abroad",
            href: "https://www.irs.gov/individuals/international-taxpayers/us-citizens-and-resident-aliens-abroad",
          },
          {
            label: "GOV.UK — Tax on foreign income and UK residence",
            href: "https://www.gov.uk/tax-foreign-income/residence",
          },
        ],
      },
      {
        id: "fbar-fatca",
        heading: "FBAR and FATCA reporting",
        body: "Foreign financial accounts above reporting thresholds may need to be disclosed via FinCEN's FBAR (FinCEN Form 114) and/or IRS Form 8938 under FATCA. The two regimes have different thresholds and forms.",
        asOf: "as of 9 August 2026",
        links: [
          {
            label: "FinCEN — Report of Foreign Bank and Financial Accounts",
            href: "https://www.fincen.gov/report-foreign-bank-and-financial-accounts",
          },
          {
            label: "IRS — Form 8938 and FBAR comparison",
            href: "https://www.irs.gov/businesses/comparison-of-form-8938-and-fbar-requirements",
          },
        ],
      },
      {
        id: "pfic",
        heading: "PFIC — Passive Foreign Investment Companies",
        body: "Many non-US-domiciled pooled funds (including many UK funds and ISAs) can be treated as PFICs for US tax purposes, with complex and often unfavourable reporting and taxation. This application never decides whether a specific holding is a PFIC.",
        asOf: "as of 9 August 2026",
        links: [
          {
            label: "IRS — United Kingdom tax treaty documents",
            href: "https://www.irs.gov/businesses/international-businesses/united-kingdom-uk-tax-treaty-documents",
          },
        ],
      },
      {
        id: "pension-treatment",
        heading: "UK/US pension treatment",
        body: "The US–UK tax treaty addresses some aspects of cross-border pension treatment, but rules differ by pension type and can require specific elections or disclosures.",
        asOf: "as of 9 August 2026",
        links: [
          {
            label: "IRS — United Kingdom tax treaty documents",
            href: "https://www.irs.gov/businesses/international-businesses/united-kingdom-uk-tax-treaty-documents",
          },
          {
            label: "GOV.UK — Pension scheme rates and allowances",
            href: "https://www.gov.uk/government/publications/rates-and-allowances-pension-schemes",
          },
        ],
      },
      {
        id: "totalisation",
        heading: "Social Security totalisation",
        body: "The US–UK social security agreement can help coordinate contribution history between the two systems so that periods of work in each country can count toward benefit eligibility.",
        asOf: "as of 9 August 2026",
        links: [
          {
            label: "SSA — US–UK social security agreement",
            href: "https://www.ssa.gov/international/Agreement_Pamphlets/uk.html",
          },
          {
            label: "GOV.UK — The new State Pension",
            href: "https://www.gov.uk/new-state-pension/what-youll-get",
          },
        ],
      },
      {
        id: "uk-ltr",
        heading: "UK inheritance tax: long-term-residence milestone",
        body: "Since 6 April 2025, UK inheritance tax exposure on worldwide assets can be triggered by having been UK-resident for at least 10 of the previous 20 tax years, replacing the previous domicile-based test.",
        asOf: "as of 9 August 2026",
        links: [
          {
            label: "GOV.UK — Tax on foreign income and UK residence",
            href: "https://www.gov.uk/tax-foreign-income/residence",
          },
        ],
      },
    ],
  },

  disclaimer: {
    label: "Important disclaimer",
    text: "This tool provides general educational estimates only. It is not tax, legal, investment, or financial advice. Cross-border rules are complex, fact-specific, and change frequently. Consult suitably qualified US and UK professionals before making financial, tax, or investment decisions. Your plan is stored only in this browser unless you export it.",
    openLabel: "Read full disclaimer",
  },

  data: {
    title: "Your data",
    export: "Export plan as JSON",
    import: "Import plan from JSON",
    reset: "Reset to example plan",
    sensitivityWarning:
      "Exported files contain your full financial plan. Treat exported and imported files as sensitive personal data.",
    confirmResetTitle: "Reset to the example plan?",
    confirmResetBody:
      "This replaces your current plan with the example plan. Export your current plan first if you want to keep it.",
    confirmImportTitle: "Replace your current plan?",
    confirmImportBody:
      "Importing this file will replace your current plan. Export your current plan first if you want to keep it.",
    importSuccess: "Plan imported successfully.",
    importErrorPrefix: "Import failed: ",
    confirm: "Confirm",
    cancel: "Cancel",
    noTransmission:
      "No plan data is transmitted anywhere and no analytics are loaded.",
  },

  common: {
    close: "Close",
    edit: "Edit",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
  },

  errors: {
    required: "Required",
    invalidNumber: "Enter a valid number",
    negativeNotAllowed: "Must be zero or greater",
  },

  dualCurrency: {
    title: "The same number in both currencies",
    approx: "≈ {amount} at {rate} GBP per USD",
    inGbp: "In pounds",
    inUsd: "In dollars",
    rateLabel: "Exchange rate (GBP per 1 USD)",
    rateHint:
      "Your assumption, not a live rate. Editing it updates the plan's exchange rate everywhere.",
    rateInvalid:
      "Enter a positive exchange rate to see this number in the other currency.",
    disclosureSummary: "About this conversion",
    points: [
      "The exchange rate is whatever you entered (the example plan's value is a placeholder). It is not fetched from a market source and has not been verified.",
      "The number is solved in your reporting currency and shown in the other at this single fixed rate. Future exchange-rate moves are not applied to it.",
      "The same rate values any accounts, benefits and spending held in the other currency, so changing it can also change the number itself.",
    ],
  },

  survivor: {
    title: "If one of you dies: what the survivor needs",
    intro:
      "A what-if, not a forecast. Pick who dies first, at what age, and how much of the household's spending carries on for the survivor.",
    noHousehold:
      'Add a partner to see the survivor case. The "Who is in the plan?" section lets you enter their age, accounts and US person status.',
    addPartner: "Add a partner",
    invalidHousehold:
      "The survivor case is hidden until both people's ages are in order.",
    unavailable: "We couldn't calculate the survivor case for this plan.",
    whoLabel: "Who dies first",
    deathAgeLabel: "Age at death",
    deathAgeHint: "Their own age. The survivor is alone from the year after.",
    ratioLabel: "Spending the survivor keeps",
    ratioHint:
      "Share of household spending that continues, 0–100%. Also edited in the household section; your own assumption.",
    numberLabel: "Pot the survivor path needs at retirement",
    afterTaxBadge: "After tax",
    bothLive: "If you both reach your planning ages: {amount}",
    verdictShort:
      "If {name} dies at {age}, {survivor} would be {amount} short of this number.",
    verdictAhead:
      "If {name} dies at {age}, {survivor} would be {amount} ahead of this number.",
    verdictNoBalance: "If {name} dies at {age}, {survivor} needs {number}.",
    noSurvivorYears:
      "At this age there are no years left for the survivor to plan for, so the survivor case equals a shorter plan.",
    survivorYears:
      "{survivor} would be on their own for {years} years, from age {age}.",
    firstYearTitle: "First year on their own (today's money)",
    spending: "Spending kept",
    benefits: "State and other benefits",
    topUp: "of which inherited extra",
    grossWithdrawal: "Withdrawn from pots",
    ukTax: "UK tax",
    usTax: "US tax after UK credit",
    filing:
      "US filing status: single (was married filing jointly or separately)",
    filingNone:
      'No survivor is marked as a US person, so no US tax is applied. Tick "US citizen or US tax resident" for each person in "Who is in the plan?".',
    stillWorking:
      "The survivor is still working that year, so tax on their earnings is not estimated.",
    disclosureSummary: "What this assumes",
    taxYears: "Tax tables used",
  },

  household: {
    title: "Who is in the plan?",
    modeLabel: "Plan for",
    justMe: "Just me",
    meAndPartner: "Me and a partner",
    removeTitle: "Switch to just you?",
    removeBody:
      "This removes your partner, their accounts and benefits, and all joint accounts from the plan. Export your plan first if you want to keep them.",
    you: "You",
    partner: "Partner",
    yourName: "Your name",
    partnerName: "Partner's name",
    employment: "Employment",
    employmentOptions: {
      employed: "Employed",
      "self-employed": "Self-employed",
      retired: "Retired",
      "not-working": "Not working",
    },
    currentAge: "Current age",
    retirementAge: "Planned retirement age",
    planningAge: "Plan until age",
    retiresIn: "Retires in",
    retiresNow: "Already at retirement age",
    years: "years",
    partnerIncome: "Partner's take-home income (per year)",
    usPerson: "US citizen or US tax resident (citizen or green-card holder)",
    filingElection: "US filing election",
    filingOptions: {
      auto: "Automatic — whichever gives lower tax",
      mfj: "Married filing jointly",
      mfs: "Married filing separately",
    },
    filingHint:
      "Only relevant if at least one of you is a US person. Stored for later tax modelling; projections do not yet apply it.",
    survivorRatio: "Spending kept after one of you dies",
    survivorHint:
      "Share of household spending that continues for the survivor, 0–100%.",
    householdNote:
      "Household view: balances are pooled, goals are shared and keyed to your age. Household retirement is when both of you are retired, shown in your age.",
    invalidTitle: "The partner's ages need attention",
    invalidBody:
      "Household figures are hidden until the partner's current, retirement and planning ages are in order (current ≤ retirement ≤ planning).",
    owner: "Owner",
    owners: {
      primary: "You",
      partner: "Partner",
      joint: "Joint",
    },
    partnerBenefits: "Partner's retirement benefits",
    ownedBy: "Owned by",
  },
  scenarios: {
    title: "Compare scenarios",
    intro:
      "Save what-if versions of your plan and compare them side by side. Scenarios are snapshots taken when you create them: later edits to your plan do not change them. Saved only in this browser.",
    baselineName: "Current plan",
    presetsHeading: "Add a what-if",
    presets: {
      retireEarlier: "Retire 2 years earlier",
      retireLater: "Retire 2 years later",
      gbpWeakens: "£ falls 15% vs $",
      stayPut: "Without the home sale and purchase",
    },
    snapshotLabel: "Save the current plan as…",
    snapshotPlaceholder: "Scenario name",
    snapshotAdd: "Save snapshot",
    presetNotApplicable:
      "That what-if does not apply to your plan (check your ages).",
    limitReached:
      "You can keep up to {max} scenarios. Remove one to add another.",
    empty:
      "No scenarios yet. Add a what-if above to see how it changes your number.",
    comparisonCaption: "Scenario comparison against your current plan",
    columns: {
      scenario: "Scenario",
      requiredPot: "Your number (today's money)",
      successChance: "Chance plan succeeds",
      projected: "Projected pot at retirement",
      gap: "Ahead / short by",
      vsBaseline: "Number vs current plan",
      retirementAge: "Retires at",
      actions: "Actions",
    },
    baselineTag: "Current plan",
    afterTaxNote: "Numbers are after tax.",
    unavailable: "Not available",
    differentCurrency: "Different currency: not comparable",
    noChange: "No change",
    moreThan: "{amount} more",
    lessThan: "{amount} less",
    pointsUp: "{points} points higher",
    pointsDown: "{points} points lower",
    ahead: "{amount} ahead",
    short: "{amount} short",
    rename: "Rename",
    renameLabel: "Name for {name}",
    save: "Save",
    cancel: "Cancel",
    clone: "Clone",
    remove: "Remove",
    removeTitle: "Remove this scenario?",
    removeBody: "This scenario will be deleted from this browser.",
    removeConfirm: "Remove scenario",
  },

  sensitivity: {
    title: "When could you retire, and what would change it?",
    intro:
      "Illustrative stress tests on your current plan, before tax. They are not forecasts.",
    computing: "Calculating…",
    unavailable:
      "Sensitivity is not available until your ages and retirement spending are valid.",
    ageHeading: "Retirement age",
    ageCaption: "Success chance and required pot by retirement age",
    earliest: "Earliest age reaching {target} success: {age}.",
    earliestNone: "No age in this range reaches {target} success.",
    columns: {
      age: "Retire at",
      successChance: "Chance plan succeeds",
      requiredPot: "Your number (today's money, before tax)",
      meets: "Meets target",
    },
    planned: "your plan",
    yes: "Yes",
    no: "No",
    stressHeading: "What if…",
    stressCaption: "How the required pot and success chance move under stress",
    stressColumns: {
      change: "Change",
      requiredPot: "Your number",
      potChange: "Difference",
      successChance: "Chance plan succeeds",
    },
    kinds: {
      spending: "Retirement spending {delta}",
      return: "Investment returns {delta} a year",
      fx: "£ per $ rate {delta}",
    },
  },
} as const;

export default enGB;
export type LocaleStrings = typeof enGB;
