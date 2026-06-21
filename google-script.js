'use strict';

// Add core.js to the same Apps Script project so ArkDailyCheckerCore is global.
function createGoogleScriptClient() {
  const properties = PropertiesService.getScriptProperties();
  const bytesToHex = (bytes) => bytes
    .map((value) => ((value < 0 ? value + 256 : value).toString(16).padStart(2, '0')))
    .join('');

  return ArkDailyCheckerCore.createClient({
    cred: properties.getProperty('SK_CRED'),
    role: properties.getProperty('SK_ROLE'),
    hmacSha256Hex: (input, key) => bytesToHex(
      Utilities.computeHmacSha256Signature(input, key),
    ),
    md5Hex: (input) => bytesToHex(
      Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, input),
    ),
    request: ({ url, method, headers, body }) => {
      const fetchOptions = {
        method: method.toLowerCase(),
        headers,
        muteHttpExceptions: true,
      };
      if (body !== undefined) fetchOptions.payload = body;
      const response = UrlFetchApp.fetch(url, fetchOptions);
      const text = response.getContentText();
      let data;
      try {
        data = JSON.parse(text);
      } catch (error) {
        data = { raw: text };
      }
      return { status: response.getResponseCode(), data };
    },
  });
}

function checkInDaily() {
  const result = createGoogleScriptClient().checkIn();
  console.log(JSON.stringify(result));
  return result;
}

function getCheckInStatus() {
  const result = createGoogleScriptClient().status();
  console.log(JSON.stringify(result));
  return result;
}
