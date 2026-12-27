// Reuse a standalone binary or a global npm installation. Never invoke a shell or install packages.
const { delimiter, isAbsolute, join } = require('node:path');
const { existsSync } = require('node:fs');
const { spawn } = require('node:child_process');

function findFirebase() {
    for (const dir of (process.env.PATH || '').split(delimiter)) {
        if (!isAbsolute(dir)) continue;
        const binary = join(dir, process.platform === 'win32' ? 'firebase.exe' : 'firebase');
        if (existsSync(binary)) return [binary, []];
        const script = join(dir, 'node_modules', 'firebase-tools', 'lib', 'bin', 'firebase.js');
        if (existsSync(script)) return [process.execPath, [script]];
    }
}

const target = findFirebase();
if (!target) {
    console.error('未找到 Firebase CLI。请将支持 firebase mcp 的 CLI 加入 PATH，在本机登录后重新连接。');
    process.exit(1);
}
const [command, args] = target;
const child = spawn(command, [...args, 'mcp', '--only', 'firestore'], {
    stdio: 'inherit', windowsHide: true, shell: false,
    env: { ...process.env, FIREBASE_CLI_DISABLE_UPDATE_CHECK: '1' },
});
child.on('error', (error) => { console.error('Firebase CLI 启动失败', error.code); process.exitCode = 1; });
child.on('exit', (code) => { process.exitCode = code ?? 1; });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
