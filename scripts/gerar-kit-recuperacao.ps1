param(
    [string]$PastaSaida = 'L:\Meu Drive\Rotina Diaria\Backups do Banco\_KIT-RECUPERACAO',
    [int]$Manter = 3,
    [switch]$Forcar,
    [switch]$SemPendrive
)

# Gera o kit de recuperacao do sistema Nexcafe.
# - Compacta o codigo (sem banco, sem chaves, sem node_modules)
# - So refaz se algum arquivo do sistema for mais novo que o kit existente
# - Mantem as ultimas versoes no Drive
# - Copia para todo pendrive conectado, em \Nexcafe-Kit

$ErrorActionPreference = 'Stop'
$origem = 'D:\Sistema Nexcafe\LanHouseManager'
$log = 'D:\Sistema Nexcafe\_kit-recuperacao.log'
$dirsExcluidos = @('node_modules', '__pycache__', 'data', '_arquivos-nao-imprimiveis', '.git', '_backup-startup', 'Pendrive-Preparado')
$arqsExcluidos = @('*.zip', '*.log', '*.tmp', '*.bak', 'cofre.chave', 'config.json', 'install-config.json')

function Registrar($texto) {
    $linha = "{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $texto
    Write-Host $linha
    try { Add-Content -Path $log -Value $linha -Encoding utf8 } catch { }
}

if (-not (Test-Path $origem)) { Registrar "ERRO: origem nao encontrada: $origem"; exit 1 }

if (-not (Test-Path $PastaSaida)) { New-Item -ItemType Directory -Path $PastaSaida -Force | Out-Null }

$hoje = Get-Date -Format 'yyyy-MM-dd'
$zipNome = "sistema-nexcafe-$hoje.zip"
$zipFinal = Join-Path $PastaSaida $zipNome

# 1) Prepara a copia de trabalho
$stage = Join-Path $env:TEMP ("nexcafe-kit-" + [guid]::NewGuid().ToString('N'))
$alvo = Join-Path $stage 'LanHouseManager'
New-Item -ItemType Directory -Path $alvo -Force | Out-Null

$robArgs = @($origem, $alvo, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/NP')
if ($dirsExcluidos.Count) { $robArgs += '/XD'; $robArgs += $dirsExcluidos }
if ($arqsExcluidos.Count) { $robArgs += '/XF'; $robArgs += $arqsExcluidos }
robocopy @robArgs | Out-Null

# 2) O sistema mudou desde o ultimo kit?
$maisNovo = (Get-ChildItem $alvo -Recurse -File -Force -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1).LastWriteTime
$ultimoZip = Get-ChildItem $PastaSaida -Filter 'sistema-nexcafe-*.zip' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1

if (-not $Forcar -and $ultimoZip -and $maisNovo -and $ultimoZip.LastWriteTime -ge $maisNovo) {
    Registrar "Sem mudanca no sistema desde $($ultimoZip.Name). Nada a fazer."
    Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
    exit 0
}

# 3) Gera o zip
$tempZip = Join-Path $stage 'kit.zip'
try {
    Compress-Archive -Path $alvo -DestinationPath $tempZip -CompressionLevel Optimal
    $mb = [math]::Round((Get-Item $tempZip).Length / 1MB, 1)
    if (Test-Path $zipFinal) { Remove-Item $zipFinal -Force }
    Copy-Item $tempZip $zipFinal -Force
    Registrar "Kit gerado: $zipNome ($mb MB)"
} catch {
    Registrar "ERRO ao gerar o kit: $($_.Exception.Message)"
    Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
    exit 1
}
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue

# 4) Rotacao: mantem as ultimas versoes
$zips = Get-ChildItem $PastaSaida -Filter 'sistema-nexcafe-*.zip' -File | Sort-Object LastWriteTime -Descending
if ($zips.Count -gt $Manter) {
    foreach ($velho in $zips[$Manter..($zips.Count - 1)]) {
        Remove-Item $velho.FullName -Force -ErrorAction SilentlyContinue
        Registrar "Versao antiga removida: $($velho.Name)"
    }
}

# 5) Copia para pendrive, se houver
if (-not $SemPendrive) {
    $volumes = Get-Volume -ErrorAction SilentlyContinue | Where-Object { $_.DriveType -eq 'Removable' -and $_.DriveLetter }
    if (-not $volumes) {
        Registrar "Nenhum pendrive conectado."
    } else {
        foreach ($v in $volumes) {
            $destino = "$($v.DriveLetter):\Nexcafe-Kit"
            try {
                New-Item -ItemType Directory -Path $destino -Force | Out-Null
                Copy-Item $zipFinal (Join-Path $destino $zipNome) -Force
                $leia = Join-Path $PastaSaida 'LEIA-ME-RECUPERAR.txt'
                if (Test-Path $leia) { Copy-Item $leia (Join-Path $destino 'LEIA-ME-RECUPERAR.txt') -Force }
                Get-ChildItem $destino -Filter 'sistema-nexcafe-*.zip' | Sort-Object LastWriteTime -Descending | Select-Object -Skip 2 | ForEach-Object { Remove-Item $_.FullName -Force -ErrorAction SilentlyContinue }
                Registrar "Copiado para o pendrive $($v.DriveLetter): ($($v.FileSystemLabel))"
            } catch {
                Registrar "Falha ao copiar para $($v.DriveLetter): - $($_.Exception.Message)"
            }
        }
    }
}

Registrar "Concluido."
