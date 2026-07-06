/**
 * FinMate MCP server smoke test — connects a real MCP client over stdio,
 * lists tools, and exercises a success call, a validation failure, and the
 * session-memory tool. Deterministic assertions; exits non-zero on failure.
 *
 * Run: npm run mcp:test
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const __dirname2 = dirname(fileURLToPath(import.meta.url));

async function main() {
  // Spawn the server exactly the way an MCP client config would.
  const transport = new StdioClientTransport({
    command: process.execPath, // node
    args: ['--import', 'tsx', join(__dirname2, 'server.ts')],
    env: { ...process.env, FINMATE_DATA_FILE: join(__dirname2, 'demo-data.json') },
  });
  const client = new Client({ name: 'finmate-smoke-test', version: '1.0.0' });
  await client.connect(transport);

  // 1. All 8 tools are advertised.
  const { tools } = await client.listTools();
  assert.equal(tools.length, 8, `expected 8 tools, got ${tools.length}`);
  assert.ok(tools.some(t => t.name === 'calculateGoalFeasibility'));
  console.log(`PASS  listTools → ${tools.length} tools`);

  // 2. Grounded success call: same math the app/evals verify (₹5,000/mo, feasible).
  const goal = await client.callTool({
    name: 'calculateGoalFeasibility',
    arguments: { targetAmount: 20000, timeframeMonths: 4 },
  });
  const goalText = (goal.content as Array<{ type: string; text: string }>)[0].text;
  const goalData = JSON.parse(goalText);
  assert.equal(goal.isError ?? false, false);
  assert.equal(goalData.ok, true);
  assert.equal(goalData.data.requiredPerMonth, 5000);
  assert.equal(goalData.data.verdict, 'feasible');
  console.log(`PASS  calculateGoalFeasibility → ${goalData.data.verdict}, ₹${goalData.data.requiredPerMonth}/mo`);

  // 3. Validation failure surfaces as isError with a structured message.
  const bad = await client.callTool({
    name: 'projectSavingsGrowth',
    arguments: { monthlyContribution: 100, years: 5, annualReturnPct: 50 },
  });
  const badData = JSON.parse((bad.content as Array<{ type: string; text: string }>)[0].text);
  assert.equal(bad.isError, true);
  assert.equal(badData.ok, false);
  assert.match(badData.error, /outside the realistic/);
  console.log('PASS  projectSavingsGrowth(50%) → rejected as unrealistic');

  // 4. Session memory round-trip.
  const mem = await client.callTool({
    name: 'rememberUserProfile',
    arguments: { savingsTarget: 15000, savingsTargetMonths: 3 },
  });
  const memData = JSON.parse((mem.content as Array<{ type: string; text: string }>)[0].text);
  assert.equal(memData.ok, true);
  assert.equal(memData.data.profile.savingsTarget, 15000);
  console.log('PASS  rememberUserProfile → session memory updated');

  await client.close();
  console.log('\nMCP smoke test: 4/4 checks passed.');
}

main().catch(err => {
  console.error('MCP smoke test FAILED:', err);
  process.exit(1);
});
