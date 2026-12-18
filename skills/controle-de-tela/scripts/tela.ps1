# Funções de controle de tela do Angel (Windows). Carregue com: . .\skills\controle-de-tela\scripts\tela.ps1
# Cada bloco angel-run deve fazer UMA ação curta; o Caio aprova cada uma.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class AngelWin {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@
[void][AngelWin]::SetProcessDPIAware()
New-Item -ItemType Directory -Force -Path outputs | Out-Null

function Capturar-Tela([string]$Nome = "tela", [double]$Escala = 0.6) {
  # Salva um print da tela inteira (todas as telas) em outputs\<Nome>.png, reduzido para ficar leve.
  $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $img = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  $g = [System.Drawing.Graphics]::FromImage($img); $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $img.Size)
  $w = [int]($b.Width * $Escala); $h = [int]($b.Height * $Escala)
  $small = New-Object System.Drawing.Bitmap $img, $w, $h
  $file = Join-Path (Resolve-Path outputs) "$Nome.png"; $small.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $img.Dispose(); $small.Dispose()
  "Print salvo: outputs\$Nome.png (tela $($b.Width)x$($b.Height), imagem $w x $h, escala $Escala)"
}

function Listar-Janelas {
  Get-Process | Where-Object { $_.MainWindowTitle } | Sort-Object ProcessName |
    Select-Object Id, ProcessName, MainWindowTitle | Format-Table -AutoSize | Out-String -Width 220
}

function Janela-Ativa {
  $sb = New-Object System.Text.StringBuilder 512; [void][AngelWin]::GetWindowText([AngelWin]::GetForegroundWindow(), $sb, 512); $sb.ToString()
}

function Focar-Janela([string]$Titulo) {
  $p = Get-Process | Where-Object { $_.MainWindowTitle -like "*$Titulo*" } | Select-Object -First 1
  if (-not $p) { throw "Nenhuma janela com '$Titulo' no título." }
  [void][AngelWin]::ShowWindow($p.MainWindowHandle, 9); [void][AngelWin]::SetForegroundWindow($p.MainWindowHandle)
  Start-Sleep -Milliseconds 400; "Janela em foco: $($p.MainWindowTitle)"
}

function Abrir-App([string]$Alvo) {
  # Programa (notepad, calc), arquivo ou endereço https://
  Start-Process $Alvo; Start-Sleep -Seconds 2; "Aberto: $Alvo"
}

function Mover-Mouse([int]$X, [int]$Y) { [void][AngelWin]::SetCursorPos($X, $Y); "Mouse em $X,$Y" }

function Clicar([int]$X, [int]$Y, [switch]$Direito, [switch]$Duplo) {
  [void][AngelWin]::SetCursorPos($X, $Y); Start-Sleep -Milliseconds 120
  $down = if ($Direito) { 0x0008 } else { 0x0002 }; $up = if ($Direito) { 0x0010 } else { 0x0004 }
  $vezes = if ($Duplo) { 2 } else { 1 }
  for ($i = 0; $i -lt $vezes; $i++) { [AngelWin]::mouse_event($down, 0, 0, 0, [UIntPtr]::Zero); [AngelWin]::mouse_event($up, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 90 }
  "Clique em $X,$Y na janela: $(Janela-Ativa)"
}

function Digitar([string]$Texto) {
  # Usa a área de transferência para acentos funcionarem; restaura o conteúdo anterior.
  $antes = Get-Clipboard -Raw -ErrorAction SilentlyContinue
  Set-Clipboard -Value $Texto; Start-Sleep -Milliseconds 100
  [System.Windows.Forms.SendKeys]::SendWait("^v"); Start-Sleep -Milliseconds 200
  if ($null -ne $antes) { Set-Clipboard -Value $antes } else { Set-Clipboard -Value " " }
  "Digitado ($($Texto.Length) caracteres) em: $(Janela-Ativa)"
}

function Teclas([string]$Sequencia) {
  # Sintaxe SendKeys: {ENTER} {TAB} {ESC} ^c (Ctrl+C) %{F4} (Alt+F4) +{TAB} (Shift+Tab)
  [System.Windows.Forms.SendKeys]::SendWait($Sequencia); "Teclas enviadas: $Sequencia para $(Janela-Ativa)"
}

function Rolar([int]$Linhas = -5) { [AngelWin]::mouse_event(0x0800, 0, 0, [uint32]($Linhas * 120), [UIntPtr]::Zero); "Rolagem: $Linhas" }
