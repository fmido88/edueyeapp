#!/usr/bin/env node

// Creates a key pair to sign the challenges of the sites.
//
// Usage: node appsigner-key.js <folder outside the repository> <key id> <app name in the user agent>
//
// <key id>.json has the private key: give it to the build in APPSIGNER_KEY_FILE and never commit it.
// <key id>.pub.txt has the line for the sites' setting.

const { generateKeyPairSync } = require('crypto');
const { existsSync, mkdirSync, writeFileSync } = require('fs');
const { join, resolve, sep } = require('path');

const [folder, keyid, appName] = process.argv.slice(2);

if (!folder || !/^[A-Za-z0-9_-]+$/.test(keyid ?? '') || !appName) {
    console.error('Usage: node appsigner-key.js <folder> <key id> <app name>');
    process.exit(1);
}

if ((resolve(folder) + sep).startsWith(resolve(__dirname, '../..') + sep)) {
    console.error('The folder must be outside the repository.');
    process.exit(1);
}

const privateFile = join(folder, `${keyid}.json`);
const publicFile = join(folder, `${keyid}.pub.txt`);

if (existsSync(privateFile)) {
    console.error(`${privateFile} already exists, it is not replaced.`);
    process.exit(1);
}

const { privateKey, publicKey } = generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
    privateKeyEncoding: { type: 'pkcs8', format: 'der' },
    publicKeyEncoding: { type: 'spki', format: 'der' },
});

mkdirSync(folder, { recursive: true });
writeFileSync(privateFile, JSON.stringify({ keyid, privatekey: privateKey.toString('base64') }), { flag: 'wx' });
writeFileSync(publicFile, `${appName} | ${keyid} | ${publicKey.toString('base64')}\n`);

console.log(publicFile);
