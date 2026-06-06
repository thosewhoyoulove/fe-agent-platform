import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const execFileAsync = promisify(execFile);

export async function runCommand(
  command: string,
  args: string[],
  cwd: string,
): Promise<{stdout: string; stderr: string; exitCode: number}> {
  try {
    const {stdout, stderr} = await execFileAsync(command, args, {
      cwd,
      maxBuffer: 20 * 1024 * 1024,
      windowsHide: true,
    });
    return {stdout, stderr, exitCode: 0};
  } catch (error) {
    const err = error as NodeJS.ErrnoException & {
      stdout?: string;
      stderr?: string;
      code?: number;
    };
    return {
      stdout: err.stdout ?? '',
      stderr: err.stderr ?? err.message,
      exitCode: typeof err.code === 'number' ? err.code : 1,
    };
  }
}
