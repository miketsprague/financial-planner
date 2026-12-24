// Pure salary-growth and employer pension contribution estimators (issue #74).
// Statutory figures live in tax-config.ts; employer scheme terms (match %, caps) are user inputs.
import { UK_AUTO_ENROLMENT_2026_27, US_401K_2026 } from "./tax-config";

const AE = UK_AUTO_ENROLMENT_2026_27.values;
const K401 = US_401K_2026.values;
const nonNeg = (n: number | undefined): number =>
  Number.isFinite(n) ? Math.max(0, n as number) : 0;

/** Salary after `years` of compound growth at `growthRate` (nominal, e.g. 0.03). Rates below -100% floor at 0. */
export function salaryAtYear(
  startingSalary: number,
  growthRate: number,
  years: number,
): number {
  const rate = Number.isFinite(growthRate) ? Math.max(-1, growthRate) : 0;
  return nonNeg(startingSalary) * Math.pow(1 + rate, nonNeg(years));
}

export type PensionContribution = {
  employee: number;
  employer: number;
  total: number;
};

/** UK auto-enrolment: percentages apply to earnings between the qualifying-earnings lower and upper limits. */
export function ukAutoEnrolmentContribution(
  salary: number,
  employeeRate: number,
  employerRate: number,
): PensionContribution {
  const s = nonNeg(salary);
  const qualifying = Math.max(
    0,
    Math.min(s, AE.qualifyingEarningsUpper) - AE.qualifyingEarningsLower,
  );
  const employee = qualifying * nonNeg(employeeRate);
  const employer = qualifying * nonNeg(employerRate);
  return { employee, employer, total: employee + employer };
}

/** True when the rates meet the statutory UK auto-enrolment minimums. */
export function meetsUkAutoEnrolmentMinimum(
  employeeRate: number,
  employerRate: number,
): boolean {
  return (
    employerRate >= AE.minimumEmployerRate &&
    employeeRate + employerRate >= AE.minimumTotalRate
  );
}

/**
 * US 401(k): employee deferral is capped at the elective deferral limit; the employer matches
 * `matchRate` of deferred pay up to `matchCapRate` of salary. Total additions are capped at the annual additions limit.
 */
export function usEmployerMatch(
  salary: number,
  employeeDeferralRate: number,
  matchRate: number,
  matchCapRate: number,
): PensionContribution {
  const s = nonNeg(salary);
  const employee = Math.min(
    s * nonNeg(employeeDeferralRate),
    K401.electiveDeferralLimit,
  );
  const matchedBase = Math.min(employee, s * nonNeg(matchCapRate));
  const employer = Math.min(
    matchedBase * nonNeg(matchRate),
    Math.max(0, K401.annualAdditionsLimit - employee),
  );
  return { employee, employer, total: employee + employer };
}

export type EmploymentIncomeInputs = {
  startingSalary: number;
  /** Annual nominal salary growth, e.g. 0.03. */
  growthRate: number;
  years: number;
  scheme: "uk-auto-enrolment" | "us-401k";
  employeeRate: number;
  /** UK: employer rate on qualifying earnings. US: match rate on deferrals. */
  employerRate: number;
  /** US only: salary share up to which the match applies. */
  matchCapRate?: number;
};

export type EmploymentIncomeYear = {
  year: number;
  salary: number;
  employee: number;
  employer: number;
  total: number;
};

/** Year-by-year salary and pension contributions; year 0 is the starting salary. */
export function projectEmploymentIncome(
  inputs: EmploymentIncomeInputs,
): EmploymentIncomeYear[] {
  const years = Math.floor(nonNeg(inputs.years));
  return Array.from({ length: years + 1 }, (_, year) => {
    const salary = salaryAtYear(inputs.startingSalary, inputs.growthRate, year);
    const c =
      inputs.scheme === "uk-auto-enrolment"
        ? ukAutoEnrolmentContribution(
            salary,
            inputs.employeeRate,
            inputs.employerRate,
          )
        : usEmployerMatch(
            salary,
            inputs.employeeRate,
            inputs.employerRate,
            inputs.matchCapRate ?? 0,
          );
    return { year, salary, ...c };
  });
}
