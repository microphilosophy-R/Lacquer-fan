# Windows release signing. DPAPI protects the password for this Windows user.
param([switch]$CreateKey)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Web build failed" }
$directory = Join-Path $HOME ".android\lacquer-fan"
$keystore = Join-Path $directory "release.p12"
$password = Join-Path $directory "release.dpapi"
if ($CreateKey) {
  if ((Test-Path -LiteralPath $keystore) -or (Test-Path -LiteralPath $password)) {
    throw "Signing material already exists. Run without -CreateKey."
  }
  New-Item -Path $directory -ItemType Directory -Force | Out-Null
  $bytes = New-Object byte[] 32
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
  $secure = ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
  ConvertFrom-SecureString $secure | Set-Content -LiteralPath $password -Encoding utf8
}
$secure = Get-Content -LiteralPath $password -Encoding utf8 | ConvertTo-SecureString
$credential = [PSCredential]::new("lacquer-fan", $secure)
try {
  $env:LACQUER_KEY_PASSWORD = $credential.GetNetworkCredential().Password
  $env:LACQUER_KEYSTORE = $keystore
  if ($CreateKey) {
    keytool -genkeypair -keystore $keystore -storetype PKCS12 -storepass:env LACQUER_KEY_PASSWORD `
      -alias lacquer-fan -dname "CN=Lacquer Fan" -keyalg RSA -keysize 3072 -validity 10000 -noprompt
    if ($LASTEXITCODE -ne 0) { throw "Key generation failed" }
  }
  node (Join-Path $PSScriptRoot "apk.mjs") --release
  if ($LASTEXITCODE -ne 0) { throw "Android release build failed" }
} finally {
  Remove-Item Env:LACQUER_KEY_PASSWORD, Env:LACQUER_KEYSTORE -ErrorAction SilentlyContinue
}
