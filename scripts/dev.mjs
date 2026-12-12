import { spawn } from 'node:child_process';

const processes = [];

function start(name, cmd, args) {
  const child = spawn(cmd, args, { stdio: 'inherit', shell: true });
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  processes.push(child);
}

start('server', 'npm', ['--prefix', 'server', 'run', 'dev']);
start('client', 'npm', ['--prefix', 'client', 'run', 'dev']);

process.on('SIGINT', () => {
  for (const p of processes) p.kill();
  process.exit(0);
});
