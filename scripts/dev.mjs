import { spawn } from 'node:child_process';

const procs = [
  { name: 'backend', cmd: 'npm', args: ['--prefix', 'backend', 'run', 'dev'], color: '\x1b[36m' },
  { name: 'frontend', cmd: 'npm', args: ['--prefix', 'frontend', 'run', 'dev'], color: '\x1b[35m' },
];

const children = procs.map(({ name, cmd, args, color }) => {
  const child = spawn(cmd, args, { stdio: ['inherit', 'pipe', 'pipe'] });
  const prefix = `${color}[${name}]\x1b[0m `;
  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split('\n')) {
      if (line.trim()) process.stdout.write(`${prefix}${line}\n`);
    }
  });
  child.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split('\n')) {
      if (line.trim()) process.stderr.write(`${prefix}${line}\n`);
    }
  });
  child.on('exit', (code) => {
    console.log(`${prefix}exited with code ${code}`);
  });
  return child;
});

function shutdown() {
  for (const child of children) {
    child.kill('SIGTERM');
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
