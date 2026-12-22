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

import { Component, OnInit, signal } from '@angular/core';

import { CoreSharedModule } from '@/core/shared.module';
import { CoreAlerts } from '@services/overlays/alerts';
import { CoreLoadings } from '@services/overlays/loadings';
import { CoreSitesReadingStrategy } from '@services/sites';
import { AddonLumora, AddonLumoraAppearance } from '../../services/lumora';

/**
 * Page to choose the look of a site that uses the Lumora theme.
 */
@Component({
    selector: 'page-addon-lumora-appearance',
    templateUrl: 'appearance.html',
    imports: [
        CoreSharedModule,
    ],
})
export default class AddonLumoraAppearancePage implements OnInit {

    readonly appearance = signal<AddonLumoraAppearance | undefined>(undefined);
    readonly loaded = signal(false);

    /**
     * @inheritdoc
     */
    async ngOnInit(): Promise<void> {
        try {
            this.appearance.set(await AddonLumora.getAppearance({ readingStrategy: CoreSitesReadingStrategy.PREFER_NETWORK }));
        } catch (error) {
            CoreAlerts.showError(error);
        } finally {
            this.loaded.set(true);
        }
    }

    /**
     * Save the mode chosen by the user.
     *
     * @param mode Mode.
     */
    async modeChanged(mode: string): Promise<void> {
        if (mode !== this.appearance()?.mode.current) {
            await this.save(() => AddonLumora.setMode(mode));
        }
    }

    /**
     * Save the choice for the lite version.
     *
     * @param lite Whether to use the lite version.
     */
    async liteChanged(lite: boolean): Promise<void> {
        if (lite !== this.appearance()?.lite.current) {
            await this.save(() => AddonLumora.setLite(lite));
        }
    }

    /**
     * Save a choice. If it fails, the inputs go back to the previous value.
     *
     * @param action Function that saves the choice.
     */
    protected async save(action: () => Promise<AddonLumoraAppearance>): Promise<void> {
        const previous = this.appearance();
        const modal = await CoreLoadings.show('core.sending', true);

        try {
            this.appearance.set(await action());
        } catch (error) {
            this.appearance.set(previous && {
                ...previous,
                mode: { ...previous.mode },
                lite: { ...previous.lite },
            });
            CoreAlerts.showError(error);
        } finally {
            modal.dismiss();
        }
    }

}
