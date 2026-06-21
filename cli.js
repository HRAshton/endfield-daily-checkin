#!/usr/bin/env node
'use strict';

const crypto = require('node:crypto');
const { createClient } = require('./core');

function loadSecrets() {
  try {
    return require('./secrets');
  } catch {
    return {};
  }
}

function createNodeClient(overrides = {}) {
  const secrets = loadSecrets();
  return createClient({
    cred: process.env.SK_CRED || secrets.SK_CRED,
    role: process.env.SK_ROLE || secrets.SK_ROLE,
    hmacSha256Hex: (input, key) => crypto.createHmac('sha256', key).update(input, 'utf8').digest('hex'),
    md5Hex: (input) => crypto.createHash('md5').update(input, 'utf8').digest('hex'),
    request: async ({ url, method, headers, body }) => {
      const response = await fetch(url, { method, headers, body });
      const text = await response.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }
      return { status: response.status, data };
    },
    ...overrides,
  });
}

async function runCli(args = process.argv.slice(2)) {
  const command = args[0] || 'status';
  const client = createNodeClient();
  let result;

  if (command === 'status') result = await client.status();
  else if (command === 'refresh') {
    const refresh = await client.refreshToken();
    const token = refresh.data && refresh.data.data && refresh.data.data.token;
    result = {
      httpStatus: refresh.status,
      code: refresh.data && refresh.data.code,
      message: refresh.data && refresh.data.message,
      hasToken: Boolean(token),
      tokenPreview: token ? `${token.slice(0, 4)}...${token.slice(-4)}` : '',
    };
  }
  else if (command === 'record' || command === 'checkin') result = await client.checkIn();
  else if (command === 'history') result = await client.history();
  else throw new Error(`Unknown command: ${command}`);

  console.log(JSON.stringify(result, null, 2));
  return result;
}

if (require.main === module) {
  runCli().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { createNodeClient, runCli };
