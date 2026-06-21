# Endfield Daily Check-In

Unofficial automation for the Arknights: Endfield SKPORT daily check-in.

The project supports local Node.js usage, Google Apps Script, and AWS Lambda.
It uses the same request-signing flow as the SKPORT web client and verifies a
check-in by reading `hasToday` before and after the request.

## Warning

This uses an undocumented private API that may change without notice. Your
`SK_CRED` value is an account credential. Do not commit, publish, or log it.

## Requirements

- Node.js 18 or newer for CLI and AWS Lambda
- A valid SKPORT OAuth credential
- Your Endfield role identifier

## Credentials

You can find the required values by inspecting the checkin page requests
in your browser's developer tools.

Copy `secrets.example.js` to `secrets.js` and populate it:

```js
module.exports = {
  SK_CRED: 'A0b1C2d3E4f5G6h7I8j9K0l1M2n3O4p5',
  SK_ROLE: '3_1234567890_3',
};
```

For environment-based deployments, copy `.env.example` into the configuration
system used by your host. Node does not load `.env` automatically in this
project; set the variables in the shell or deployment environment.

`secrets.js` is ignored by Git. Environment variables override its values:

```text
SK_CRED
SK_ROLE
```

The signing token is obtained automatically from `/web/v1/auth/refresh`.

## CLI

Run from the project directory:

```cmd
node.exe cli.js status
node.exe cli.js checkin
node.exe cli.js history
node.exe cli.js refresh
```

`record` is accepted as an alias for `checkin` for compatibility.

The older entrypoint still works:

```cmd
node.exe checkin-test.js checkin
```

## Google Apps Script

Add `core.js` and `google-script.js` to the same Apps Script project. If the
editor requires `.gs` files, use the same source under those filenames.

Create these Script Properties:

```text
SK_CRED
SK_ROLE
```

Run `checkInDaily()` manually or attach it to a time-driven trigger. Use
`getCheckInStatus()` to inspect today's state.

## AWS Lambda

Deploy `core.js` and `lambda.js` using a Node.js 18+ runtime. Configure:

```text
Handler: lambda.handler
Environment: SK_CRED, SK_ROLE
```

The default action is `checkin`. Other event payloads are:

```json
{ "action": "status" }
```

Supported actions are `checkin`, `record`, `status`, `history`, and `refresh`.

## Files

- `core.js`: runtime-neutral API, signing, refresh, and verification logic
- `cli.js`: Node.js command-line adapter
- `google-script.js`: Google Apps Script adapter
- `lambda.js`: AWS Lambda handler
- `checkin-test.js`: compatibility CLI wrapper
- `secrets.example.js`: credential configuration template

## Signing

Requests use HTTPS plus a custom signature:

```text
MD5(HMAC-SHA256(signString, refreshedToken))
```

The implementation refreshes the signing token once per client invocation and
adjusts its timestamp using the server timestamp returned by the refresh API.
