param([switch]$Deploy)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/../plan.ps1"
$cli = "$env:LOCALAPPDATA/Programs/Amazon/AWSCLIV2/aws.exe"
if (!(Test-Path $cli)) { $cli = (Get-Command aws -CommandType Application).Source }
function Invoke-ContentAws {
  $result = & $cli --no-cli-pager --output json --profile ngeklip-dev @args
  if ($LASTEXITCODE) {throw 'AWS CLI gagal'}
  $result
}
$plan = Invoke-ContentAws freetier get-account-plan-state --region us-east-1 | ConvertFrom-Json
Assert-FreePlan $plan
$region = 'ap-southeast-2'
$identity = Invoke-ContentAws sts get-caller-identity --region $region | ConvertFrom-Json
if (!$plan.accountId -or $plan.accountId -ne $identity.Account) {throw 'Akun berbeda'}
$template = Join-Path $PSScriptRoot stack.yaml
Invoke-ContentAws cloudformation validate-template --region $region --template-body "file://$template" | Out-Null
if (!$Deploy) { Write-Host 'Template valid'; return }
Invoke-ContentAws cloudformation deploy --region $region --stack-name ngeklip-content-beta --template-file $template --no-fail-on-empty-changeset
