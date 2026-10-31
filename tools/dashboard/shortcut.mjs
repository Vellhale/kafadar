// Masaüstüne "Kafadar Paneli" kısayolu koyar (yalnızca Windows): çift tıklayınca `npm run dashboard`
// küçültülmüş bir komut penceresinde çalışır ve panel kendi penceresinde açılır. Panel penceresi
// kapanınca sunucu ve komut penceresi de kapanır.
// Kullanım: npm run dashboard:shortcut
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'win32') {
  console.error('Kısayol yalnızca Windows için; diğer sistemlerde `npm run dashboard` kullan.');
  process.exit(1);
}

const projectDir = fileURLToPath(new URL('../../', import.meta.url)).replace(/\\$/, '');
const icon = fileURLToPath(new URL('./kafadar.ico', import.meta.url));
// PowerShell'in tek tırnaklı dizgesi: içindeki tek tırnak ikilenir
const quote = (value) => `'${value.replaceAll("'", "''")}'`;

const script = [
  `$path = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Kafadar Paneli.lnk'`,
  `$link = (New-Object -ComObject WScript.Shell).CreateShortcut($path)`,
  `$link.TargetPath = Join-Path $env:SystemRoot 'System32\\cmd.exe'`,
  `$link.Arguments = '/c npm run dashboard'`,
  `$link.WorkingDirectory = ${quote(projectDir)}`,
  `$link.IconLocation = ${quote(icon)}`,
  // 7: küçültülmüş pencere
  `$link.WindowStyle = 7`,
  `$link.Description = 'Kafadar ölçüm paneli'`,
  `$link.Save()`,
  `Write-Output $path`,
].join('; ');

const result = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8' });
if (result.status !== 0) {
  console.error(`Kısayol oluşturulamadı:\n${(result.stderr || result.stdout).trim()}`);
  process.exit(1);
}
console.log(`Kısayol oluşturuldu: ${result.stdout.trim()}`);
