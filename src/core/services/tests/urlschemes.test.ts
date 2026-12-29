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

import { CoreContentLinksHelper } from '@features/contentlinks/services/contentlinks-helper';
import { CoreLoginHelper } from '@features/login/services/login-helper';
import { CoreLoadings } from '@services/overlays/loadings';
import { CorePlatform } from '@services/platform';
import { CoreSites } from '@services/sites';
import { CoreCustomURLSchemes } from '@services/urlschemes';
import { CoreWS } from '@services/ws';
import { ApplicationInit } from '@singletons';
import { mockSingleton } from '@/testing/utils';
import { CoreConstants } from '@/core/constants';

describe('CoreCustomURLSchemes QR login', () => {

    const siteUrl = 'https://campus.example.edu';
    const site = { id: 'site' };

    let callAjax: jest.Mock;
    let confirmLinkToSite: jest.Mock;
    let newSite: jest.Mock;
    let checkSite: jest.Mock;
    let handleRootURL: jest.Mock;

    const buildUrl = (path: string) => `${CoreConstants.CONFIG.customurlscheme}://${path}`;

    beforeEach(() => {
        // Behave like a real device, automated tests also accept keys and tokens in http sites.
        mockSingleton(CorePlatform, { isAutomated: () => false });
        mockSingleton(ApplicationInit, { donePromise: Promise.resolve() });
        mockSingleton(CoreLoadings, { show: () => Promise.resolve({ dismiss: () => Promise.resolve() }) as never });
        mockSingleton(CoreLoginHelper, {
            isSiteUrlAllowed: () => Promise.resolve(true),
            getOAuthIdFromParams: () => undefined,
        });

        callAjax = jest.fn(() => Promise.resolve({ token: 'thetoken', privatetoken: 'theprivatetoken' }));
        confirmLinkToSite = jest.fn(() => Promise.resolve());
        handleRootURL = jest.fn(() => Promise.resolve());
        newSite = jest.fn(() => Promise.resolve('siteid'));
        checkSite = jest.fn(() => Promise.reject(new Error('Not authenticated')));

        mockSingleton(CoreWS, { callAjax });
        mockSingleton(CoreContentLinksHelper, { confirmLinkToSite, handleRootURL });
        mockSingleton(CoreSites, {
            newSite,
            checkSite,
            getCurrentSite: () => undefined,
            getCurrentSiteId: () => '',
            getSite: () => Promise.resolve(site) as never,
            getSiteIdsFromUrl: () => Promise.resolve([]),
        });
    });

    it('logs in using the key of the QR code', async () => {
        await CoreCustomURLSchemes.handleCustomURL(buildUrl(`${siteUrl}?qrlogin=abc123&userid=42`));

        expect(callAjax).toHaveBeenCalledWith(
            'tool_mobile_get_tokens_for_qr_login',
            { qrloginkey: 'abc123', userid: 42 },
            { siteUrl },
        );
        expect(confirmLinkToSite).toHaveBeenCalledTimes(1);
        expect(newSite).toHaveBeenCalledWith(siteUrl, 'thetoken', 'theprivatetoken', false, undefined);
        expect(handleRootURL).toHaveBeenCalledWith(site, expect.anything());
    });

    it('uses the service of the EduEye plugin for its codes', async () => {
        await CoreCustomURLSchemes.handleCustomURL(
            buildUrl(`${siteUrl}?qrlogin=plugin1&userid=42&qrservice=local_edueyeapp`),
        );

        expect(callAjax).toHaveBeenCalledWith('local_edueyeapp_get_tokens', { qrloginkey: 'plugin1', userid: 42 }, { siteUrl });
        expect(newSite).toHaveBeenCalledWith(siteUrl, 'thetoken', 'theprivatetoken', false, undefined);
    });

    it('does not use the key if the user cancels', async () => {
        confirmLinkToSite.mockImplementation(() => Promise.reject(new Error('Cancelled')));

        await expect(CoreCustomURLSchemes.handleCustomURL(buildUrl(`${siteUrl}?qrlogin=cancelled1&userid=42`)))
            .rejects.toBeDefined();

        expect(callAjax).not.toHaveBeenCalled();
        expect(newSite).not.toHaveBeenCalled();
    });

    it('returns the error of the site and marks it as an authentication error', async () => {
        callAjax.mockImplementation(() => Promise.reject(new Error('Expired key')));

        await expect(CoreCustomURLSchemes.handleCustomURL(buildUrl(`${siteUrl}?qrlogin=expired1&userid=42`)))
            .rejects.toMatchObject({ message: 'Expired key', data: { siteUrl, isAuthenticationURL: true } });

        expect(newSite).not.toHaveBeenCalled();
    });

    it.each([
        ['the site is not secure', 'http://campus.example.edu?qrlogin=abc123&userid=42'],
        ['there is no user', `${siteUrl}?qrlogin=abc123`],
        ['the QR code only has the site URL', siteUrl],
    ])('does not send a key when %s', async (_, path) => {
        await expect(CoreCustomURLSchemes.handleCustomURL(buildUrl(path))).rejects.toBeDefined();

        expect(callAjax).not.toHaveBeenCalled();
        expect(checkSite).toHaveBeenCalled();
    });

});
