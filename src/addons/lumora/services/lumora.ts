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

import { Injectable } from '@angular/core';
import { Subscription } from 'rxjs';

import { CoreSiteWSPreSets } from '@classes/sites/authenticated-site';
import { CoreColorScheme, CoreSettingsHelper } from '@features/settings/services/settings-helper';
import { CoreApp } from '@services/app';
import { CoreSites, CoreSitesReadingStrategy } from '@services/sites';
import { makeSingleton } from '@singletons';
import { CoreColors } from '@static/colors';
import { CoreEvents } from '@static/events';
import { CoreLogger } from '@static/logger';
import { CorePromiseUtils } from '@static/promise-utils';

const STYLE_ID = 'addon-lumora-colours';
const FONT_ID = 'addon-lumora-font';
const FONT_VARIABLE = '--ion-font-family';
const MODE_ATTRIBUTE = 'data-lumora-mode';
const LITE_CLASS = 'lumora-lite';

/**
 * Applies the look of the Lumora theme (mode, colours and lite version) to the app while the user is in a site using it.
 */
@Injectable({ providedIn: 'root' })
export class AddonLumoraService {

    protected static readonly CACHE_KEY = 'AddonLumora:appearance';

    protected logger = CoreLogger.getInstance('AddonLumora');
    protected applied?: AddonLumoraAppearance;
    protected darkModeSubscription?: Subscription;
    protected lastLoad = 0;

    /**
     * Listen to site changes to apply or remove the look.
     */
    initialize(): void {
        CoreEvents.on(CoreEvents.LOGIN, ({ siteId }) => {
            this.load(siteId);
        });

        CoreEvents.on(CoreEvents.SITE_UPDATED, ({ siteId }) => {
            if (siteId === CoreSites.getCurrentSiteId()) {
                this.load(siteId);
            }
        });

        CoreEvents.on(CoreEvents.LOGOUT, () => {
            this.lastLoad++; // Ignore the loads in progress.
            this.clear();
        });
    }

    /**
     * Check if the site can tell its look to the app.
     *
     * @param siteId Site ID. If not defined, current site.
     * @returns Whether the look is available.
     */
    async isAvailable(siteId?: string): Promise<boolean> {
        const site = await CoreSites.getSite(siteId);

        return site.wsAvailable('theme_lumora_get_appearance');
    }

    /**
     * Get the look of a site.
     *
     * @param options Options.
     * @param options.readingStrategy Reading strategy.
     * @param options.siteId Site ID. If not defined, current site.
     * @returns Look of the site.
     */
    async getAppearance(
        options: { readingStrategy?: CoreSitesReadingStrategy; siteId?: string } = {},
    ): Promise<AddonLumoraAppearance> {
        const site = await CoreSites.getSite(options.siteId);
        const preSets: CoreSiteWSPreSets = {
            cacheKey: AddonLumoraService.CACHE_KEY,
            ...CoreSites.getReadingStrategyPreSets(options.readingStrategy),
        };

        return await site.read<AddonLumoraAppearance>('theme_lumora_get_appearance', undefined, preSets);
    }

    /**
     * Save the mode chosen by the user and apply it.
     *
     * @param mode Mode.
     * @returns New look.
     */
    async setMode(mode: string): Promise<AddonLumoraAppearance> {
        return await this.save('theme_lumora_set_mode', { mode });
    }

    /**
     * Save whether the user wants the lite version and apply it.
     *
     * @param lite Whether to use the lite version.
     * @returns New look.
     */
    async setLite(lite: boolean): Promise<AddonLumoraAppearance> {
        return await this.save('theme_lumora_set_lite', { lite });
    }

    /**
     * Call a WS that saves a choice, and apply the resulting look.
     *
     * @param wsName Name of the WS.
     * @param params Params of the WS.
     * @returns New look.
     */
    protected async save(wsName: string, params: Record<string, unknown>): Promise<AddonLumoraAppearance> {
        const site = CoreSites.getRequiredCurrentSite();
        const siteId = site.getId();

        await site.write(wsName, params);

        const loadId = ++this.lastLoad;
        const appearance = await this.getAppearance({ readingStrategy: CoreSitesReadingStrategy.ONLY_NETWORK, siteId });

        if (loadId === this.lastLoad) {
            this.apply(appearance);
        }

        return appearance;
    }

    /**
     * Load the look of the current site: first the cached one, so it's also there offline, and then the updated one.
     *
     * @param siteId Site ID.
     */
    protected async load(siteId: string): Promise<void> {
        const loadId = ++this.lastLoad;

        if (!await CorePromiseUtils.ignoreErrors(this.isAvailable(siteId), false)) {
            if (loadId === this.lastLoad) {
                this.clear();
            }

            return;
        }

        for (const readingStrategy of [CoreSitesReadingStrategy.ONLY_CACHE, CoreSitesReadingStrategy.ONLY_NETWORK]) {
            try {
                const appearance = await this.getAppearance({ readingStrategy, siteId });

                if (loadId !== this.lastLoad) {
                    return;
                }

                this.apply(appearance);
            } catch (error) {
                // Not cached yet, or the device is offline. Keep the current look.
                this.logger.debug('Look not loaded', error);
            }
        }
    }

    /**
     * Apply a look to the app.
     *
     * @param appearance Look to apply.
     */
    protected apply(appearance: AddonLumoraAppearance): void {
        if (!appearance.active) {
            this.clear();

            return;
        }

        if (this.applied?.revision === appearance.revision) {
            return;
        }

        this.applied = appearance;

        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
            document.head.appendChild(style);
        }
        // The style sheet of the theme already has the colours, and it's more detailed than these ones.
        style.textContent = this.usesThemeStylesheet(appearance) ?
            '' :
            appearance.colours.map((colours) => this.getModeCSS(colours)).join('\n');

        this.setFont(appearance.font.stack, appearance.font.stylesheet);

        document.documentElement.classList.toggle(LITE_CLASS, appearance.lite.current);
        this.setAnimated(!appearance.lite.current);

        this.darkModeSubscription = this.darkModeSubscription ??
            CoreSettingsHelper.onDarkModeChange().subscribe(() => this.updateModeAttribute());

        CoreSettingsHelper.setSiteColorScheme(this.getColorScheme(appearance.mode.current));
        this.updateModeAttribute();
    }

    /**
     * Go back to the look of the app.
     */
    protected clear(): void {
        if (!this.applied) {
            return;
        }

        this.applied = undefined;
        this.darkModeSubscription?.unsubscribe();
        this.darkModeSubscription = undefined;

        document.getElementById(STYLE_ID)?.remove();
        this.setFont();
        document.documentElement.classList.remove(LITE_CLASS);
        document.documentElement.removeAttribute(MODE_ATTRIBUTE);
        this.setAnimated(true);

        CoreSettingsHelper.setSiteColorScheme(undefined);
        CoreApp.setSystemUIColors();
    }

    /**
     * Check if the app is using the style sheet of the theme. The admin of the site can set a different one.
     *
     * @param appearance Look of the site.
     * @returns Whether the app uses the style sheet of the theme.
     */
    protected usesThemeStylesheet(appearance: AddonLumoraAppearance): boolean {
        return !!appearance.stylesheet && CoreSites.getCurrentSite()?.getInfo()?.mobilecssurl === appearance.stylesheet;
    }

    /**
     * Use the font chosen by the user, or go back to the default one.
     *
     * @param stack CSS font family. If empty, the default font is used.
     * @param stylesheet URL of the style sheet with the font. Empty for the fonts of the device.
     */
    protected setFont(stack?: string, stylesheet?: string): void {
        const html = document.documentElement;
        const link = document.getElementById(FONT_ID) as HTMLLinkElement | null;

        if (stack) {
            html.style.setProperty(FONT_VARIABLE, stack);
        } else {
            html.style.removeProperty(FONT_VARIABLE);
        }

        if (!stack || !stylesheet || !/^https?:\/\//.test(stylesheet)) {
            link?.remove();

            return;
        }

        if (link) {
            link.href = stylesheet;

            return;
        }

        const newLink = document.createElement('link');
        newLink.id = FONT_ID;
        newLink.rel = 'stylesheet';
        newLink.href = stylesheet;
        document.head.appendChild(newLink);
    }

    /**
     * Turn Ionic animations (page transitions, modals, etc.) on or off.
     *
     * @param animated Whether to use animations.
     */
    protected setAnimated(animated: boolean): void {
        // Ionic for Angular only allows reading the config, but it reads it from this object.
        // eslint-disable-next-line @typescript-eslint/naming-convention
        const ionic = (window as { Ionic?: { config?: { set?: (key: string, value: unknown) => void } } }).Ionic;

        ionic?.config?.set?.('animated', animated);
    }

    /**
     * Get the app color scheme that corresponds to a mode.
     *
     * @param mode Mode.
     * @returns Color scheme.
     */
    protected getColorScheme(mode: string): CoreColorScheme {
        switch (mode) {
            case 'dark':
                return CoreColorScheme.DARK;
            case 'system':
                return CoreColorScheme.SYSTEM;
            default:
                return CoreColorScheme.LIGHT;
        }
    }

    /**
     * Select the colours to use. It depends on the dark mode because the device can decide it, and sites can disable it.
     */
    protected updateModeAttribute(): void {
        if (!this.applied) {
            return;
        }

        const lightMode = this.applied.mode.current === 'custom' ? 'custom' : 'light';
        const mode = CoreSettingsHelper.isDarkModeEnabled() ? 'dark' : lightMode;

        document.documentElement.setAttribute(MODE_ATTRIBUTE, mode);
        CoreApp.setSystemUIColors();
    }

    /**
     * Get the CSS to apply the colours of a mode.
     *
     * The app shows most of its texts directly on the page, with a single text colour. That's why the page always uses the
     * surface colour: in custom mode the page background is dark and the text colour wouldn't be readable on it.
     *
     * @param colours Colours of the mode.
     * @returns CSS code, empty if the data isn't valid.
     */
    protected getModeCSS(colours: AddonLumoraColours): string {
        const { mode, primary, primarytext, link, surface, text, muted, border, navbackground, navtext } = colours;
        const used = [primary, primarytext, link, surface, text, muted, border, navbackground, navtext];

        // The values are inserted in a style sheet, don't trust them.
        if (!/^[a-z]+$/.test(mode) || used.some(colour => !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(colour))) {
            this.logger.warn('Invalid colours received', colours);

            return '';
        }

        const rgb = (colour: string): string => CoreColors.getColorRGBA(colour).slice(0, 3).join(',');
        const shade = CoreColors.darker(primary, 20);
        const tint = CoreColors.lighter(primary, mode === 'dark' ? 20 : 80);

        const variables: Record<string, string> = {
            'primary': primary,
            'primary-shade': shade,
            'primary-tint': tint,
            'primary-contrast': primarytext,
            'ion-color-primary-rgb': rgb(primary),
            'ion-color-primary-contrast': primarytext,
            'ion-color-primary-contrast-rgb': rgb(primarytext),
            'ion-color-primary-shade': shade,
            'ion-color-primary-tint': tint,
            'background-color': surface,
            'ion-background-color': surface,
            'ion-background-color-rgb': rgb(surface),
            'background-gradient-rgb': rgb(surface),
            'contrast-background': surface,
            'ion-item-background': surface,
            'ion-card-background': surface,
            'core-input-background': surface,
            'core-input-text': text,
            'core-tabs-background': surface,
            'core-bottom-tabs-background': surface,
            'text-color': text,
            'ion-text-color': text,
            'ion-text-color-rgb': rgb(text),
            'subdued-text-color': muted,
            'stroke': border,
            'core-link-color': link,
            'core-header-toolbar-background': navbackground,
            'core-header-toolbar-color': navtext,
        };
        const declarations = Object.entries(variables).map(([name, value]) => `--${name}: ${value};`).join(' ');

        return `html:root[${MODE_ATTRIBUTE}="${mode}"] { ${declarations} }`;
    }

}

export const AddonLumora = makeSingleton(AddonLumoraService);

/**
 * Option that the user can choose.
 */
export type AddonLumoraOption = {
    key: string; // Key of the option.
    label: string; // Name to show, plain text.
};

/**
 * Colours of a mode. All of them are opaque hex colours, except the gradient.
 */
export type AddonLumoraColours = {
    mode: string; // Mode: light, custom or dark.
    primary: string; // Buttons and highlights.
    primarytext: string; // Text on the primary colour.
    secondary: string; // Second colour of the palette.
    accent: string; // Third colour of the palette.
    link: string; // Links.
    background: string; // Background of the page.
    backgroundgradient: string; // CSS gradient over the background, or empty.
    surface: string; // Cards and lists.
    text: string; // Text on the surface.
    muted: string; // Secondary text on the surface.
    border: string; // Borders on the surface.
    navbackground: string; // Background of the top bar.
    navtext: string; // Text of the top bar.
};

/**
 * Data returned by theme_lumora_get_appearance WS.
 */
export type AddonLumoraAppearance = {
    active: boolean; // The site uses Lumora or one of its child themes.
    revision: string; // Changes when anything else changes.
    stylesheet?: string; // URL of the style sheet of the theme for the app. Not sent by old versions, empty if there isn't one.
    mode: {
        current: string; // Mode in use: light, custom, dark or system (the device decides).
        canchange: boolean; // The user can choose the mode.
        options: AddonLumoraOption[];
    };
    font: {
        current: string; // Font pair in use.
        canchange: boolean; // The user can choose the font.
        options: AddonLumoraOption[];
        stack?: string; // CSS font family. Not sent by old versions.
        stylesheet?: string; // URL of the style sheet with the font, empty for the fonts of the device.
    };
    lite: {
        current: boolean; // The lite version is in use.
        canchange: boolean; // The user can choose the lite version.
    };
    colours: AddonLumoraColours[]; // Colours of each mode.
};
