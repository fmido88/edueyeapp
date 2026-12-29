// (C) Copyright 2015 Moodle Pty Ltd.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

/**
 * Signs the challenges of the sites, to prove that a request comes from this app. Android only.
 */
export class AppSigner {

    /**
     * Sign a string with the format "wwwroot|userid|cmid|challenge|expiry".
     *
     * @param message String to sign. It must name the site and user currently logged in.
     * @returns ID of the key and signature (base64 DER, ECDSA P-256 with SHA-256).
     */
    async sign(message: string): Promise<AppSignerResult> {
        return await this.exec('sign', [message]) as AppSignerResult;
    }

    /**
     * Tell which site and user are logged in. Used by the app.
     *
     * @param siteUrl Site URL, undefined if there is no session.
     * @param userId User ID, undefined if there is no session.
     */
    async setSession(siteUrl?: string, userId?: number): Promise<void> {
        await this.exec('setSession', [siteUrl ?? null, userId ?? null]);
    }

    /**
     * Call the native implementation.
     *
     * @param action Action name.
     * @param args Action arguments.
     * @returns Native result.
     */
    protected exec(action: string, args: unknown[] = []): Promise<unknown> {
        return new Promise((resolve, reject) => {
            cordova.exec(resolve, reject, 'AppSigner', action, args);
        });
    }

}

/**
 * Result of signing a string.
 */
export type AppSignerResult = {
    keyid: string;
    signature: string;
};
