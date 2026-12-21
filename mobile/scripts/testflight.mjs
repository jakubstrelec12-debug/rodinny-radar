import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const cwd=fileURLToPath(new URL('../',import.meta.url));
const config=JSON.parse(readFileSync(new URL('../app.json',import.meta.url))).expo;
if(config.extra?.eas?.projectId!=='ffadb841-b3a7-4503-8fd4-e89aed823282'||config.ios?.bundleIdentifier!=='cz.rodinnyradar.app')throw Error('Neočekávaná identita aplikace.');
function run(command,args){const result=spawnSync(command,args,{cwd,stdio:'inherit'});if(result.error)throw result.error;if(result.status!==0)process.exit(result.status||1);}
// Reuses the existing local Expo session. Apple signing is required on first setup.
run('npx',['--yes','eas-cli@28.5.0','whoami']);
run('npm',['test']);
run('npm',['run','check:ios']);
run('npx',['--yes','eas-cli@28.5.0','build','--platform','ios','--profile','production','--auto-submit','--non-interactive']);
