# US-UK tax, investing and retirement research

> **Educational research, not tax, legal or investment advice.** Scope: a US-UK dual-citizen couple resident in the UK, UK tax year 2026/27 (6 Apr 2026 – 5 Apr 2027) and US tax year 2026. All access dates are **24 Dec 2026**.

## How to read this document

Every figure carries a source tag in square brackets, e.g. `[S3]`, resolved in the [Source index](#source-index).

| Tag | Meaning |
|---|---|
| **VERIFIED** | Read directly in a primary source (HMRC/gov.uk, IRS, SSA, treaty text, Treasury Technical Explanation) during this research. |
| **SECONDARY** | Primary source could not be read directly (blocked, PDF-only or not fetched); figure taken from a secondary page that quotes it. Re-check before encoding. |
| **UNVERIFIED** | Stated from general knowledge or an unread primary source. Do **not** encode without confirming. |

Dual-citizen consequence throughout: the US taxes citizens on **worldwide income wherever they live** (the treaty "saving clause" preserves this), so the couple file in **both** countries every year. The UK taxes them as residents on worldwide income.

---

## 1. UK 2026/27: income tax, NI, CGT, dividends, savings

| Item | 2026/27 value | Status |
|---|---|---|
| Personal Allowance (PA) | £12,570 [S1] | VERIFIED |
| PA taper | −£1 per £2 of adjusted net income over £100,000; zero at £125,140 [S1] | VERIFIED |
| Basic rate 20% | taxable income £12,571–£50,270 (a £37,700 band above PA) [S1][S3] | VERIFIED |
| Higher rate 40% | £50,271–£125,140 [S1] | VERIFIED |
| Additional rate 45% | over £125,140 [S1] | VERIFIED |
| Employee NI (Class 1) | 8% between £242/wk and £967/wk; 2% above [S2] | VERIFIED |
| NI after State Pension age | none on employment earnings | UNVERIFIED |
| CGT annual exempt amount | £3,000 [S3] | VERIFIED |
| CGT rates | 18% within unused basic-rate band (£37,700), 24% above [S3] | VERIFIED |
| Dividend allowance | £500 [S4] | VERIFIED |
| Dividend rates above allowance | 10.75% basic, 35.75% higher, 39.35% additional [S4] | VERIFIED |
| Savings starting rate band | up to £5,000, reduced £1 per £1 of other income over PA (gone at £17,570) [S5] | VERIFIED |
| Personal Savings Allowance | £1,000 basic / £500 higher / £0 additional [S5] | VERIFIED |
| Savings interest rates | 20% / 40% / 45% | UNVERIFIED |
| ISA annual limit | £20,000 across ISA types; only UK residents can open one [S6] | VERIFIED |
| Marriage Allowance | transfer of part of PA to a spouse; amount and conditions not re-read | existence VERIFIED [S1]; amount UNVERIFIED |

Notes for modelling:

- Dividends and savings stack on top of other income (dividends last), so band stacking order matters.
- The effective 60% marginal rate between £100,000 and £125,140 (PA taper) matters for drawdown planning.
- Scottish rates differ [S1]; default to England/Wales/NI.

## 2. US federal 2026: brackets, standard deduction, LTCG, NIIT, filing status

### 2.1 Figures (Rev. Proc. 2025-32 as amended by the 2025 "One Big Beautiful Bill") [S7]

| Rate | Single (taxable income over) | Married filing jointly (over) |
|---|---|---|
| 10% | $0 | $0 |
| 12% | $12,400 | $24,800 |
| 22% | $50,400 | $100,800 |
| 24% | $105,700 | $211,400 |
| 32% | $201,775 | $403,550 |
| 35% | $256,225 | $512,450 |
| 37% | $640,600 | $768,700 |

MFS brackets were not on the page read; assume Single's brackets with a 37% threshold of half MFJ's (UNVERIFIED).

| Item | 2026 | Status |
|---|---|---|
| Standard deduction | $16,100 single or MFS; $32,200 MFJ; $24,150 head of household [S7] | VERIFIED |
| Age-65+ "senior deduction" (OBBB, temporary) | exists [S7]; amount and phase-out not checked (believed $6,000 per person) | UNVERIFIED |
| LTCG 0% up to | $49,450 single/MFS; $98,900 MFJ [S8] | VERIFIED |
| LTCG 15% up to | $545,500 single; $613,700 MFJ; $306,850 MFS; 20% above [S8] | VERIFIED |
| Qualified dividends | taxed at LTCG rates [S11] | VERIFIED |
| Short-term gains, non-qualified dividends, interest | ordinary rates; long-term means held over one year [S9] | VERIFIED |
| NIIT | 3.8% on lesser of net investment income or MAGI over $250,000 MFJ / $125,000 MFS / $200,000 single; MAGI adds back excluded foreign earned income [S10]. Not inflation-indexed (UNVERIFIED). | VERIFIED |
| FEIE | $132,900 [S7] | VERIFIED |
| Estate basic exclusion | $15,000,000 [S7] | VERIFIED |
| Annual gift exclusion | $19,000; to a non-US-citizen spouse $194,000 [S7] | VERIFIED |

UK ISA income, UK dividends and UK gains are all still US net investment income.

### 2.2 Filing status for a UK-resident couple

**Case A: both spouses are US persons.** Choose MFJ or MFS each year. MFJ has wider brackets, the $32,200 deduction and a $250,000 NIIT threshold. MFS halves several thresholds ($125,000 NIIT; LTCG 15% zone $306,850). Under MFS each spouse has a separate FTC limitation; under MFJ they are combined. The app should compute both and show the lower.

**Case B: wife is not a US person (nonresident alien).** The husband's options are (1) **MFS** reporting only his own income, or (2) elect under **IRC §6013(g)** to treat her as a US resident for the whole year and file **MFJ**, which taxes her **worldwide** income and brings her accounts into FBAR/8938/PFIC reporting. The election continues until revoked. Her status also affects gift/estate rules (section 8). §6013(g) and filing-status rules: UNVERIFIED (confirm against IRS Pub. 519).

## 3. FEIE vs Foreign Tax Credit (FTC)

| Topic | Finding | Status |
|---|---|---|
| FEIE | Excludes **earned income only**, up to $132,900 in 2026 [S7]; irrelevant to pensions, dividends, interest, gains. | limit VERIFIED; earned-only scope UNVERIFIED (Form 2555) |
| FEIE side effect | Excluded income still occupies the low brackets (stacking); NIIT MAGI adds it back [S10]. | NIIT part VERIFIED |
| FTC | UK income tax paid is credited against US tax on the same income, up to the US tax on foreign-source income in that basket; treaty Art. 24 allows the credit [S12]. | VERIFIED |
| Baskets | Relevant: **passive** (interest, dividends, gains, rent) and **general** (wages, pensions). Credits cannot cross baskets. | UNVERIFIED (IRC §904) |
| Carryover | Back 1 year, forward 10, same basket. | UNVERIFIED (IRC §904(c)) |
| Qualified dividends/LTCG | Foreign-source income taxed at reduced US rates is scaled in the FTC limit: ×0.4054 at 15%, ×0.5405 at 20% (0% rate income excluded) [S11]. | VERIFIED |
| NIIT | Not creditable through the ordinary FTC (*Toulouse v. Commissioner*); treat as residual US tax. | UNVERIFIED |

**Why FTC usually wins in the UK.** UK rates exceed US rates over most of the range for wages and pensions (20% above a £12,570 PA vs US 10%/12% above a $32,200 deduction; 40%/45% vs 22–24%). UK tax therefore usually exceeds US tax, leaving zero US tax plus excess credit. FEIE would exclude the income and forfeit the credit for it, and it does nothing for pension, dividend or gain income, which is what retirees have. Residual **US** tax appears where the UK exempts or under-taxes: (a) **ISA, Roth-type and 25% lump-sum** income (no UK tax to credit); (b) UK **dividends at 10.75%** vs US 15% (with the 0.4054 scaling); (c) NIIT; (d) US deduction/bracket structure vs UK PA for income the UK barely taxes.

Mixed-basket pitfall: excess **general** basket credit (wages/pension taxed at 20–40%) cannot offset **passive** residual US tax on ISA income or dividends. Hence basket-aware FTC with carryover (issue #80).

## 4. Treaty (Arts. 1, 17, 18, 24) and treatment of SIPP, workplace pensions, 25% lump sum, ISAs

Primary text: UK-US Convention of 24 July 2001 as amended by the 2002 protocol [S12]; Treasury Technical Explanation (TE) [S13]. The 1975 TE on irs.gov is outdated; use the 2002 TE.

| Provision | Effect | Status |
|---|---|---|
| Art. 1(4) saving clause | Each State may tax its own citizens/residents as if the treaty did not exist, except for listed provisions including Arts. 17(1)(b), 17(3), 18(1), 18(5), 24 [S12][S13]. | VERIFIED |
| Art. 17(1)(a) | Pensions taxable only in the recipient's State of residence, but **subject to the saving clause**: a US citizen in the UK is still taxed by the US, with UK tax credited [S12][S13]. | VERIFIED |
| Art. 17(1)(b) | A pension amount **exempt in the State where the scheme is established** is exempt in the other State. **Excepted from the saving clause.** TE examples: Roth IRA distributions; return of non-deductible IRA contributions [S13]. | VERIFIED |
| TE statement | A US citizen receiving a distribution from a UK scheme is taxable on only the portion taxable in the UK [S13]. This supports US exemption of the **UK 25% tax-free lump sum**; the TE does not name it, so treat as strong inference and confirm. | text VERIFIED; application inferred |
| Art. 17(2) | Lump sums taxable only in the scheme's State, but **subject to the saving clause**, so the US can still tax its citizens [S13]. | VERIFIED |
| Art. 17(3) | Social security paid by one State to a resident of the other is taxable only in the recipient's State of residence; **excepted from the saving clause**. US Social Security paid to a US citizen living in the UK is not subject to US tax; the UK taxes it [S12][S13]. | VERIFIED |
| Art. 18(1) | Income accruing in a pension scheme in the other State is taxed only when paid out; **excepted from the saving clause**, so UK pension growth is deferred for US purposes [S12][S13]. | VERIFIED |
| Art. 18(5) | US citizen resident in the UK, employed in the UK: contributions to a UK scheme borne by the UK employer are excluded from US income, within US-equivalent limits and only if the US competent authority agrees the scheme corresponds. Personal SIPP contributions get no such relief [S12]. | text VERIFIED; scheme-by-scheme agreement UNVERIFIED |
| Art. 24 | US credit for UK income tax [S12]. | VERIFIED |

| Wrapper | UK view | US view (citizen resident in UK) | Status |
|---|---|---|---|
| Workplace pension / SIPP growth | Tax-free growth; contributions get UK relief | Growth deferred (Art. 18(1)); UK-employer contributions excluded while employed in UK (Art. 18(5)); personal SIPP contributions not deductible | treaty VERIFIED; practice UNVERIFIED |
| 25% tax-free lump sum | Tax-free; Lump Sum Allowance £268,275, Lump Sum and Death Benefit Allowance £1,073,100; lifetime allowance abolished 6 Apr 2024 [S14] | Likely exempt via Art. 17(1)(b) | UK VERIFIED; US inferred |
| Taxable drawdown (75%) | Income tax at marginal rates | US-taxable under saving clause; UK tax creditable (general basket) | VERIFIED |
| ISA | Income and gains tax-free [S6] | **Not recognised.** Interest, dividends and gains US-taxable yearly; no UK tax to credit; funds usually PFICs (section 6) | UK VERIFIED; US treatment UNVERIFIED (no treaty article covers ISAs; widely accepted) |
| GIA | CGT, dividend and savings tax | US capital gains; FTC for UK tax; PFIC if UK funds | rates VERIFIED; interaction UNVERIFIED |
| UK State Pension | Taxable pension income | **Open question** (section 7.2) | UNVERIFIED |

Minimum UK pension access age rises from 55 to **57 on 6 April 2028** (Finance Act 2022; issue #82 assumes it): UNVERIFIED here.

## 5. US accounts seen from the UK

| Topic | Finding | Status |
|---|---|---|
| RMD age | **73**; no RMD from Roth IRAs or designated Roth accounts in the owner's lifetime [S15]. Age 75 from 2033 (SECURE 2.0). | 73 VERIFIED; 75 UNVERIFIED |
| RMD calculation | Prior year-end balance ÷ Uniform Lifetime Table divisor [S15] | VERIFIED |
| Early withdrawal | 10% additional US tax before 59½ with exceptions (IRC §72(t)) | UNVERIFIED |
| Roth | Qualified distributions are US tax-free and the UK must exempt them under Art. 17(1)(b) [S13]. Five-year and 59½ rules decide "qualified". | treaty VERIFIED; rule detail UNVERIFIED |
| Traditional 401(k)/IRA | US ordinary income; UK taxes the pension income with credit relief for double tax [S12][S13] | VERIFIED |
| Lump sums | Art. 17(2) plus saving clause: both countries may tax; credit relief [S13] | VERIFIED |
| Roth conversion | US-taxable at conversion; the UK may see no event, so no UK tax to credit (pure residual US tax) | UNVERIFIED |
| New 401(k) contributions while UK-resident | Needs US-source earned income and a plan | UNVERIFIED |

## 6. PFIC, FBAR, FATCA/Form 8938

**PFIC.** Most non-US pooled funds (UK OEICs, unit trusts, UCITS ETFs, investment trusts, ISA-held funds) are passive foreign investment companies for a US person. Default §1291 "excess distribution" treatment taxes gains at the top rate plus an interest charge. Relief elections are **QEF** (needs a PFIC statement from the fund, rarely supplied by UK funds) and **mark-to-market** (annual gains as ordinary income). **Form 8621** is filed per fund, with a **$25,000** consolidated filing threshold in some cases [S16]. UK funds are therefore usually uneconomic in taxable accounts for the couple; US-listed ETFs are often unavailable to UK retail investors (PRIIPs/KID: UNVERIFIED); direct shares, gilts and cash avoid PFICs. UK "reporting fund" status does not avoid PFIC status. PFIC mechanics beyond the Form 8621 instructions: UNVERIFIED.

**FBAR (FinCEN 114).** Required if aggregate foreign financial accounts exceed **$10,000** at any time in the year [S17][S18]. Includes UK bank accounts, ISAs, SIPPs (pensions reportable: UNVERIFIED) and joint accounts.

**Form 8938 (FATCA).** Living abroad: single/MFS **$200,000** year-end or **$300,000** any time; MFJ **$400,000** / **$600,000**. Living in the US: $50,000 / $75,000 single, $100,000 / $150,000 MFJ [S19][S20]. It does not replace FBAR [S19]. Exact figures partly SECONDARY.

**FATCA.** UK institutions report US-person accounts via HMRC to the IRS; some UK brokers decline US persons (UNVERIFIED).

## 7. State Pension and Social Security

### 7.1 UK State Pension

| Item | Value | Status |
|---|---|---|
| Full new State Pension | **£241.30 per week** (about £12,548 a year) [S21] | VERIFIED |
| Qualifying years | 35 for the full amount; at least 10 for any new State Pension [S21][S22] | 35 VERIFIED; 10 SECONDARY |
| Uprating (triple lock) | Highest of average earnings growth, CPI, or 2.5% [S21] | VERIFIED |
| State Pension age | 66 rising to 67 between 2026 and 2028; 68 between 2044 and 2046 under current law [S23] | SECONDARY; use the gov.uk checker per person |
| Voluntary Class 3 | £18.40 a week in 2026/27; one year adds about 1/35 of the full pension [S22] | SECONDARY |
| Deferral uplift | not verified | UNVERIFIED |

US-resident years may leave gaps; each spouse needs a GOV.UK forecast.

### 7.2 US Social Security

| Item | Value | Status |
|---|---|---|
| 2026 COLA / taxable maximum | 2.8% / $184,500 [S24] | VERIFIED |
| Insured status | 40 credits (10 years) | UNVERIFIED |
| PIA | Top-35-year indexed earnings with bend points (2026 values not verified) | UNVERIFIED |
| Claiming age | FRA 67 (born 1960+); claiming at 62 cuts about 30%; delay to 70 adds 8% a year | UNVERIFIED (SSA returned HTTP 403) |
| WEP/GPO | **Repealed** by the Social Security Fairness Act (signed 5 Jan 2025) for benefits payable after Dec 2023 [S25] | VERIFIED |
| Totalisation | US-UK agreement (1984) combines credits for eligibility, then pro-rates | UNVERIFIED |
| Taxation | Art. 17(3): taxable only in the UK, even for a US citizen [S12][S13] | treaty VERIFIED; UK mechanics UNVERIFIED |
| UK State Pension for a US citizen in the UK | Art. 17(3) covers payments to a resident of the *other* State; a UK State Pension paid to a UK resident is not obviously covered. Whether the US also taxes it (with UK credit) is **not settled by the sources read**. Model conservatively as US-taxable with credit; flag to adviser. | **OPEN QUESTION** |

## 8. Inheritance, estate and gift tax

### 8.1 UK IHT

| Item | Value | Status |
|---|---|---|
| Nil-rate band | £325,000; 40% above [S26] | VERIFIED |
| Residence nil-rate band | combined up to £500,000 when the home passes to direct descendants [S26] | VERIFIED |
| Spouse | Exempt; unused threshold transfers [S26]. Cap for a non-UK-domiciled/non-LTR spouse: UNVERIFIED. | VERIFIED (general) |
| Long-term UK resident | From **6 April 2025**, worldwide assets are in scope once UK resident in at least **10 of the last 20 tax years**; after leaving, the tail is 3–10 years depending on length of residence [S27][S28]. Assume US assets are in scope. | VERIFIED |
| Pensions | Most unused pension funds enter the estate for deaths on or after **6 April 2027**; personal representatives report and pay [S29] | VERIFIED |
| Gifts | 7-year rule with taper relief [S26] | VERIFIED |

### 8.2 US estate and gift tax

- Citizens are taxed on worldwide estates; exclusion **$15,000,000** (2026); annual gift exclusion $19,000, or **$194,000** to a non-citizen spouse [S7].
- Both spouses US citizens: unlimited marital deduction (UNVERIFIED).
- Wife not a US citizen: marital deduction is denied unless property passes to a **QDOT** (IRC §2056A) or she becomes a citizen before filing (UNVERIFIED). At modest estates this is mostly administrative, not a tax cost.
- The 1978 UK-US estate and gift tax treaty and credit interplay with IHT: UNVERIFIED. Both countries' wills need adviser input.

## 9. Currency, inflation, sequence risk, withdrawal rates

| Topic | Finding | Status |
|---|---|---|
| FX | The US measures tax in **USD**, so GBP assets, cash and debt can show USD gains/losses (§988) and a tax bill with no economic gain. | UNVERIFIED |
| Spending currency | Couple spend GBP; USD assets carry GBP/USD risk | logical |
| Inflation | UK State Pension uses the triple lock [S21]; US Social Security uses COLA (2.8% for 2026) [S24]. UK vs US CPI not compared. | UNVERIFIED (ONS/BLS not fetched) |
| Safe withdrawal rate | Morningstar 2025: **3.9%** starting rate, 30 years, 90% success, 30–50% equity; **3.5%** for 35 years; up to 5.7% with flexible strategies [S30]. **US-retiree based**; secondary pages calling it UK-specific are wrong. | SECONDARY |
| UK-specific evidence | No FCA/MoneyHelper SWR source found; claims of a UK 3.0–3.5% were not traced to a primary study. | UNVERIFIED |
| Sequence risk | Return order matters for drawdown even at equal average returns | general |
| Early retirees | Long horizons lower SWR; the 35-year case is the better benchmark | inference |

---

## 10. Modelling implications

### 10.1 Must encode (year-keyed with sources, issue #77)

1. UK income tax bands, PA with the £100k–£125,140 taper, employee NI, CGT (18%/24%, £3,000 AEA, £37,700 band), dividend (£500; 10.75/35.75/39.35) and savings (starting rate, PSA), with correct stacking order.
2. US brackets (Single, MFJ, MFS), standard deduction, LTCG/qualified-dividend 0/15/20 stacking on top of ordinary income, NIIT, and the filing-status choice (MFJ vs MFS; nonresident-spouse MFS vs §6013(g)).
3. FTC with passive/general baskets, rate-differential scaling (0.4054, 0.5405) and carryover. Residual US tax from ISA, Roth, 25% lump sum and dividend mismatches is the key output.
4. Treaty rules: Art. 17(1)(b), Art. 17(3), Art. 18(1).
5. Wrappers: ISA UK-free but US-taxable (PFIC flag); SIPP 25% / £268,275 LSA; access age 55→57 (2028); 401k/IRA taxable; Roth tax-free; RMD age 73.
6. State Pension £241.30/week, 35 years (10 minimum), uprating, SPA by date of birth; Social Security claim adjustments; no WEP/GPO offset.
7. UK IHT on pensions from 6 April 2027; LTR worldwide scope; US estate exclusion $15M.

### 10.2 Approximate (show assumptions in the UI)

- **PFIC**: do not model excess-distribution mechanics. Flag the risk and offer a simplified treatment (mark-to-market, i.e. annual gains as ordinary income with UK credit) or "hold non-PFIC assets only".
- **FX**: GBP/USD as a correlated series in #87; US-basis FX gain assumed zero unless the user enters USD basis.
- **Social Security / State Pension**: use entered forecasts, not a full PIA engine, until bend points are verified.
- **Savings rates, Marriage Allowance, senior deduction, Scottish rates**: constant defaults with year-keyed overrides.
- **UK State Pension for a US citizen**: configurable switch, conservative default.
- **Inflation**: separate UK and US paths; same real-return assumptions by default.
- **Safe withdrawal rate**: show 3.5–4.0% as a benchmark beside simulation; never as the answer.
- **IHT**: 40% above NRB/RNRB with spouse exemption; no trusts or reliefs.

### 10.3 Open questions for the couple or a cross-border adviser

1. Is the wife a US person? This decides MFJ vs MFS, §6013(g), her FBAR/8938/PFIC duties, and QDOT.
2. US earnings history (40 credits) and UK NI gaps; SSA statement and GOV.UK forecast for each.
3. Account inventory: SIPPs, workplace DB/DC pensions, ISAs, GIAs, 401k/IRA/Roth, UK property (US §121 vs UK PRR), cash.
4. Has the US competent authority recognised each UK workplace scheme under Art. 18(5)? Any personal SIPP contributions?
5. US treatment of the UK State Pension and of the 25% lump sum in practice.
6. Are existing UK funds PFICs, and are Forms 8621, FBAR and 8938 filed? Any past non-compliance?
7. Future residence (stay UK or move to US), LTR tail, US-situs assets, will drafting.
8. Spending-currency split and tolerance for GBP/USD risk.
9. Appetite for Roth conversions given NIIT and FTC basket mismatch; timing of the 25% lump sum.

---

## Findings mapped to existing issues

| Issue | Finding | Suggested acceptance-criteria corrections |
|---|---|---|
| **#77** Year-keyed tax tables | Some values could not be read primary-first (SSA blocked; savings rates, MFS 37%, SPA, several US-account rules UNVERIFIED). | Each value carries `sourceUrl`, `accessedOn`, `verifiedStatus`; tests fail if a value used in a headline result is unverified. Include UK dividend rates/£500 allowance, CGT 18/24% with £3,000 AEA, NI thresholds, PSA/starting rate, ISA £20,000, LSA £268,275/LSDBA £1,073,100, FEIE, NIIT thresholds, RMD age, FBAR/8938 thresholds, US estate $15M. Key by tax year, jurisdiction and filing status. |
| **#86** UK income tax + NI | Taper, dividend/savings stacking; NI is employee Class 1 8%/2% only. | Golden tests for £100k–£125,140 (60% marginal), dividend-on-top stacking, savings starting rate; dividend rates 10.75/35.75/39.35; state NI scope (employment only) and Scottish rates out of scope. |
| **#78** US federal engine | 2026 OBBB-amended values in section 2; MFS thresholds differ; senior deduction exists. | Add NIIT by status; qualified dividend/LTCG stacking on ordinary income; MFS LTCG 15% limit $306,850; filing-status chooser including nonresident-spouse §6013(g); golden tests tied to Rev. Proc. 2025-32 [S7][S8]. |
| **#80** FTC and treaty | Needs baskets, carryover, rate-differential scaling, NIIT non-creditable, treaty exceptions to the saving clause. "Pub 514-style" cases are too narrow. | Separate-basket and carryover tests; scaling factors [S11]; Art. 17(3) (US Social Security untaxed by the US); Art. 17(1)(b) (UK 25% lump sum, Roth exempt); FEIE not applied to non-earned income, with NIIT add-back; assumptions list including the State Pension open question. |
| **#82** Wrappers and gross-to-net | ISA, SIPP LSA/age 57, 401k/IRA/Roth/RMD 73 match. Missing: US treatment of the 25% lump sum, Art. 18(5), FBAR/8938 flags, 59½ penalty, RMD 75 from 2033. | Wrapper × jurisdiction matrix tests (UK tax, US tax, treaty override, PFIC flag); FBAR/8938 warnings by balance; US early-withdrawal penalty; Roth qualified rules. |
| **#83** State Pension and Social Security | WEP/GPO repealed; totalisation unverified; SPA 66→67 (2026–28); Class 3 option. | Remove WEP/GPO logic; add Class 3 option; SPA-by-DOB test; US COLA and taxable max; totalisation as an input not a formula; Art. 17(3) taxation; State-Pension-for-US-citizen switch. |
| **#81** Withdrawal order | ISA withdrawals are not US-free; Roth conversions are US-only cost; FTC basket limits; PCLS timing; PA taper. | Objective is lifetime combined UK+US tax with basket constraints; ISA treated as US-taxable; include "25% lump sum first" and Roth ladder; compare strategies with and without US filing. |
| **#87** Correlated Monte Carlo | FX affects US-basis tax as well as spending; UK/US inflation differ; SWR benchmark 3.5–4.0% is US evidence. | Separate UK CPI and US CPI paths; GBP/USD feeding spending and US-basis FX gains; SWR benchmark display with source and "US-based" caveat; keep the <2s and P10–P90 criteria. |

## Source index

| Tag | Source | URL | Accessed |
|---|---|---|---|
| S1 | GOV.UK – Income Tax rates and Personal Allowances | https://www.gov.uk/income-tax-rates | 2026-12-24 |
| S2 | GOV.UK – National Insurance rates and categories | https://www.gov.uk/national-insurance-rates-letters | 2026-12-24 |
| S3 | GOV.UK – Capital Gains Tax rates | https://www.gov.uk/capital-gains-tax/rates | 2026-12-24 |
| S4 | GOV.UK – Tax on dividends | https://www.gov.uk/tax-on-dividends | 2026-12-24 |
| S5 | GOV.UK – Tax-free savings interest | https://www.gov.uk/apply-tax-free-interest-on-savings/how-much-is-tax-free | 2026-12-24 |
| S6 | GOV.UK – Individual Savings Accounts | https://www.gov.uk/individual-savings-accounts | 2026-12-24 |
| S7 | IRS – 2026 inflation adjustments | https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill | 2026-12-24 |
| S8 | IRS – Rev. Proc. 2025-32 (LTCG thresholds, read from PDF) | https://www.irs.gov/pub/irs-drop/rp-25-32.pdf | 2026-12-24 |
| S9 | IRS – Topic 409, Capital gains and losses | https://www.irs.gov/taxtopics/tc409 | 2026-12-24 |
| S10 | IRS – Topic 559, Net Investment Income Tax | https://www.irs.gov/taxtopics/tc559 | 2026-12-24 |
| S11 | IRS – Foreign tax credit compliance tips | https://www.irs.gov/individuals/international-taxpayers/foreign-tax-credit-compliance-tips | 2026-12-24 |
| S12 | GOV.UK – 2001 UK-USA convention as amended by the 2002 protocol | https://www.gov.uk/government/publications/usa-tax-treaties/2001-uk-usa-double-taxation-convention-as-amended-by-the-2002-protocol-in-force | 2026-12-24 |
| S13 | US Treasury – Technical Explanation, 2002 protocol | https://home.treasury.gov/system/files/131/Treaty-UK-Protocol-TE-7-22-2002.pdf | 2026-12-24 |
| S14 | GOV.UK – Lump sum allowance | https://www.gov.uk/tax-on-your-private-pension/lump-sum-allowance | 2026-12-24 |
| S15 | IRS – Retirement topics: required minimum distributions | https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-required-minimum-distributions-rmds | 2026-12-24 |
| S16 | IRS – Instructions for Form 8621 | https://www.irs.gov/instructions/i8621 | 2026-12-24 |
| S17 | IRS – Comparison of Form 8938 and FBAR requirements | https://www.irs.gov/businesses/comparison-of-form-8938-and-fbar-requirements | 2026-12-24 (search snippet) |
| S18 | FBAR $10,000 threshold (secondary guide) | https://nottinghamcpa.com/guides/foreign-accounts-fbar-form-8938 | 2026-12-24 (SECONDARY) |
| S19 | IRS – Summary of FATCA reporting for US taxpayers | https://www.irs.gov/businesses/corporations/summary-of-fatca-reporting-for-us-taxpayers | 2026-12-24 |
| S20 | Form 8938 abroad MFJ $400k/$600k (secondary guide) | https://nottinghamcpa.com/guides/foreign-accounts-fbar-form-8938 | 2026-12-24 (SECONDARY) |
| S21 | GOV.UK – New State Pension: what you'll get | https://www.gov.uk/new-state-pension/what-youll-get | 2026-12-24 |
| S22 | Class 3 contribution guide (secondary) | https://govexplained.co.uk/tax-national-insurance/national-insurance/voluntary-national-insurance-contributions/ | 2026-12-24 (SECONDARY) |
| S23 | State Pension age timetable (secondary; gov.uk checker is authoritative) | https://statepensioncalc.co.uk/state-pension-age-timetable/ | 2026-12-24 (SECONDARY) |
| S24 | SSA – 2026 COLA fact sheet | https://www.ssa.gov/news/en/cola/factsheets/2026.html | 2026-12-24 (search snippet; direct fetch 403) |
| S25 | SSA – Social Security Fairness Act | https://www.ssa.gov/benefits/retirement/social-security-fairness-act.html | 2026-12-24 (search snippet) |
| S26 | GOV.UK – Inheritance Tax | https://www.gov.uk/inheritance-tax | 2026-12-24 |
| S27 | GOV.UK – IHT if you're a long-term UK resident | https://www.gov.uk/guidance/inheritance-tax-if-youre-a-long-term-uk-resident | 2026-12-24 |
| S28 | HMRC IHT Manual IHTM47020 | https://www.gov.uk/hmrc-internal-manuals/inheritance-tax-manual/ihtm47020 | 2026-12-24 (search snippet) |
| S29 | GOV.UK – IHT: unused pension funds and death benefits | https://www.gov.uk/government/publications/inheritance-tax-unused-pension-funds-and-death-benefits/inheritance-tax-unused-pension-funds-and-death-benefits | 2026-12-24 |
| S30 | Morningstar – The State of Retirement Income: 2025 | https://assets.contentstack.io/v3/assets/blt9415ea4cc4157833/bltb73b87c5d0c70ead/The_State_of_Retirement_Income_2025.pdf | 2026-12-24 (SECONDARY) |

Not accessible: SSA benefit and agreement pages (HTTP 403), IRS FBAR landing page, Pubs 514/519/54, MoneyHelper and FCA pages. Items depending on them are UNVERIFIED.
