import { execFile } from 'node:child_process';
import path from 'node:path';

export function runPythonEngine<T = Record<string, unknown>>(
  action: 'prescription_audit' | 'jurisdiction_engine' | 'stamp_budget' | 'chunk_text',
  payload: Record<string, unknown>
): Promise<T> {
  return new Promise((resolve, reject) => {
    const scriptPath = path.resolve(process.cwd(), 'python', 'legal_engine.py');
    const child = execFile(
      'python3',
      [scriptPath],
      { maxBuffer: 4 * 1024 * 1024, timeout: 10000 },
      (error, stdout, stderr) => {
        if (error) {
          console.error('Python legal_engine error:', stderr || error.message);
          reject(new Error('Legal calculation engine failed.', { cause: error }));
          return;
        }
        try {
          const parsed = JSON.parse(stdout) as T;
          resolve(parsed);
        } catch (parseErr) {
          reject(new Error('Invalid output from Python legal engine.', { cause: parseErr }));
        }
      }
    );

    if (child.stdin) {
      child.stdin.write(JSON.stringify({ action, payload }));
      child.stdin.end();
    }
  });
}
