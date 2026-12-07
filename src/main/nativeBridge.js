const { spawn } = require('child_process');
const path = require('path');
const readline = require('readline');
const EventEmitter = require('events');

class NativeBridge extends EventEmitter {
  constructor(exePath) {
    super();
    this.exePath = exePath;
    this.proc = null;
    this.seq = 1;
    this.pending = new Map();
    this.stopped = false;
  }

  start() {
    if (this.proc || this.stopped) return;

    this.proc = spawn(this.exePath, [], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    const rl = readline.createInterface({
      input: this.proc.stdout,
      crlfDelay: Infinity
    });

    rl.on('line', (line) => {
      if (!line || !line.trim()) return;
      try {
        const msg = JSON.parse(line);
        if (msg.type === 'res' && msg.id) {
          const entry = this.pending.get(msg.id);
          if (entry) {
            clearTimeout(entry.timer);
            this.pending.delete(msg.id);
            if (msg.ok) entry.resolve(msg.data);
            else entry.reject(new Error(msg.error || 'Native command failed'));
          }
        } else if (msg.type === 'event') {
          this.emit(msg.event, msg.data);
        }
      } catch (err) {
        // Ignore malformed debug output
      }
    });

    this.proc.on('exit', () => {
      this.proc = null;
      for (const [, entry] of this.pending.entries()) {
        clearTimeout(entry.timer);
        entry.reject(new Error('Native bridge exited'));
      }
      this.pending.clear();
      if (!this.stopped) {
        setTimeout(() => this.start(), 1200);
      }
    });
  }

  call(cmd, params = {}, timeoutMs = 12000) {
    if (!this.proc && !this.stopped) {
      this.start();
    }
    return new Promise((resolve, reject) => {
      if (!this.proc || !this.proc.stdin.writable) {
        return reject(new Error('Native engine unavailable'));
      }
      const id = String(this.seq++);
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout calling native command: ${cmd}`));
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timer });
      const payload = JSON.stringify({ id, cmd, ...params }) + '\n';
      this.proc.stdin.write(payload, 'utf8');
    });
  }

  async stop() {
    this.stopped = true;
    if (this.proc) {
      try {
        await this.call('set_taskbar', { mode: 'default' }, 1500);
      } catch (_) {}
      try {
        this.proc.stdin.end();
        this.proc.kill();
      } catch (_) {}
      this.proc = null;
    }
  }
}

module.exports = { NativeBridge };
