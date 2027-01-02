function Assert-FreePlan($plan) {
if ($plan.accountPlanType -ne 'FREE' -or $plan.accountPlanStatus -ne 'ACTIVE' -or
    $plan.accountPlanRemainingCredits.amount -le 0 -or !$plan.accountPlanExpirationDate -or
    [DateTimeOffset]$plan.accountPlanExpirationDate -le [DateTimeOffset]::UtcNow) {
    throw 'Deploy diblokir. Perlu Free Plan aktif dengan kredit tersisa.'
}
}
