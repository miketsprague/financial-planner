"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { getLocaleStrings } from "@/locales";
import { usePlanState } from "@/hooks/usePlanState";
import { useProjection } from "@/hooks/useProjection";
import { todaysMoneyInflationRate } from "@/lib/calculations";
import { computeHeadlineFigures, type HeadlineBasis } from "@/lib/headline";
import { annualSavingsForPlan, netWorthForPlan } from "@/lib/plan-engine";
import { householdRetirementAge, isValidHousehold } from "@/lib/household";
import { listOwnedAccounts, setPrimaryUsPerson } from "@/lib/household-edit";
import {
  addLifeEvent,
  createDefaultEvent,
  removeLifeEvent,
  setHome,
  updateLifeEvent,
} from "@/lib/home-edit";
import { generateId } from "@/lib/example-plan";
import { useHouseholdActions } from "@/hooks/useHouseholdActions";
import { PeopleSection } from "@/components/household/PeopleSection";
import { HouseholdNotice } from "@/components/household/HouseholdNotices";
import { computeInsights } from "@/lib/insights";
import {
  DashboardMetrics,
  getBalanceAtRetirement,
} from "@/components/dashboard/DashboardMetrics";
import { ProjectionChart } from "@/components/dashboard/ProjectionChart";
import { HeadlineCard } from "@/components/dashboard/HeadlineCard";
import { HeadlineDetails } from "@/components/dashboard/HeadlineDetails";
import { useHeadlineSolve } from "@/hooks/useHeadlineSolve";
import { SurvivorCaseCard } from "@/components/dashboard/SurvivorCaseCard";
import { useScenarios } from "@/hooks/useScenarios";
import { ScenariosSection } from "@/components/scenarios/ScenariosSection";
import { SensitivitySection } from "@/components/scenarios/SensitivitySection";
import { InsightsPanel } from "@/components/dashboard/InsightsPanel";
import { CashFlowSection } from "@/components/cash-flow/CashFlowSection";
import { HomeSection } from "@/components/home/HomeSection";
import { AccountsSection } from "@/components/accounts/AccountsSection";
import { GoalsSection } from "@/components/goals/GoalsSection";
import { BenefitsSection } from "@/components/benefits/BenefitsSection";
import { AssumptionsSection } from "@/components/assumptions/AssumptionsSection";
import { CrossBorderGuide } from "@/components/guide/CrossBorderGuide";
import { DataControls } from "@/components/data/DataControls";
import { Disclaimer } from "@/components/layout/Disclaimer";

const strings = getLocaleStrings("en-GB");

export default function Home() {
  const {
    plan,
    updatePlan,
    addGoal,
    updateGoal,
    removeGoal,
    addBenefit,
    updateBenefit,
    removeBenefit,
    exportPlanJson,
    importPlanJson,
    resetToExample,
  } = usePlanState();

  const [basis, setBasis] = useState<HeadlineBasis>("todays");
  const scenarioState = useScenarios();
  const householdActions = useHouseholdActions(updatePlan);
  const addPartnerAndScroll = () => {
    householdActions.enablePartner();
    // Wait for the editor to render before scrolling to it.
    setTimeout(() => {
      const el = document.getElementById("household");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      el?.querySelector<HTMLElement>("input")?.focus({ preventScroll: true });
    }, 0);
  };
  const { household } = plan;
  const { partner } = household;
  const householdValid = isValidHousehold(plan);
  const ownedAccounts = listOwnedAccounts(plan);

  // Inputs edit `plan` and echo instantly; every expensive result (projection,
  // Monte Carlo, solver, scenarios) is derived from `resultsPlan`, which lags
  // behind while the user is typing so keystrokes are never blocked.
  const resultsPlan = useDeferredValue(plan);
  const calculating = resultsPlan !== plan;
  const resultsRetirementAge = householdRetirementAge(resultsPlan);
  const { projection, monteCarlo } = useProjection(resultsPlan);
  const insights = useMemo(
    () => computeInsights(resultsPlan, monteCarlo),
    [resultsPlan, monteCarlo],
  );
  const netWorth = useMemo(() => netWorthForPlan(resultsPlan), [resultsPlan]);
  const annualSavings = useMemo(
    () => annualSavingsForPlan(resultsPlan),
    [resultsPlan],
  );
  const balanceAtRetirement = getBalanceAtRetirement(
    projection,
    resultsRetirementAge,
  );

  const headlineSolve = useHeadlineSolve(resultsPlan);

  const tileBalance =
    basis === "todays"
      ? computeHeadlineFigures(resultsPlan, 0, balanceAtRetirement, "todays")
          .projected
      : balanceAtRetirement;

  const dashboardMetrics = (
    <DashboardMetrics
      strings={strings}
      currency={resultsPlan.profile.reportingCurrency}
      netWorth={netWorth}
      annualSavings={annualSavings}
      retirementAge={resultsRetirementAge}
      successProbability={monteCarlo.successProbability}
      balanceAtRetirement={tileBalance}
      headlineV2={{
        basisSuffix:
          basis === "todays"
            ? strings.dashboard.basisTodaysSuffix
            : strings.dashboard.basisNominalSuffix,
      }}
    />
  );

  const nav = strings.layout.nav;
  const jumpLinks: [string, string][] = [
    ["your-number", nav.answer],
    ["household", nav.people],
    ["cash-flow", nav.cashFlow],
    ["accounts", nav.accounts],
    ["home", nav.home],
    ["scenarios", nav.scenarios],
    ["assumptions", nav.assumptions],
    ["details", nav.details],
    ["calculation", nav.calculation],
  ];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-white"
      >
        {strings.skipToContent}
      </a>

      <header className="border-b border-zinc-200 bg-white px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
              {strings.appTitle}
            </h1>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {strings.appSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-300">
              {strings.privacyBadge}
            </span>
            <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {strings.educationalBadge}
            </span>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        aria-busy={calculating}
        className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8"
      >
        {!householdValid && <HouseholdNotice strings={strings} />}

        <HeadlineCard
          strings={strings}
          plan={resultsPlan}
          balanceAtRetirement={balanceAtRetirement}
          planSuccessProbability={monteCarlo.successProbability}
          basis={basis}
          onBasisChange={setBasis}
          solved={headlineSolve}
        />

        <nav
          aria-label={strings.layout.jumpTo}
          className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
        >
          <span className="text-zinc-600 dark:text-zinc-400">
            {strings.layout.jumpTo}:
          </span>
          {jumpLinks.map(([href, label]) => (
            <a
              key={href}
              href={`#${href}`}
              className="text-blue-700 underline dark:text-blue-400"
            >
              {label}
            </a>
          ))}
        </nav>

        <PeopleSection
          strings={strings}
          plan={plan}
          onProfileChange={(changes) =>
            updatePlan((prev) => {
              const { isUsPerson, ...rest } = changes;
              const next = {
                ...prev,
                profile: { ...prev.profile, ...rest },
              };
              return isUsPerson === undefined
                ? next
                : setPrimaryUsPerson(next, isUsPerson);
            })
          }
          onEnable={householdActions.enablePartner}
          onDisable={householdActions.disablePartner}
          onHouseholdChange={householdActions.updateHousehold}
          onPartnerChange={householdActions.updatePartnerFields}
        />

        <CashFlowSection
          strings={strings}
          cashFlow={plan.cashFlow}
          onChange={(changes) =>
            updatePlan((prev) => ({
              ...prev,
              cashFlow: { ...prev.cashFlow, ...changes },
            }))
          }
          partnerIncome={
            partner
              ? {
                  value: partner.takeHomeIncome,
                  onChange: (takeHomeIncome) =>
                    householdActions.updatePartnerFields({ takeHomeIncome }),
                }
              : undefined
          }
        />

        <AccountsSection
          strings={strings}
          accounts={ownedAccounts.map((o) => o.account)}
          onAdd={householdActions.addAccount}
          onUpdate={householdActions.updateAccount}
          onRemove={householdActions.removeAccount}
          owners={
            partner
              ? Object.fromEntries(
                  ownedAccounts.map((o) => [o.account.id, o.owner]),
                )
              : undefined
          }
          onOwnerChange={householdActions.changeAccountOwner}
        />

        <HomeSection
          strings={strings}
          plan={plan}
          onHomeChange={(home) => updatePlan((prev) => setHome(prev, home))}
          onAddEvent={(kind) =>
            updatePlan((prev) =>
              addLifeEvent(
                prev,
                createDefaultEvent(prev, kind, generateId("event")),
              ),
            )
          }
          onUpdateEvent={(id, changes) =>
            updatePlan((prev) => updateLifeEvent(prev, id, changes))
          }
          onRemoveEvent={(id) =>
            updatePlan((prev) => removeLifeEvent(prev, id))
          }
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <GoalsSection
            strings={strings}
            goals={plan.goals}
            onAdd={addGoal}
            onUpdate={updateGoal}
            onRemove={removeGoal}
          />
          <BenefitsSection
            strings={strings}
            benefits={plan.benefits}
            onAdd={addBenefit}
            onUpdate={updateBenefit}
            onRemove={removeBenefit}
          />
        </div>

        {partner && (
          <BenefitsSection
            strings={strings}
            id="partner-benefits"
            title={`${partner.name || strings.household.partner}: ${strings.household.partnerBenefits}`}
            benefits={partner.benefits}
            onAdd={householdActions.addBenefit}
            onUpdate={householdActions.updateBenefit}
            onRemove={householdActions.removeBenefit}
          />
        )}

        <ScenariosSection
          strings={strings}
          plan={resultsPlan}
          scenarios={scenarioState.scenarios}
          canAdd={scenarioState.canAdd}
          onAddPreset={(preset) => scenarioState.addPreset(plan, preset)}
          onAddSnapshot={(name) => scenarioState.addSnapshot(plan, name)}
          onClone={scenarioState.clone}
          onRename={scenarioState.rename}
          onRemove={scenarioState.remove}
        />

        <AssumptionsSection
          strings={strings}
          assumptions={plan.assumptions}
          onChange={(changes) =>
            updatePlan((prev) => ({
              ...prev,
              assumptions: { ...prev.assumptions, ...changes },
            }))
          }
        />

        <section
          id="details"
          aria-labelledby="details-heading"
          className="flex flex-col gap-6"
        >
          <h2
            id="details-heading"
            className="text-xl font-bold text-zinc-900 dark:text-zinc-100"
          >
            {strings.layout.detailsTitle}
          </h2>
          {dashboardMetrics}

          <ProjectionChart
            strings={strings}
            currency={resultsPlan.profile.reportingCurrency}
            projection={projection}
            monteCarlo={monteCarlo}
            currentAge={resultsPlan.profile.currentAge}
            retirementAge={resultsRetirementAge}
            inflationRate={todaysMoneyInflationRate(
              resultsPlan.assumptions,
              resultsPlan.profile.reportingCurrency,
            )}
          />

          <InsightsPanel strings={strings} insights={insights} />

          <SurvivorCaseCard
            strings={strings}
            plan={resultsPlan}
            onSpendingRatioChange={(survivorSpendingRatio) =>
              householdActions.updateHousehold({ survivorSpendingRatio })
            }
            onAddPartner={addPartnerAndScroll}
          />

          <SensitivitySection strings={strings} plan={plan} />
        </section>

        <HeadlineDetails
          strings={strings}
          plan={resultsPlan}
          balanceAtRetirement={balanceAtRetirement}
          basis={basis}
          solved={headlineSolve}
          onGbpPerUsdChange={(gbpPerUsd) =>
            updatePlan((prev) => ({
              ...prev,
              assumptions: { ...prev.assumptions, gbpPerUsd },
            }))
          }
        />

        <CrossBorderGuide strings={strings} profile={plan.profile} />

        <DataControls
          strings={strings}
          exportPlanJson={exportPlanJson}
          importPlanJson={importPlanJson}
          resetToExample={resetToExample}
        />
      </main>

      <Disclaimer strings={strings} />
    </div>
  );
}
