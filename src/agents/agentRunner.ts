import {Agent} from '@cursor/sdk';

export async function runCursorAgent(prompt: string, cwd: string): Promise<string> {
  const apiKey = process.env.CURSOR_API_KEY;
  if (!apiKey) {
    return '';
  }

  const result = await Agent.prompt(prompt, {
    apiKey,
    model: {id: process.env.CURSOR_MODEL ?? 'auto'},
    local: {cwd},
  });

  if (result.status !== 'finished') {
    throw new Error(`Cursor agent run did not finish: ${result.status}`);
  }

  return result.result ?? '';
}
