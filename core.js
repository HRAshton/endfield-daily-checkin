'use strict';

var ArkDailyCheckerCore = (function () {
  const DEFAULTS = {
    host: 'https://zonai.skport.com',
    referer: 'https://game.skport.com/',
    platform: '3',
    vName: '1.0.0',
    language: 'en',
  };

  function isPromise(value) {
    return value && typeof value.then === 'function';
  }

  function then(value, callback) {
    return isPromise(value) ? value.then(callback) : callback(value);
  }

  function createClient(options) {
    const config = { ...DEFAULTS, ...options };
    let signToken = '';
    let clockOffsetSeconds = 0;
    let hasRefreshed = false;

    if (!config.cred) throw new Error('Missing cred.');
    if (!config.role) throw new Error('Missing game role.');
    if (typeof config.request !== 'function') throw new Error('Missing request adapter.');
    if (typeof config.hmacSha256Hex !== 'function') throw new Error('Missing HMAC-SHA256 adapter.');
    if (typeof config.md5Hex !== 'function') throw new Error('Missing MD5 adapter.');

    function nowSeconds() {
      const now = config.now ? config.now() : Date.now();
      return (Math.floor(now / 1000) + clockOffsetSeconds).toString();
    }

    function signPath({ path, method = 'GET', query = '', body = '', timestamp, token = signToken }) {
      let signString = path;
      signString += method.toUpperCase() === 'GET' ? query : body;
      signString += timestamp;
      signString += JSON.stringify({
        platform: config.platform,
        timestamp,
        dId: '',
        vName: config.vName,
      });

      return config.md5Hex(config.hmacSha256Hex(signString, token || ''));
    }

    function headersFor(path, requestOptions) {
      const { method = 'GET', query = '', body = '', token = signToken } = requestOptions;
      const timestamp = nowSeconds();
      return {
        accept: '*/*',
        'content-type': 'application/json',
        cred: config.cred,
        origin: config.referer.replace(/\/$/, ''),
        platform: config.platform,
        referer: config.referer,
        'sk-game-role': config.role,
        'sk-language': config.language,
        timestamp,
        vName: config.vName,
        sign: signPath({ path, method, query, body, timestamp, token }),
      };
    }

    function apiRequest(path, requestOptions = {}) {
      const method = (requestOptions.method || 'GET').toUpperCase();
      const query = requestOptions.query || '';
      const body = requestOptions.body || '';
      const url = `${config.host}${path}${query ? `?${query}` : ''}`;
      return config.request({
        url,
        method,
        headers: headersFor(path, { ...requestOptions, method, query, body }),
        body: method === 'GET' || !body ? undefined : body,
      });
    }

    function refreshToken() {
      const localTime = Math.floor((config.now ? config.now() : Date.now()) / 1000);
      return then(apiRequest('/web/v1/auth/refresh', { token: signToken }), (result) => {
        const token = result.data && result.data.data && result.data.data.token;
        if (result.data && result.data.code === 0 && token) {
          signToken = token;
          hasRefreshed = true;
        }

        const serverTime = Number(result.data && result.data.timestamp);
        if (Number.isFinite(serverTime)) clockOffsetSeconds = serverTime - localTime;
        return result;
      });
    }

    function ensureToken() {
      return hasRefreshed ? null : then(refreshToken(), (result) => {
        if (!signToken) {
          const message = result.data && result.data.message;
          throw new Error(message || 'Could not obtain signing token.');
        }
        return result;
      });
    }

    function status() {
      return then(ensureToken(), () => then(
        apiRequest('/web/v1/game/endfield/attendance'),
        (result) => {
          const data = result.data && result.data.data;
          const calendar = (data && data.calendar) || [];
          const firstAvailable = calendar.findIndex((item) => item.available);
          return {
            httpStatus: result.status,
            code: result.data && result.data.code,
            message: result.data && result.data.message,
            hasToday: data && data.hasToday,
            currentTs: data && data.currentTs,
            availableDay: firstAvailable >= 0 ? firstAvailable + 1 : null,
          };
        },
      ));
    }

    function history() {
      return then(ensureToken(), () => apiRequest('/web/v1/game/endfield/attendance/record'));
    }

    function checkIn() {
      return then(ensureToken(), () => then(status(), (before) => then(
        apiRequest('/web/v1/game/endfield/attendance', { method: 'POST' }),
        (checkinResponse) => then(status(), (after) => ({
          alreadyCheckedInBeforeRequest: Boolean(before.hasToday),
          checkinSuccessfulNow: !before.hasToday && Boolean(after.hasToday),
          checkedInAfterRequest: Boolean(after.hasToday),
          checkinResponse,
          statusAfter: after,
        })),
      )));
    }

    return {
      checkIn,
      history,
      refreshToken,
      signPath,
      status,
    };
  }

  return { createClient };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ArkDailyCheckerCore;
}
