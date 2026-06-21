'use strict';

const crypto = require('node:crypto');
const { createClient } = require('./core');

function createLambdaClient() {
  return createClient({
    cred: process.env.SK_CRED,
    role: process.env.SK_ROLE,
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
  });
}

exports.handler = async function handler(event = {}) {
  const client = createLambdaClient();
  const action = event.action || 'checkin';

  if (action === 'status') return client.status();
  if (action === 'history') return client.history();
  if (action === 'refresh') {
    const refresh = await client.refreshToken();
    const token = refresh.data && refresh.data.data && refresh.data.data.token;
    return {
      httpStatus: refresh.status,
      code: refresh.data && refresh.data.code,
      message: refresh.data && refresh.data.message,
      hasToken: Boolean(token),
      tokenPreview: token ? `${token.slice(0, 4)}...${token.slice(-4)}` : '',
    };
  }
  if (action === 'checkin' || action === 'record') return client.checkIn();
  throw new Error(`Unknown action: ${action}`);
};
