param(
    [ValidateSet("List", "Print", "Barcode", "Info", "Inbox", "PageImage", "Preview")]
    [string]$Action = "List",
    [string]$Path,
    # Pasta consultada pelo Action Inbox (arquivos recebidos do WhatsApp/pendrive).
    [string]$Folder,
    [string]$Printer,
    [switch]$Color,
    [ValidateSet("Draft", "Standard", "High")]
    [string]$Quality = "High",
    # Paginas a imprimir, 1-based, separadas por virgula (ex.: "1,3"). Vazio = todas.
    [string]$Pages,
    # Pagina (1-based) a renderizar em JPEG para pre-visualizacao (Action PageImage).
    [int]$Page = 1,
    # Margem em centesimos de polegada (25 = 6,3 mm). Papel especial/foto usa 0.
    [int]$Margin = 25,
    # Senha do cliente para PDF protegido (fatura de operadora: costuma ser CPF ou telefone).
    [string]$Password,
    # Copias do documento inteiro (impressora de boleto em duplicata, trabalho escolar etc.).
    [int]$Copies = 1,
    # Frente e verso (duplex): o atendente decide na hora, arquivo por arquivo.
    [switch]$Duplex
)

# Impressao feita pelo computador do caixa: as estacoes so enxergam a "Impressao Nexcafe"
# e enviam o PDF ao servidor, que imprime aqui na impressora escolhida no painel.
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Drawing

function Wait-WinRtOperation {
    param([object]$Operation, [type]$ResultType)
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $methods = [System.WindowsRuntimeSystemExtensions].GetMethods()
    if ($ResultType) {
        $method = $methods | Where-Object {
            $_.Name -eq "AsTask" -and $_.IsGenericMethodDefinition -and
            $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like "IAsyncOperation*"
        } | Select-Object -First 1
        $task = $method.MakeGenericMethod($ResultType).Invoke($null, @($Operation))
    } else {
        $method = $methods | Where-Object {
            $_.Name -eq "AsTask" -and -not $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1
        } | Select-Object -First 1
        $task = $method.Invoke($null, @($Operation))
    }
    $task.Wait()
    if ($ResultType) { return $task.Result }
}

function Open-PdfDocument {
    param([string]$Path)
    $fileType = [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]
    $pdfType = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType=WindowsRuntime]
    $file = Wait-WinRtOperation -Operation ($fileType::GetFileFromPathAsync($Path)) -ResultType $fileType
    return Wait-WinRtOperation -Operation ($pdfType::LoadFromFileAsync($file)) -ResultType $pdfType
}

function Get-PdfPageImage {
    param([object]$Document, [int]$Index, [double]$Scale = 1.0)
    $page = $Document.GetPage($Index)
    $stream = $null
    $netStream = $null
    $bitmap = $null
    try {
        $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
        $options = New-Object Windows.Data.Pdf.PdfPageRenderOptions
        $options.DestinationWidth = [uint32][Math]::Ceiling($page.Size.Width * $Scale)
        $options.DestinationHeight = [uint32][Math]::Ceiling($page.Size.Height * $Scale)
        Wait-WinRtOperation -Operation ($page.RenderToStreamAsync($stream, $options)) | Out-Null
        $stream.Seek(0)
        $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStream($stream)
        $bitmap = New-Object System.Drawing.Bitmap($netStream)
        return New-Object System.Drawing.Bitmap($bitmap)
    } finally {
        if ($bitmap) { $bitmap.Dispose() }
        if ($netStream) { $netStream.Dispose() }
        if ($stream) { $stream.Dispose() }
        $page.Dispose()
    }
}

# Documento sem cor mandado como colorido (ex.: contracheque em escala de cinza) e cobrado como P&B.
# Reduz a pagina e procura pixels com saturacao; exige alguns pixels para ignorar ruido de digitalizacao.
function Test-BitmapHasColor {
    param([System.Drawing.Bitmap]$Bitmap)
    $width = [Math]::Min(240, $Bitmap.Width)
    $height = [Math]::Max(1, [int]($Bitmap.Height * $width / $Bitmap.Width))
    $small = New-Object System.Drawing.Bitmap($Bitmap, $width, $height)
    try {
        $found = 0
        for ($y = 0; $y -lt $height; $y++) {
            for ($x = 0; $x -lt $width; $x++) {
                $p = $small.GetPixel($x, $y)
                $max = [Math]::Max($p.R, [Math]::Max($p.G, $p.B))
                $min = [Math]::Min($p.R, [Math]::Min($p.G, $p.B))
                if ($max - $min -gt 40) { $found++; if ($found -ge 4) { return $true } }
            }
        }
        return $false
    } finally { $small.Dispose() }
}

# Tamanho da 1a folha em mm (Size do Windows.Data.Pdf vem em DIP, 1/96 de polegada).
# O servidor usa para separar folha de documento (A4, oficio) de logo, arte e foto.
function Set-FirstPageSizeMm {
    param($Info, [object]$Document)
    try {
        $size = $Document.GetPage(0).Size
        $Info.widthMm = [Math]::Round($size.Width * 25.4 / 96, 1)
        $Info.heightMm = [Math]::Round($size.Height * 25.4 / 96, 1)
    } catch { }
}

# Dados de um arquivo recebido, sem renderizar: paginas, se e PDF de verdade e se tem senha.
# Arquivo baixado da internet com nome .pdf mas conteudo HTML (boleto que exige login) e recusado aqui.
function Get-PdfInfo {
    param([string]$Path)
    $file = Get-Item -LiteralPath $Path
    $ext = $file.Extension.ToLowerInvariant()
    $info = [ordered]@{ pages = 1; kind = "image"; valid = $true; problem = $null; encrypted = $false; widthMm = $null; heightMm = $null }
    if ($ext -ne ".pdf") { return [pscustomobject]$info }

    $info.kind = "pdf"
    $stream = [System.IO.File]::OpenRead($file.FullName)
    try {
        $head = New-Object byte[] 5
        $read = $stream.Read($head, 0, 5)
    } finally { $stream.Close() }
    $assinatura = if ($read -ge 4) { [System.Text.Encoding]::ASCII.GetString($head, 0, 4) } else { "" }
    if ($assinatura -ne "%PDF") {
        $info.valid = $false; $info.pages = 0
        $info.problem = "O arquivo nao e um PDF de verdade. Parece uma pagina da internet baixada com nome .pdf."
        return [pscustomobject]$info
    }
    try {
        $document = Open-PdfDocument -Path $file.FullName
        $info.pages = [int]$document.PageCount
        if ($info.pages -lt 1) { throw "O documento nao contem paginas." }
        Set-FirstPageSizeMm -Info $info -Document $document
    } catch {
        # O leitor do Windows nao abriu: ou o PDF tem senha, ou tem defeito que o pypdf conserta.
        $repaired = Get-CachedPdfPath -File $file -Suffix ".reparado"
        $tool = if (Test-Path -LiteralPath $repaired) { [pscustomobject]@{ ok = $true } } else { Invoke-PdfTool -Command "repair" -Path $file.FullName -Out $repaired -Password "" }
        if ($tool.ok) {
            try {
                $document = Open-PdfDocument -Path $repaired
                $info.pages = [int]$document.PageCount
                if ($info.pages -lt 1) { throw "vazio" }
                Set-FirstPageSizeMm -Info $info -Document $document
            } catch {
                $info.valid = $false; $info.pages = 0; $info.problem = "O PDF esta corrompido e nao abre nem depois de consertado."
            }
        } else {
            $info.valid = $false; $info.pages = 0
            $info.encrypted = [bool]$tool.encrypted
            $info.problem = if ($info.encrypted) { "Protegido por senha. Clique no botao de impressao e informe a senha do cliente (fatura de operadora costuma ser CPF ou telefone)." } else { "O PDF esta corrompido e nao abre." }
        }
    }
    return [pscustomobject]$info
}

# Copias consertadas/desbloqueadas ficam em cache local: nunca na pasta que sincroniza com o Drive.
function Get-PdfToolDir {
    return (Join-Path $env:LOCALAPPDATA "Nexcafe\inbox-reparados")
}

function Get-CachedPdfPath {
    param([System.IO.FileInfo]$File, [string]$Suffix)
    return (Join-Path (Get-PdfToolDir) ("$([System.IO.Path]::GetFileNameWithoutExtension($File.Name)).$($File.Length).$($File.LastWriteTimeUtc.Ticks)$Suffix.pdf"))
}

# Roda o server/pdf-tools.py e devolve o JSON de resposta (nunca lanca excecao).
function Invoke-PdfTool {
    param([string]$Command, [string]$Path, [string]$Out, [string]$Password)
    $script = Join-Path $PSScriptRoot "pdf-tools.py"
    $exe = if (Get-Command python -ErrorAction SilentlyContinue) { "python" } else { "C:\Python314\python.exe" }
    New-Item -ItemType Directory -Force -Path (Get-PdfToolDir) | Out-Null
    $arguments = @($script, $Command, $Path, $Out)
    if ($Password) { $arguments += $Password }
    $raw = & $exe @arguments 2>$null
    $line = @($raw | Where-Object { $_ })[-1]
    try { return ($line | ConvertFrom-Json) } catch { return [pscustomobject]@{ ok = $false; encrypted = $false; error = "Resposta invalida do leitor de PDF." } }
}

# Caminho do PDF pronto para imprimir: o original, ou a copia consertada/desbloqueada em cache.
function Ensure-PrintablePdf {
    param([string]$Path, [string]$Password)
    try { $null = Open-PdfDocument -Path $Path; return $Path } catch { }
    $file = Get-Item -LiteralPath $Path
    if ($Password) {
        $md5 = [System.Security.Cryptography.MD5]::Create()
        $hash = [System.BitConverter]::ToString($md5.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($Password))).Replace("-", "").Substring(0, 8).ToLowerInvariant()
        $unlocked = Get-CachedPdfPath -File $file -Suffix ".$hash.aberto"
        if (-not (Test-Path -LiteralPath $unlocked)) {
            $tool = Invoke-PdfTool -Command "unlock" -Path $file.FullName -Out $unlocked -Password $Password
            if (-not $tool.ok) { throw $tool.error }
        }
        return $unlocked
    }
    $repaired = Get-CachedPdfPath -File $file -Suffix ".reparado"
    if (Test-Path -LiteralPath $repaired) { return $repaired }
    $tool = Invoke-PdfTool -Command "repair" -Path $file.FullName -Out $repaired -Password ""
    if ($tool.ok -and (Test-Path -LiteralPath $repaired)) { return $repaired }
    throw "Este PDF precisa de senha (ou esta corrompido). Peca a senha ao cliente e mande imprimir de novo."
}

# Arquivo Office do cliente (Word/Excel/PowerPoint): vira PDF uma unica vez e o resultado
# fica em cache local. Da fila de impressao para frente e tratado como PDF qualquer.
$OFFICE_EXTS = @(".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx")
$OFFICE_RETRY_TICKS = [TimeSpan]::FromMinutes(5).Ticks

function Get-OfficePdfPath {
    param([System.IO.FileInfo]$File)
    $outDir = Join-Path $env:LOCALAPPDATA "Nexcafe\inbox-convertidos"
    return (Join-Path $outDir ("$([System.IO.Path]::GetFileNameWithoutExtension($File.Name)).$($File.Length).$($File.LastWriteTimeUtc.Ticks).pdf"))
}

$script:WordApp = $null
$script:KeepWord = $false
function Close-WordApp {
    if (-not $script:WordApp) { return }
    try { $script:WordApp.Quit() } catch { }
    [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($script:WordApp)
    $script:WordApp = $null
}

# Converte com macros desativadas (AutomationSecurity = 3, ForceDisable) e em modo somente leitura.
# Documento malicioso nao executa nada; o original nunca e tocado.
function Convert-OfficeToPdf {
    param([string]$Path, [string]$Out)
    $ext = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
    $tmp = "$Out.$PID.pdf"
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Out) | Out-Null
    if (".doc", ".docx" -contains $ext) {
        # Na leitura da pasta (Inbox) o Word fica aberto entre um arquivo e outro: abrir custa ~3 s cada vez.
        if (-not $script:WordApp) {
            $script:WordApp = New-Object -ComObject Word.Application
            $script:WordApp.AutomationSecurity = 3
            $script:WordApp.Visible = $false
            $script:WordApp.DisplayAlerts = 0
        }
        try {
            $doc = $script:WordApp.Documents.Open($Path, $false, $true)
            try { $doc.ExportAsFixedFormat($tmp, 17) } finally { $doc.Close($false) }
        } finally { if (-not $script:KeepWord) { Close-WordApp } }
    } elseif (".xls", ".xlsx" -contains $ext) {
        $app = New-Object -ComObject Excel.Application
        try {
            $app.AutomationSecurity = 3
            $app.Visible = $false
            $app.DisplayAlerts = $false
            $book = $app.Workbooks.Open($Path, 0, $true)
            try { $book.ExportAsFixedFormat(0, $tmp) } finally { $book.Close($false) }
        } finally { $app.Quit(); [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($app) }
    } elseif (".ppt", ".pptx" -contains $ext) {
        $app = New-Object -ComObject PowerPoint.Application
        try {
            $app.AutomationSecurity = 3
            $pres = $app.Presentations.Open($Path, $true, $false, $false)
            try { $pres.SaveAs($tmp, 32) } finally { $pres.Close() }
        } finally { $app.Quit(); [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($app) }
    } else {
        throw "Tipo de arquivo Office nao suportado: $ext"
    }
    if (-not (Test-Path -LiteralPath $tmp)) { throw "A conversao nao gerou o PDF (arquivo corrompido ou protegido por senha?)." }
    Move-Item -LiteralPath $tmp -Destination $Out -Force
    return $Out
}

# Garante que o PDF convertido existe (converte na primeira vez) e devolve o caminho dele.
function Ensure-OfficePdf {
    param([string]$Path)
    $file = Get-Item -LiteralPath $Path
    $out = Get-OfficePdfPath -File $file
    if (-not (Test-Path -LiteralPath $out)) { Convert-OfficeToPdf -Path $file.FullName -Out $out | Out-Null }
    return $out
}

# Dados de um arquivo Office: paginas do PDF convertido ou o motivo da falha.
function Get-OfficeInfo {
    param([string]$Path)
    try {
        $pdf = Ensure-OfficePdf -Path $Path
        $info = Get-PdfInfo -Path $pdf
        $info.kind = "office"
        return $info
    } catch {
        return [pscustomobject]@{ pages = 0; kind = "office"; valid = $false; problem = "Falha ao converter para PDF: $($_.Exception.Message)" }
    }
}

# Lista os arquivos imprimiveis de uma pasta (sem subpastas), com paginas e validade.
# A contagem de paginas fica em cache por arquivo (nome, tamanho e data): so o arquivo novo e aberto.
function Get-InboxInfo {
    param([string]$Folder)
    if (-not (Test-Path -LiteralPath $Folder)) { throw "Pasta de recebimento nao encontrada: $Folder" }
    $allowed = @(".pdf", ".jpg", ".jpeg", ".png", ".webp") + $OFFICE_EXTS
    $cacheDir = Join-Path $env:LOCALAPPDATA "Nexcafe"
    $cacheFile = Join-Path $cacheDir "print-inbox-cache.json"
    $cache = @{}
    if (Test-Path -LiteralPath $cacheFile) {
        try {
            $saved = Get-Content -LiteralPath $cacheFile -Raw -Encoding UTF8 | ConvertFrom-Json
            foreach ($prop in $saved.PSObject.Properties) { $cache[$prop.Name] = $prop.Value }
        } catch { $cache = @{} }
    }
    # Chave sem a pasta: o mesmo arquivo movido de pasta (ou a pasta de recebimento trocada)
    # reaproveita a contagem de paginas em vez de abrir tudo de novo (33 arquivos = ~30 s).
    $cacheByFile = @{}
    foreach ($k in $cache.Keys) {
        $parts = $k -split '\|'
        if ($parts.Count -ge 3) {
            $fileKey = "$([System.IO.Path]::GetFileName($parts[0]))|$($parts[1])|$($parts[2])"
            if (-not $cacheByFile.ContainsKey($fileKey)) { $cacheByFile[$fileKey] = $cache[$k] }
        }
    }
    $list = New-Object System.Collections.Generic.List[object]
    $used = @{}
    foreach ($f in Get-ChildItem -LiteralPath $Folder -File -ErrorAction SilentlyContinue) {
        $ext = $f.Extension.ToLowerInvariant()
        if ($allowed -notcontains $ext) { continue }
        $key = "$($f.FullName)|$($f.Length)|$($f.LastWriteTimeUtc.Ticks)"
        $used[$key] = $true
        $cached = $cache[$key]
        if (-not $cached) { $cached = $cacheByFile["$($f.Name)|$($f.Length)|$($f.LastWriteTimeUtc.Ticks)"] }
        # Falha de conversao Office fica guardada por 5 min: antes ela voltava a abrir o Word a cada leitura
        # (a impressao automatica le a pasta a cada 3 s) enquanto o .doc com senha ou corrompido estivesse na pasta.
        $retry = $cached -and $cached.kind -eq "office" -and -not $cached.valid -and
            ([DateTime]::UtcNow.Ticks - [long]$cached.failedAt) -ge $OFFICE_RETRY_TICKS
        if ($cached -and -not $retry) {
            $info = $cached
            $cache[$key] = $info
        } else {
            try { $info = if ($OFFICE_EXTS -contains $ext) { Get-OfficeInfo -Path $f.FullName } else { Get-PdfInfo -Path $f.FullName } } catch {
                $info = [pscustomobject]@{ pages = 0; kind = $ext.TrimStart('.'); valid = $false; problem = $_.Exception.Message }
            }
            if ($info.kind -eq "office" -and -not $info.valid) { $info | Add-Member -NotePropertyName failedAt -NotePropertyValue ([DateTime]::UtcNow.Ticks) -Force }
            $cache[$key] = $info
        }
        $list.Add([pscustomobject]@{
            name       = $f.Name
            bytes      = [long]$f.Length
            modifiedAt = $f.LastWriteTimeUtc.ToString("o")
            ext        = $ext.TrimStart('.')
            kind       = $info.kind
            pages      = $info.pages
            valid      = $info.valid
            encrypted  = [bool]$info.encrypted
            problem    = $info.problem
            widthMm    = $info.widthMm
            heightMm   = $info.heightMm
        })
    }
    # Guarda so as entradas dos arquivos que ainda estao na pasta.
    $fresh = @{}
    foreach ($k in $used.Keys) { if ($cache.ContainsKey($k)) { $fresh[$k] = $cache[$k] } }
    try {
        New-Item -ItemType Directory -Force -Path $cacheDir | Out-Null
        ($fresh | ConvertTo-Json -Depth 4 -Compress) | Set-Content -LiteralPath $cacheFile -Encoding UTF8
    } catch { }
    return ,$list.ToArray()
}

# Codigo de barras de boleto (ITF): faixa com muitas barras verticais, identica linha a linha por varios mm.
# Texto, tabelas, linhas tracejadas e QR Code nao repetem a mesma linha com tantas transicoes.
$BarcodeSource = @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class NexBarcode {
    public static bool Has(Bitmap src, int minTransitions, int minRows) {
        int w = src.Width, h = src.Height;
        var data = src.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        byte[] buf = new byte[data.Stride * h];
        Marshal.Copy(data.Scan0, buf, 0, buf.Length);
        int stride = data.Stride; src.UnlockBits(data);
        bool[] prev = null; int run = 0;
        for (int y = 0; y < h; y++) {
            bool[] row = new bool[w]; int trans = 0;
            for (int x = 0; x < w; x++) {
                int i = y * stride + x * 4;
                row[x] = (buf[i] + buf[i + 1] + buf[i + 2]) < 384;
                if (x > 0 && row[x] != row[x - 1]) trans++;
            }
            if (trans < minTransitions) { run = 0; prev = null; continue; }
            if (prev != null) {
                int diff = 0;
                for (int x = 0; x < w; x++) if (row[x] != prev[x]) diff++;
                run = diff <= Math.Max(4, trans / 5) ? run + 1 : 1;
            } else run = 1;
            if (run >= minRows) return true;
            prev = row;
        }
        return false;
    }
}
"@

# Paginas (1-based) que tem codigo de barras. Renderiza a 144 DPI: barra fina do boleto fica com ~2 px.
function Get-BarcodePages {
    param([string]$Path)
    # Compila so quando usado, para nao atrasar a impressao normal do servidor.
    Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition $BarcodeSource
    $document = Open-PdfDocument -Path $Path
    $found = @()
    for ($i = 0; $i -lt [int]$document.PageCount; $i++) {
        $bitmap = Get-PdfPageImage -Document $document -Index $i -Scale 2.0
        try { if ([NexBarcode]::Has($bitmap, 80, 25)) { $found += ($i + 1) } } finally { $bitmap.Dispose() }
    }
    return ,$found
}

# P&B vai em tons de cinza (8 bits): 1/4 dos dados de uma imagem colorida. Em 26/11 um contrato de 4 pag
# levou 75 s na HP porque cada folha ia como imagem colorida de ~60 MB.
$GraySource = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class NexGray {
    public static Bitmap ToGray8(Bitmap src) {
        Rectangle rect = new Rectangle(0, 0, src.Width, src.Height);
        Bitmap dst = new Bitmap(src.Width, src.Height, PixelFormat.Format8bppIndexed);
        dst.SetResolution(src.HorizontalResolution, src.VerticalResolution);
        ColorPalette pal = dst.Palette;
        for (int i = 0; i < 256; i++) pal.Entries[i] = Color.FromArgb(i, i, i);
        dst.Palette = pal;
        BitmapData s = src.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        BitmapData d = dst.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format8bppIndexed);
        try {
            byte[] sb = new byte[s.Stride];
            byte[] db = new byte[d.Stride];
            for (int y = 0; y < src.Height; y++) {
                Marshal.Copy(IntPtr.Add(s.Scan0, y * s.Stride), sb, 0, s.Stride);
                for (int x = 0; x < src.Width; x++) {
                    int o = x * 4;
                    int a = sb[o + 3];
                    int lum = (sb[o + 2] * 299 + sb[o + 1] * 587 + sb[o] * 114) / 1000;
                    db[x] = (byte)((lum * a + 255 * (255 - a)) / 255);
                }
                Marshal.Copy(db, 0, IntPtr.Add(d.Scan0, y * d.Stride), d.Stride);
            }
        } finally { src.UnlockBits(s); dst.UnlockBits(d); }
        return dst;
    }
}
"@

function Send-PdfToPrinter {
    param([string]$Path, [string]$Printer, [bool]$Color, [string]$Quality = "High", [int[]]$Only, [int]$Margin = 25, [int]$Copies = 1, [bool]$Duplex = $false)
    $queue = Get-Printer -Name $Printer -ErrorAction Stop
    # Estado real (Get-Printer sozinho mostra "Normal" em Epson parada: 27/11). WorkOffline = USB/cabo/rede fora.
    $queueStatus = [string](Get-CimInstance Win32_Printer -Filter "Name='$($Printer.Replace("'", "''"))'" -ErrorAction SilentlyContinue).PrinterStatus
    if (-not $queueStatus) { $queueStatus = [string]$queue.PrinterStatus }
    # NoToner nao bloqueia: a HP 432 informa "Sem toner" com toner baixo e continua imprimindo.
    if ($queueStatus -match 'Offline|Error|PaperOut|NotAvailable|UserIntervention|DoorOpen|Erro|Indisponivel') {
        throw "Impressora $Printer indisponivel: $queueStatus. Confira o cabo USB, o papel e se a impressora esta ligada (tela/indicador aceso)."
    }
    $document = Open-PdfDocument -Path $Path
    $total = [int]$document.PageCount
    if ($total -lt 1) { throw "O documento nao contem paginas." }
    # Indices 0-based das paginas a imprimir, na ordem do documento.
    $indexes = if ($Only) { @($Only | Where-Object { $_ -ge 1 -and $_ -le $total } | Sort-Object -Unique | ForEach-Object { $_ - 1 }) } else { @(0..($total - 1)) }
    if (-not $indexes.Count) { throw "Nenhuma das paginas pedidas existe no documento ($total pag)." }
    # Copias: a lista de paginas repete, entao a contagem (e o cobrado) ja sai multiplicada.
    if ($Copies -gt 1) { $base = $indexes; $indexes = @(); for ($c = 0; $c -lt $Copies; $c++) { $indexes += $base } }
    $pages = $indexes.Count
    $settings = New-Object System.Drawing.Printing.PrinterSettings
    $settings.PrinterName = $Printer
    if (-not $settings.IsValid) { throw "Impressora indisponivel no caixa: $Printer" }

    # Tamanho do papel igual ao da pagina do PDF. Sem isso, uma arte fora do A4 "vaza" para a segunda folha
    # (cabecalho Kiwify em A4 com a arte embutida): o PrintDocument em A4 desenha a arte inteira escalada e
    # sobra uma tira no papel seguinte. Folha comum (A4, oficio, carta) segue no tamanho da bandeja.
    try {
        $firstPage = $document.GetPage($indexes[0])
        try { $pw = $firstPage.Size.Width; $ph = $firstPage.Size.Height } finally { $firstPage.Dispose() }
        $cs = $settings.DefaultPageSettings
        $curW = $cs.PaperSize.Width; $curH = $cs.PaperSize.Height
        if ($cs.Landscape) { $t = $curW; $curW = $curH; $curH = $t }
        $diff = [Math]::Abs($pw - $curW) + [Math]::Abs($ph - $curH)
        # Diferenca grande (mais de 5% da maior dimensao) = pagina em outro formato: cria o papel sob medida.
        if ($diff -gt [Math]::Max($curW, $curH) * 0.05) {
            $custom = New-Object System.Drawing.Printing.PaperSize("Nexcafe$([int]$pw)x$([int]$ph)", [int][Math]::Ceiling($pw), [int][Math]::Ceiling($ph))
            $cs.PaperSize = $custom
        }
    } catch { }

    $isLandscapeDoc = $false
    try {
        $firstP = $document.GetPage($indexes[0])
        $isLandscapeDoc = ($firstP.Size.Width -gt $firstP.Size.Height)
        $firstP.Dispose()
    } catch { }

    # Frente e verso inteligente:
    # - Em pé (Portrait): Duplex.Vertical (vira na borda longa, estilo livro tradicional).
    # - Deitado (Landscape): Duplex.Horizontal (vira na borda curta, evitando que o verso saia de cabeça para baixo).
    if ($Duplex -and $settings.CanDuplex) {
        $settings.Duplex = if ($isLandscapeDoc) { [System.Drawing.Printing.Duplex]::Horizontal } else { [System.Drawing.Printing.Duplex]::Vertical }
    }

    # Solicita resolucao High ou especificada ao driver da impressora
    if ($Quality -eq "High" -or $Color) {
        foreach ($res in $settings.PrinterResolutions) {
            if ($res.Kind -eq [System.Drawing.Printing.PrinterResolutionKind]::High) {
                $settings.DefaultPageSettings.PrinterResolution = $res
                break
            }
        }
    } elseif ($Quality -eq "Draft") {
        foreach ($res in $settings.PrinterResolutions) {
            if ($res.Kind -eq [System.Drawing.Printing.PrinterResolutionKind]::Draft) {
                $settings.DefaultPageSettings.PrinterResolution = $res
                break
            }
        }
    }

    if (-not $Color -and -not ("NexGray" -as [type])) { Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition $GraySource }
    $print = New-Object System.Drawing.Printing.PrintDocument
    try {
        $print.PrinterSettings = $settings
        $print.PrintController = New-Object System.Drawing.Printing.StandardPrintController
        $print.DocumentName = "Nexcafe:$([guid]::NewGuid().ToString('N'))"
        $print.DefaultPageSettings.Color = $Color
        $print.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins($Margin, $Margin, $Margin, $Margin)
        $script:PdfIndex = 0
        $script:HasColor = $false
        $print.add_QueryPageSettings({ param($sender, $eventArgs)
            $page = $document.GetPage($indexes[$script:PdfIndex])
            $pageIsLandscape = $false
            try {
                $pageIsLandscape = ($page.Size.Width -gt $page.Size.Height)
                $eventArgs.PageSettings.Landscape = $pageIsLandscape
            } finally { $page.Dispose() }
            if ($Duplex -and $settings.CanDuplex) {
                try {
                    $eventArgs.PageSettings.PrinterSettings.Duplex = if ($pageIsLandscape) { [System.Drawing.Printing.Duplex]::Horizontal } else { [System.Drawing.Printing.Duplex]::Vertical }
                } catch { }
            }
            $eventArgs.PageSettings.Color = $Color
            if ($Quality -eq "High" -or $Color) {
                foreach ($res in $settings.PrinterResolutions) {
                    if ($res.Kind -eq [System.Drawing.Printing.PrinterResolutionKind]::High) {
                        $eventArgs.PageSettings.PrinterResolution = $res
                        break
                    }
                }
            }
        })
        $print.add_PrintPage({ param($sender, $eventArgs)
            # Escala de resolucao de renderizacao:
            # High ou Colorida: 4.167 (300 DPI) para nitidez fotografica e cores densas
            # Standard: 3.0 (216 DPI)
            # Draft: 2.0 (144 DPI)
            # Escala conta em pixels de 96 DPI: 4.167 = 400 DPI. P&B High vai a 300 DPI (3.125) em cinza, nitido no laser.
            $scaleFactor = if ($Color) { 4.167 } elseif ($Quality -eq "High") { 3.125 } elseif ($Quality -eq "Draft") { 2.0 } else { 3.0 }
            $bitmap = Get-PdfPageImage -Document $document -Index $indexes[$script:PdfIndex] -Scale $scaleFactor
            if (-not $Color) { $gray = [NexGray]::ToGray8($bitmap); $bitmap.Dispose(); $bitmap = $gray }
            try {
                if ($Color -and -not $script:HasColor) { $script:HasColor = Test-BitmapHasColor -Bitmap $bitmap }
                if ($Quality -eq "High" -or $Color) {
                    $eventArgs.Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                    $eventArgs.Graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
                    $eventArgs.Graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                    $eventArgs.Graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
                }
                $target = $eventArgs.MarginBounds
                $scale = [Math]::Min($target.Width / $bitmap.Width, $target.Height / $bitmap.Height)
                $destW = [int]($bitmap.Width * $scale)
                $destH = [int]($bitmap.Height * $scale)
                $destX = $target.X + [int](($target.Width - $destW) / 2)
                $destY = $target.Y + [int](($target.Height - $destH) / 2)
                $eventArgs.Graphics.DrawImage($bitmap, (New-Object System.Drawing.Rectangle($destX, $destY, $destW, $destH)))
            } finally { $bitmap.Dispose() }
            $script:PdfIndex++
            $eventArgs.HasMorePages = ($script:PdfIndex -lt $pages)
        })
        $print.Print()
    } finally { $print.Dispose() }
    return $pages
}

# Imagem recebida (foto de documento, comprovante, foto para revelar): imprime direto, sem abrir o Chrome.
function Send-ImageToPrinter {
    param([string]$Path, [string]$Printer, [bool]$Color, [string]$Quality = "High", [int]$Margin = 25)
    $queue = Get-Printer -Name $Printer -ErrorAction Stop
    $queueStatus = [string](Get-CimInstance Win32_Printer -Filter "Name='$($Printer.Replace("'", "''"))'" -ErrorAction SilentlyContinue).PrinterStatus
    if (-not $queueStatus) { $queueStatus = [string]$queue.PrinterStatus }
    if ($queueStatus -match 'Offline|Error|PaperOut|NotAvailable|UserIntervention|DoorOpen|Erro|Indisponivel') {
        throw "Impressora $Printer indisponivel: $queueStatus. Confira o cabo USB e se a impressora esta ligada."
    }
    $image = [System.Drawing.Image]::FromFile($Path)
    $print = New-Object System.Drawing.Printing.PrintDocument
    try {
        $print.PrinterSettings.PrinterName = $Printer
        if (-not $print.PrinterSettings.IsValid) { throw "Impressora indisponivel no caixa: $Printer" }
        $print.PrintController = New-Object System.Drawing.Printing.StandardPrintController
        $print.DocumentName = "Nexcafe:$([guid]::NewGuid().ToString('N'))"
        $print.DefaultPageSettings.Color = $Color
        $print.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins($Margin, $Margin, $Margin, $Margin)
        $script:HasColor = $false
        $print.add_PrintPage({ param($sender, $eventArgs)
            $bitmap = $null
            try {
                $bitmap = New-Object System.Drawing.Bitmap($image)
                if ($Color -and -not $script:HasColor) { $script:HasColor = Test-BitmapHasColor -Bitmap $bitmap }
                if ($Quality -eq "High" -or $Color) {
                    $eventArgs.Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                    $eventArgs.Graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
                    $eventArgs.Graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                    $eventArgs.Graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
                }
                $target = $eventArgs.MarginBounds
                $scale = [Math]::Min($target.Width / $bitmap.Width, $target.Height / $bitmap.Height)
                $destW = [int]($bitmap.Width * $scale)
                $destH = [int]($bitmap.Height * $scale)
                $destX = $target.X + [int](($target.Width - $destW) / 2)
                $destY = $target.Y + [int](($target.Height - $destH) / 2)
                $eventArgs.Graphics.DrawImage($bitmap, (New-Object System.Drawing.Rectangle($destX, $destY, $destW, $destH)))
            } finally { if ($bitmap) { $bitmap.Dispose() } }
            $eventArgs.HasMorePages = $false
        })
        $print.Print()
    } finally { $print.Dispose(); $image.Dispose() }
    return 1
}

try {
    if ($Action -eq "List") {
        $names = @([System.Drawing.Printing.PrinterSettings]::InstalledPrinters | Where-Object { $_ -notmatch '^(OneNote|Microsoft Print to PDF|Microsoft XPS Document Writer|Fax)' })
        Write-Output (ConvertTo-Json -InputObject @{ ok = $true; printers = $names } -Compress)
    } elseif ($Action -eq "Barcode") {
        if (-not (Test-Path -LiteralPath $Path)) { throw "Arquivo nao encontrado." }
        # PDF com senha: a deteccao roda na copia desbloqueada em cache, nunca no original.
        $printable = Ensure-PrintablePdf -Path ([System.IO.Path]::GetFullPath($Path)) -Password $Password
        $found = Get-BarcodePages -Path $printable
        $total = [int](Open-PdfDocument -Path $printable).PageCount
        Write-Output (ConvertTo-Json -InputObject @{ ok = $true; total = $total; pages = @($found) } -Compress)
    } elseif ($Action -eq "Info") {
        if (-not (Test-Path -LiteralPath $Path)) { throw "Arquivo nao encontrado." }
        $full = [System.IO.Path]::GetFullPath($Path)
        $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
        $info = $null
        if ($ext -eq ".pdf" -and $Password) {
            try { $info = Get-PdfInfo -Path (Ensure-PrintablePdf -Path $full -Password $Password) } catch {
                $info = [pscustomobject]@{ pages = 0; kind = "pdf"; valid = $false; encrypted = $true; problem = $_.Exception.Message }
            }
        }
        if (-not $info) { $info = if ($OFFICE_EXTS -contains $ext) { Get-OfficeInfo -Path $full } else { Get-PdfInfo -Path $full } }
        $output = @{ ok = $true; pages = $info.pages; kind = $info.kind; valid = $info.valid; problem = $info.problem }
        if ($info.encrypted) { $output.encrypted = $true }
        Write-Output (ConvertTo-Json -InputObject $output -Compress)
    } elseif ($Action -eq "PageImage") {
        # Pre-visualizacao da folha do boleto: renderiza a pagina em JPEG e devolve em base64.
        if (-not (Test-Path -LiteralPath $Path)) { throw "Arquivo nao encontrado." }
        $full = [System.IO.Path]::GetFullPath($Path)
        if ([System.IO.Path]::GetExtension($full).ToLowerInvariant() -ne ".pdf") { throw "So PDF tem pre-visualizacao de pagina." }
        $printable = Ensure-PrintablePdf -Path $full -Password $Password
        $document = Open-PdfDocument -Path $printable
        try {
            $total = [int]$document.PageCount
            $index = [Math]::Max(0, [Math]::Min($total, [int]$Page)) - 1
            $bitmap = Get-PdfPageImage -Document $document -Index $index -Scale 2.0
            try {
                $ms = New-Object System.IO.MemoryStream
                $jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
                $qp = New-Object System.Drawing.Imaging.EncoderParameters(1)
                $qp.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]70)
                $bitmap.Save($ms, $jpeg, $qp)
                Write-Output (ConvertTo-Json -InputObject @{ ok = $true; page = $index + 1; total = $total; image = [Convert]::ToBase64String($ms.ToArray()) } -Compress)
            } finally { $bitmap.Dispose(); $ms.Dispose() }
        } catch { throw }
    } elseif ($Action -eq "Preview") {
        # Cartao de conferencia num processo so: abre o PDF uma vez, procura o codigo de barras e gera a
        # miniatura de cada folha. Antes eram 2 + 1 por pagina chamadas ao PowerShell (20 s ou mais).
        if (-not (Test-Path -LiteralPath $Path)) { throw "Arquivo nao encontrado." }
        $printable = Ensure-PrintablePdf -Path ([System.IO.Path]::GetFullPath($Path)) -Password $Password
        $document = Open-PdfDocument -Path $printable
        $total = [int]$document.PageCount
        $found = @(); $images = @()
        # 1 pagina nao tem o que escolher; ate 30 mostra miniaturas (exame de 12 pag saiu sem conferencia em 26/11).
        if ($total -ge 2 -and $total -le 30) {
            Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition $BarcodeSource
            $jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
            $qp = New-Object System.Drawing.Imaging.EncoderParameters(1)
            $qp.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]70)
            for ($i = 0; $i -lt $total; $i++) {
                # Codigo de barras precisa da folha em 144 DPI; a miniatura da tela basta com 900 px de largura.
                $bitmap = Get-PdfPageImage -Document $document -Index $i -Scale 2.0
                $ms = New-Object System.IO.MemoryStream
                $thumb = $null
                try {
                    if ([NexBarcode]::Has($bitmap, 80, 25)) { $found += ($i + 1) }
                    $w = [Math]::Min(900, $bitmap.Width)
                    $thumb = New-Object System.Drawing.Bitmap($bitmap, $w, [int]($bitmap.Height * $w / $bitmap.Width))
                    $thumb.Save($ms, $jpeg, $qp)
                    $images += "{`"page`":$($i + 1),`"image`":`"$([Convert]::ToBase64String($ms.ToArray()))`"}"
                } finally { $bitmap.Dispose(); $ms.Dispose(); if ($thumb) { $thumb.Dispose() } }
            }
        }
        # JSON montado a mao: ConvertTo-Json do PowerShell 5 leva segundos com textos base64 grandes.
        Write-Output "{`"ok`":true,`"total`":$total,`"barcode`":[$($found -join ',')],`"images`":[$($images -join ',')]}"
    } elseif ($Action -eq "Inbox") {
        $script:KeepWord = $true
        try { $files = Get-InboxInfo -Folder ([System.IO.Path]::GetFullPath($Folder)) } finally { $script:KeepWord = $false; Close-WordApp }
        Write-Output (ConvertTo-Json -InputObject @{ ok = $true; files = @($files) } -Compress -Depth 4)
    } else {
        if (-not (Test-Path -LiteralPath $Path)) { throw "Arquivo de impressao nao encontrado." }
        $Path = [System.IO.Path]::GetFullPath($Path)
        $ext = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
        # Word/Excel/PowerPoint: imprime o PDF convertido (converte agora se ainda nao existe).
        if ($OFFICE_EXTS -contains $ext) { $Path = Ensure-OfficePdf -Path $Path }
        # PDF com senha do cliente: abre com a senha e imprime a copia limpa em cache.
        if ($ext -eq ".pdf") { $Path = Ensure-PrintablePdf -Path $Path -Password $Password }
        $copies = [Math]::Max(1, $Copies)
        if (@(".jpg", ".jpeg", ".png", ".webp") -contains $ext) {
            $pages = 0
            for ($c = 0; $c -lt $copies; $c++) {
                $pages += Send-ImageToPrinter -Path $Path -Printer $Printer -Color ([bool]$Color) -Quality $Quality -Margin $Margin
            }
        } else {
            $only = @($Pages -split '[,; ]+' | Where-Object { $_ -match '^\d+$' } | ForEach-Object { [int]$_ })
            $pages = Send-PdfToPrinter -Path $Path -Printer $Printer -Color ([bool]$Color) -Quality $Quality -Only $only -Margin $Margin -Copies $copies -Duplex ([bool]$Duplex)
        }
        $output = @{ ok = $true; pages = $pages }
        if ($Color) { $output.hasColor = [bool]$script:HasColor }
        Write-Output (ConvertTo-Json -InputObject $output -Compress)
    }
    exit 0
} catch {
    Write-Output (ConvertTo-Json -InputObject @{ ok = $false; error = $_.Exception.Message } -Compress)
    exit 1
}
