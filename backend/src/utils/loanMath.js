/**
 * Flat monthly interest calculation for internal Bachat Gat loans.
 * monthlyInterest = principal * (monthlyRatePercent / 100)
 * totalInterest = monthlyInterest * tenureMonths
 * totalPayable = principal + totalInterest
 */
export function calculateFlatLoanSchedule(principalAmount, monthlyInterestRate, tenureMonths) {
  const principal = Number(principalAmount);
  const rate = Number(monthlyInterestRate);
  const tenure = Number(tenureMonths);

  if (!Number.isFinite(principal) || principal <= 0) {
    throw new Error('Principal amount must be greater than 0');
  }
  if (!Number.isFinite(rate) || rate < 0) {
    throw new Error('Monthly interest rate must be 0 or greater');
  }
  if (!Number.isInteger(tenure) || tenure <= 0) {
    throw new Error('Tenure months must be a positive integer');
  }

  const monthlyInterestAmount = roundCurrency(principal * (rate / 100));
  const totalInterest = roundCurrency(monthlyInterestAmount * tenure);
  const totalPayable = roundCurrency(principal + totalInterest);
  const monthlyEmi = roundCurrency(totalPayable / tenure);

  return {
    principalAmount: roundCurrency(principal),
    monthlyInterestRate: rate,
    tenureMonths: tenure,
    monthlyInterestAmount,
    totalInterest,
    totalPayable,
    monthlyEmi
  };
}

/**
 * Splits an EMI payment into interest and principal components based on flat monthly interest.
 */
export function splitEmiPayment(loan, paymentAmount) {
  const amount = roundCurrency(Number(paymentAmount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('EMI payment amount must be greater than 0');
  }

  const remainingTotal = roundCurrency(Number(loan.total_payable) - Number(loan.amount_paid));
  const cappedPayment = Math.min(amount, remainingTotal);
  const interestComponent = roundCurrency(Math.min(cappedPayment, Number(loan.monthly_interest_amount)));
  const principalComponent = roundCurrency(Math.max(0, cappedPayment - interestComponent));

  return {
    totalAmount: cappedPayment,
    interestComponent,
    principalComponent,
    newAmountPaid: roundCurrency(Number(loan.amount_paid) + cappedPayment),
    isClosed: roundCurrency(Number(loan.amount_paid) + cappedPayment) >= roundCurrency(Number(loan.total_payable)) - 0.01
  };
}

export function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}
