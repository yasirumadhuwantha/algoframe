import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const files=readdirSync(new URL('../tests/browser/',import.meta.url)).filter(file=>file.endsWith('.test.mjs')).sort().map(file=>`tests/browser/${file}`);
const child=spawn(process.execPath,['--test','--test-concurrency=1',...files],{cwd:fileURLToPath(new URL('../',import.meta.url)),stdio:'inherit',windowsHide:true});
child.on('error',error=>{console.error(error.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
