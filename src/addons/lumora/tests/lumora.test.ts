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

import { TestBed } from '@angular/core/testing';

import { mock, mockSingleton, wait } from '@/testing/utils';
import { AddonLumoraAppearance, AddonLumoraColours, AddonLumoraService } from '@addons/lumora/services/lumora';
import { CoreSite } from '@classes/sites/site';
import { CoreColorScheme, CoreSettingsHelper } from '@features/settings/services/settings-helper';
import { CoreApp } from '@services/app';
import { CoreSites, CoreSitesReadingStrategy } from '@services/sites';
import { CoreEvents } from '@static/events';

describe('Lumora look', () => {

    const siteId = 'site-id';
    const html = document.documentElement;
    const colours = (mode: string, data: Partial<AddonLumoraColours> = {}): AddonLumoraColours => ({
        mode,
        primary: '#123456',
        primarytext: '#fff',
        secondary: '#222222',
        accent: '#333333',
        link: '#444444',
        background: '#555555',
        backgroundgradient: '',
        surface: '#fefefe',
        text: '#111111',
        muted: '#666666',
        border: '#777777',
        navbackground: '#888888',
        navtext: '#999999',
        ...data,
    });
    const appearance = (mode: string, data: Partial<AddonLumoraAppearance> = {}): AddonLumoraAppearance => ({
        active: true,
        revision: mode,
        mode: { current: mode, canchange: true, options: [] },
        font: { current: 'system', canchange: false, options: [] },
        lite: { current: false, canchange: true },
        colours: [colours('light'), colours('custom'), colours('dark')],
        ...data,
    });

    let available: boolean;
    let darkModeDisabled: boolean;
    let cached: AddonLumoraAppearance | undefined;
    let online: AddonLumoraAppearance | undefined;
    let site: CoreSite;
    let mobileCSSUrl: string | undefined;

    const css = () => document.getElementById('addon-lumora-colours')?.textContent;
    const trigger = async (event: string) => {
        CoreEvents.trigger(event, { siteId });
        await wait(20);
    };

    beforeEach(() => {
        available = true;
        darkModeDisabled = false;
        cached = undefined;
        online = undefined;
        mobileCSSUrl = undefined;

        site = mock<CoreSite>({
            getInfo: (() => ({ mobilecssurl: mobileCSSUrl })) as CoreSite['getInfo'],
            getId: () => siteId,
            wsAvailable: () => available,
            isFeatureDisabled: () => darkModeDisabled,
            read: jest.fn(async (_, __, preSets) => {
                const data = preSets?.forceOffline ? cached : online;
                if (!data) {
                    throw new Error('Not available');
                }

                return data;
            }) as CoreSite['read'],
            write: jest.fn(async () => ({})) as CoreSite['write'],
        });

        mockSingleton(CoreSites, {
            getSite: async () => site,
            getCurrentSite: () => site,
            getRequiredCurrentSite: () => site,
            getCurrentSiteId: () => siteId,
            getReadingStrategyPreSets: (strategy?: CoreSitesReadingStrategy) =>
                (strategy === CoreSitesReadingStrategy.ONLY_CACHE ? { forceOffline: true } : { getFromCache: false }),
        });
        mockSingleton(CoreApp, { setSystemUIColors: jest.fn() });

        CoreSettingsHelper.setSiteColorScheme(undefined);
        CoreSettingsHelper.setColorScheme(CoreColorScheme.LIGHT);
    });

    const createService = (): AddonLumoraService => {
        const service = TestBed.runInInjectionContext(() => new AddonLumoraService());
        service.initialize();

        return service;
    };

    afterEach(() => trigger(CoreEvents.LOGOUT));

    it('leaves the colours to the style sheet of the theme when the app uses it', async () => {
        const stylesheet = 'https://campus.example.edu/theme/lumora/app.php/1/app.css';
        createService();

        online = appearance('light', { stylesheet });
        await trigger(CoreEvents.LOGIN);
        expect(css()).toContain('#123456'); // The admin set another style sheet.

        mobileCSSUrl = stylesheet;
        online = appearance('custom', { stylesheet });
        await trigger(CoreEvents.LOGIN);
        expect(css()).toEqual('');
        expect(html.getAttribute('data-lumora-mode')).toEqual('custom');
    });

    it('uses the font chosen by the user', async () => {
        const font = { current: 'cairo', canchange: true, options: [], stack: '"Cairo", sans-serif' };
        const link = () => document.getElementById('addon-lumora-font') as HTMLLinkElement | null;
        const family = () => html.style.getPropertyValue('--ion-font-family');
        createService();

        online = appearance('light', { font: { ...font, stylesheet: 'https://campus.example.edu/cairo.css' } });
        await trigger(CoreEvents.LOGIN);
        expect(family()).toEqual('"Cairo", sans-serif');
        expect(link()?.href).toEqual('https://campus.example.edu/cairo.css');

        online = appearance('dark', { font: { ...font, stack: 'Arial', stylesheet: '' } });
        await trigger(CoreEvents.LOGIN);
        expect(family()).toEqual('Arial');
        expect(link()).toBeNull();

        await trigger(CoreEvents.LOGOUT);
        expect(family()).toEqual('');
    });

    it('does nothing in sites without Lumora', async () => {
        available = false;
        createService();
        await trigger(CoreEvents.LOGIN);

        expect(site.read).not.toHaveBeenCalled();
        expect(css()).toBeUndefined();

        available = true;
        online = appearance('dark', { active: false });
        await trigger(CoreEvents.SITE_UPDATED);

        expect(css()).toBeUndefined();
        expect(CoreSettingsHelper.isDarkModeEnabled()).toBe(false);
    });

    it('applies each mode and restores the app look on logout', async () => {
        createService();

        online = appearance('custom');
        await trigger(CoreEvents.LOGIN);
        expect(html.getAttribute('data-lumora-mode')).toEqual('custom');
        expect(CoreSettingsHelper.isDarkModeEnabled()).toBe(false);
        expect(css()).toContain('--primary: #123456;');

        online = appearance('dark');
        await trigger(CoreEvents.SITE_UPDATED);
        expect(html.getAttribute('data-lumora-mode')).toEqual('dark');
        expect(CoreSettingsHelper.isDarkModeEnabled()).toBe(true);

        // The scheme of the app is applied again by the app in some events, it cannot replace the one from the site.
        CoreSettingsHelper.setColorScheme(CoreColorScheme.LIGHT);
        expect(CoreSettingsHelper.isDarkModeEnabled()).toBe(true);

        await trigger(CoreEvents.LOGOUT);
        expect(html.hasAttribute('data-lumora-mode')).toBe(false);
        expect(css()).toBeUndefined();
        expect(CoreSettingsHelper.isDarkModeEnabled()).toBe(false);
    });

    it('uses the cached look when offline', async () => {
        cached = appearance('dark');
        createService();
        await trigger(CoreEvents.LOGIN);

        expect(html.getAttribute('data-lumora-mode')).toEqual('dark');
    });

    it('respects sites that disable the dark mode', async () => {
        darkModeDisabled = true;
        online = appearance('dark');
        createService();
        await trigger(CoreEvents.LOGIN);

        expect(html.getAttribute('data-lumora-mode')).toEqual('light');
        expect(CoreSettingsHelper.isDarkModeEnabled()).toBe(false);
    });

    it('turns the lite version on and off', async () => {
        const service = createService();

        online = appearance('light', { revision: 'lite', lite: { current: true, canchange: true } });
        await service.setLite(true);
        expect(site.write).toHaveBeenCalledWith('theme_lumora_set_lite', { lite: true });
        expect(html.classList.contains('lumora-lite')).toBe(true);

        online = appearance('light');
        await service.setLite(false);
        expect(html.classList.contains('lumora-lite')).toBe(false);
    });

    it('ignores colours that could inject styles', async () => {
        online = appearance('light', {
            colours: [colours('light', { primary: 'red;} body {display: none' }), colours('custom')],
        });
        createService();
        await trigger(CoreEvents.LOGIN);

        expect(css()).not.toContain('display');
        expect(css()).toContain('data-lumora-mode="custom"');
    });

    it('ignores a load that finishes after logout', async () => {
        online = appearance('dark');
        createService();
        CoreEvents.trigger(CoreEvents.LOGIN, { siteId });
        await trigger(CoreEvents.LOGOUT);

        expect(css()).toBeUndefined();
        expect(CoreSettingsHelper.isDarkModeEnabled()).toBe(false);
    });

});
