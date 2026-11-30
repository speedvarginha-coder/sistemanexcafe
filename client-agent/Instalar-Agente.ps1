$ErrorActionPreference = "Stop"
$agentScript = Join-Path $PSScriptRoot "LanHouseAgent.ps1"
if (-not (Test-Path $agentScript)) { throw "LanHouseAgent.ps1 nao encontrado no pacote." }
$configPath = Join-Path $PSScriptRoot "install-config.json"
if (-not (Test-Path $configPath)) { throw "Configuracao do pendrive nao encontrada: install-config.json" }
$installConfig = Get-Content -Raw -Encoding UTF8 -LiteralPath $configPath | ConvertFrom-Json
$serverUrl = "$($installConfig.serverUrl)".TrimEnd("/")
if ($serverUrl -notmatch '^https?://[^/]+$') { throw "Endereco do servidor invalido no pendrive." }
try {
    $response = Invoke-RestMethod -Method Get -Uri "$serverUrl/api/bootstrap" -TimeoutSec 5
    if (-not $response.ok) { throw "Resposta inesperada do servidor." }
} catch {
    throw "Nao foi possivel conectar ao servidor $serverUrl. Verifique a rede e o firewall do servidor. Detalhe: $($_.Exception.Message)"
}
Write-Host "Servidor conectado: $serverUrl"
$number = (Read-Host "Numero da estacao conforme o painel (1 a 999; Enter usa o nome do computador)").Trim()
$machineArguments = ""
$keyArguments = ""
if ($number) {
    if ($number -notmatch '^[1-9][0-9]{0,2}$') { throw "Numero da estacao invalido. Use apenas digitos de 1 a 999, sem zero inicial." }
    $machineName = "M$([char]0x00E1)quina $number"
    # Chave de instalacao (pode ter sido trocada depois que o pacote foi gerado): confirma com o servidor.
    $keyAnswer = (Read-Host "Chave de instalacao do painel (Enter usa a do pacote)").Trim()
    $installKey = if ($keyAnswer) { $keyAnswer } else { "$($installConfig.installKey)".Trim() }
    if ($installKey) { $keyArguments = "-InstallKey '$($installKey.Replace("'", "''"))'" }
    # O servidor e a fonte da verdade do ID da estacao (o pacote pode estar velho).
    $stationInfo = $null
    try { $stationInfo = Invoke-RestMethod -Method Get -Uri "$serverUrl/api/agent/station-info?key=$([Uri]::EscapeDataString($installKey))&number=$number" -TimeoutSec 8 } catch {
        if ($_.Exception.Message -match 'Chave de instalacao invalida|401') { throw "A chave de instalacao nao confere com a do painel. Copie a chave atual no painel (Instalar estacao) e rode de novo." }
    }
    $existingId = $null
    if ($installConfig.stationIds) { $existingId = $installConfig.stationIds.PSObject.Properties[$number] }
    if ($stationInfo -and $stationInfo.machineId) {
        $machineId = "$($stationInfo.machineId)"
        if ($stationInfo.linked) { Write-Host "Atencao: $machineName ja esta vinculada a outra instalacao; o painel precisa liberar (Mais acoes > Vincular agente)." }
    } elseif ($existingId) {
        $machineId = "$($existingId.Value)"
    } else {
        # O pacote pode ter sido gerado antes da estacao existir no painel (ou sem a lista de IDs).
        # Criar "maquina-$number" aqui abre um cadastro fantasma e a estacao fica fora do painel:
        # melhor pedir o ID que o painel mostra (Mais acoes > Vincular agente).
        Write-Host ""
        Write-Host "O numero $number nao esta na lista de IDs deste pacote."
        Write-Host "No painel, abra Mais acoes > Vincular agente na estacao $number e copie o ID exibido"
        Write-Host "(ex.: maquina-11 ou o nome interno da estacao). Enter usa maquina-$number."
        $typed = (Read-Host "ID da estacao no painel").Trim()
        $machineId = if ($typed) { $typed } else { "maquina-$number" }
        Write-Host "Atencao: se este ID nao for o do painel, a estacao aparece como um cadastro novo."
    }
    if ($machineId -notmatch '^[a-z0-9][a-z0-9_-]{1,31}$') { throw "ID da estacao invalido (use letras minusculas, numeros, - ou _)." }
    Write-Host "Estacao $number vinculada ao cadastro $machineId"
    $machineArguments = "-MachineId '$machineId' -MachineName '$machineName'"
}
. (Join-Path $PSScriptRoot "Executar-Elevado.ps1")
exit (Invoke-AgentElevated -AgentScript $agentScript -AgentArguments "-Action Install $machineArguments $keyArguments" -ErrorFile (Join-Path $PSScriptRoot "erro-instalacao.txt"))
